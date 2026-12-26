import { deepLinkToSubscriptions, fetchProducts as fetchStoreProducts, useIAP } from 'expo-iap';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, Modal, Platform } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { PaywallScreen } from '../components/Paywall';
import { logPurchaseCompleted, logPurchaseStarted } from './analytics';
import { notePaywallShown, notePurchasePrompt, rewardedUnlockActive } from './ads/caps';
import { catalogToRawPackages, defaultEligibility } from './iap-mapping';
import {
  getCatalogPackagesSync,
  hydrateCatalogCache,
  setCatalogPackages,
} from './iap-catalog-cache';
import { IN_APP_SKUS, PRODUCT_IDS, SUBSCRIPTION_SKUS } from './products';
import { isUserCancelled, storeCanSell } from './purchase-guard';
import type { Eligibility, OfferStatus, RawPackage } from './paywall';

export const PRO_ENTITLEMENT = 'pro';

/**
 * Android is 100% free with ads: every Pro feature is unlocked and no purchase UI is shown. iOS is unchanged (paywall + subscriptions).
 * isPro stays the real store entitlement (drives ads); hasAllFeatures is what feature gates read.
 */
export const ANDROID_FREE_WITH_ADS = Platform.OS === 'android';

type OfferController = {
  packages: RawPackage[];
  status: OfferStatus;
  eligibility: Record<string, Eligibility>;
  busy: boolean;
  purchase: (productIdentifier: string) => void;
  restore: () => void;
  retry: () => void;
};

type ProContextValue = {
  isPro: boolean;
  /** True when every Pro feature is available: always on Android (free with ads), the real entitlement elsewhere. */
  hasAllFeatures: boolean;
  ready: boolean;
  unconfigured: boolean;
  openPaywall: (source?: string) => Promise<boolean>;
  restore: () => Promise<void>;
  manageSubscription: () => Promise<void>;
  devTogglePro: () => void;
  offer: OfferController;
};

const ProContext = createContext<ProContextValue | null>(null);

async function lookupStoreIds(sku: string): Promise<string[]> {
  const type = (SUBSCRIPTION_SKUS as readonly string[]).includes(sku) ? 'subs' : 'in-app';
  const rows = await fetchStoreProducts({ skus: [sku], type });
  return (rows ?? []).map((row) => row.id);
}

function ProProviderInner({ children }: { children: ReactNode }) {
  const unconfigured = Platform.OS === 'web';
  const [storePro, setStorePro] = useState(false);
  const [rewardPro, setRewardPro] = useState(false);
  /** Do not block paywall route on ownership or catalog fetch. */
  const [ready] = useState(true);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [catalogTick, setCatalogTick] = useState(0);
  const [eligibility] = useState<Record<string, Eligibility>>(() => defaultEligibility(SUBSCRIPTION_SKUS));
  const [busy, setBusy] = useState(false);
  const paywallDone = useRef<((bought: boolean) => void) | null>(null);
  const [paywallAnalyticsSource, setPaywallAnalyticsSource] = useState('unknown');
  const [devPro, setDevPro] = useState(false);
  const fetchInFlight = useRef(false);
  const purchaseErrorShown = useRef(false);

  /** expo-iap reports one failure through both the event and the rejected promise. Show it once. */
  const reportPurchaseError = useCallback((error: unknown) => {
    if (isUserCancelled(error) || purchaseErrorShown.current) return;
    purchaseErrorShown.current = true;
    Alert.alert('Purchase not completed', 'Nothing was charged. Please try again.');
  }, []);

  const refreshOwnership = useCallback(async () => {
    if (unconfigured) return;
    const rewarded = await rewardedUnlockActive();
    setRewardPro(rewarded);
  }, [unconfigured]);

  const {
    connected,
    subscriptions,
    products,
    fetchProducts,
    requestPurchase,
    restorePurchases,
    finishTransaction,
    hasActiveSubscriptions,
    reconnect,
  } = useIAP({
    onPurchaseSuccess: async (purchase) => {
      try {
        await finishTransaction({ purchase, isConsumable: false });
      } catch (e) {
        console.warn('finishTransaction failed', e);
      }
      logPurchaseCompleted(purchase.productId);
      const active = await hasActiveSubscriptions([...SUBSCRIPTION_SKUS]);
      const lifetime = purchase.productId === PRODUCT_IDS.lifetime;
      setStorePro(active || lifetime);
      await refreshOwnership();
      closePaywall(true);
    },
    onPurchaseError: (error) => {
      setBusy(false);
      reportPurchaseError(error);
    },
    onError: (error) => {
      console.warn('IAP error', error);
    },
  });

  const closePaywall = useCallback((bought: boolean) => {
    setPaywallOpen(false);
    setBusy(false);
    paywallDone.current?.(bought);
    paywallDone.current = null;
  }, []);

  const refreshCatalog = useCallback(async (): Promise<RawPackage[]> => {
    if (unconfigured || !connected) return getCatalogPackagesSync();
    if (fetchInFlight.current) return getCatalogPackagesSync();
    fetchInFlight.current = true;
    try {
      await fetchProducts({ skus: [...SUBSCRIPTION_SKUS], type: 'subs' });
      await fetchProducts({ skus: [...IN_APP_SKUS], type: 'in-app' });
      const mapped = catalogToRawPackages(subscriptions, products);
      if (mapped.length > 0) {
        setCatalogPackages(mapped);
        setCatalogTick((t) => t + 1);
        return mapped;
      }
    } catch (e) {
      console.warn('Product fetch failed', e);
    } finally {
      fetchInFlight.current = false;
    }
    return getCatalogPackagesSync();
  }, [unconfigured, connected, fetchProducts, subscriptions, products]);

  const syncStorePro = useCallback(async (): Promise<boolean> => {
    const subs = await hasActiveSubscriptions([...SUBSCRIPTION_SKUS]);
    const { getAvailablePurchases: fetchPurchases } = await import('expo-iap');
    const purchases = await fetchPurchases();
    const ownsLifetime = purchases.some((p) => p.productId === PRODUCT_IDS.lifetime);
    const pro = subs || ownsLifetime;
    setStorePro(pro);
    await refreshOwnership();
    return pro;
  }, [hasActiveSubscriptions, refreshOwnership]);

  useEffect(() => {
    void hydrateCatalogCache().then((rows) => {
      if (rows?.length) queueMicrotask(() => setCatalogTick((t) => t + 1));
    });
  }, []);

  useEffect(() => {
    if (unconfigured) return;
    const mapped = catalogToRawPackages(subscriptions, products);
    if (mapped.length === 0) return;
    queueMicrotask(() => {
      setCatalogPackages(mapped);
      setCatalogTick((t) => t + 1);
    });
  }, [subscriptions, products, unconfigured]);

  useEffect(() => {
    if (unconfigured || !connected) return;
    queueMicrotask(() => {
      void syncStorePro();
      void refreshCatalog();
    });
  }, [unconfigured, connected, syncStorePro, refreshCatalog]);

  const displayPackages = useMemo(() => {
    void catalogTick;
    return getCatalogPackagesSync();
  }, [catalogTick]);

  const openPaywall = useCallback(
    async (source = 'unknown') => {
      // Android: everything is already unlocked; never show purchase UI.
      if (ANDROID_FREE_WITH_ADS) return true;
      if (unconfigured) {
        Alert.alert('Purchases not available', 'In-app purchases need the installed app, not the web preview.');
        return false;
      }
      setPaywallAnalyticsSource(source);
      notePaywallShown();
      if (connected) void refreshCatalog();
      paywallDone.current?.(false);
      return new Promise<boolean>((resolve) => {
        paywallDone.current = resolve;
        setPaywallOpen(true);
      });
    },
    [unconfigured, connected, refreshCatalog],
  );

  const purchasePlan = useCallback(
    async (productIdentifier: string) => {
      if (unconfigured) return;
      setBusy(true);
      purchaseErrorShown.current = false;
      const sellable = await storeCanSell(productIdentifier, { connected, reconnect, lookup: lookupStoreIds });
      if (!sellable) {
        setBusy(false);
        Alert.alert('Plan not available yet', 'The store has not returned this plan. Check your connection and try again. Nothing was charged.');
        return;
      }
      notePurchasePrompt();
      logPurchaseStarted(productIdentifier);
      try {
        const isSub = (SUBSCRIPTION_SKUS as readonly string[]).includes(productIdentifier);
        if (isSub) {
          await requestPurchase({
            type: 'subs',
            request: {
              apple: { sku: productIdentifier },
              google: { skus: [productIdentifier] },
            },
          });
        } else {
          await requestPurchase({
            type: 'in-app',
            request: {
              apple: { sku: productIdentifier },
              google: { skus: [productIdentifier] },
            },
          });
        }
      } catch (e) {
        reportPurchaseError(e);
        setBusy(false);
      }
    },
    [unconfigured, connected, reconnect, requestPurchase, reportPurchaseError],
  );

  const restore = useCallback(async () => {
    if (unconfigured) return;
    try {
      await restorePurchases();
      const active = await hasActiveSubscriptions([...SUBSCRIPTION_SKUS]);
      const purchases = await import('expo-iap').then((m) => m.getAvailablePurchases());
      const ownsLifetime = purchases.some((p) => p.productId === PRODUCT_IDS.lifetime);
      setStorePro(active || ownsLifetime);
    } catch (e) {
      console.warn('Restore failed', e);
    }
  }, [unconfigured, restorePurchases, hasActiveSubscriptions]);

  const restoreFromPaywall = useCallback(async () => {
    if (unconfigured || busy) return;
    setBusy(true);
    try {
      await restore();
      const pro = await syncStorePro();
      const rewarded = await rewardedUnlockActive();
      if (pro || rewarded) closePaywall(true);
      else Alert.alert('Nothing to restore', 'No Stargaze Pro purchase was found for this account.');
    } finally {
      setBusy(false);
    }
  }, [unconfigured, busy, restore, closePaywall, syncStorePro]);

  const manageSubscription = useCallback(async () => {
    if (unconfigured) return;
    try {
      await deepLinkToSubscriptions({
        skuAndroid: PRODUCT_IDS.monthly,
      });
    } catch (e) {
      console.warn('Subscription management failed', e);
    }
  }, [unconfigured]);

  const offer = useMemo<OfferController>(
    () => ({
      packages: displayPackages,
      status: 'ready',
      eligibility,
      busy,
      purchase: (productIdentifier: string) => {
        void purchasePlan(productIdentifier);
      },
      restore: () => {
        void restoreFromPaywall();
      },
      retry: () => {
        void refreshCatalog();
      },
    }),
    [displayPackages, eligibility, busy, purchasePlan, restoreFromPaywall, refreshCatalog],
  );

  const isPro = unconfigured ? devPro : storePro || rewardPro;

  const hasAllFeatures = ANDROID_FREE_WITH_ADS ? true : isPro;

  const value = useMemo<ProContextValue>(
    () => ({
      isPro,
      hasAllFeatures,
      ready,
      unconfigured,
      openPaywall,
      restore,
      manageSubscription,
      devTogglePro: () => setDevPro((p) => !p),
      offer,
    }),
    [isPro, hasAllFeatures, ready, unconfigured, openPaywall, restore, manageSubscription, offer],
  );

  return (
    <ProContext.Provider value={value}>
      {children}
      <Modal
        visible={paywallOpen && !ANDROID_FREE_WITH_ADS}
        animationType="slide"
        presentationStyle="fullScreen"
        statusBarTranslucent
        onRequestClose={() => closePaywall(false)}
      >
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          {paywallOpen ? (
            <PaywallScreen
              packages={displayPackages}
              status="ready"
              eligibility={eligibility}
              busy={busy}
              onPurchase={(id) => {
                void purchasePlan(id);
              }}
              onRestore={() => {
                void restoreFromPaywall();
              }}
              onRetry={() => {
                void refreshCatalog();
              }}
              onDismiss={() => closePaywall(false)}
              analyticsSource={paywallAnalyticsSource}
            />
          ) : null}
        </SafeAreaProvider>
      </Modal>
    </ProContext.Provider>
  );
}

export function ProProvider({ children }: { children: ReactNode }) {
  return <ProProviderInner>{children}</ProProviderInner>;
}

export function usePro(): ProContextValue {
  const ctx = useContext(ProContext);
  if (!ctx) throw new Error('usePro must be used inside ProProvider');
  return ctx;
}

export function useOffer(): OfferController {
  return usePro().offer;
}