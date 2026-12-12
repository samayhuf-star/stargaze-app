import { deepLinkToSubscriptions, useIAP } from 'expo-iap';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, Modal, Platform } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { PaywallScreen } from '../components/Paywall';
import { logPaywallShown, logPurchaseCompleted, logPurchaseStarted } from './analytics';
import { notePaywallShown, notePurchasePrompt, rewardedUnlockActive } from './ads/caps';
import { catalogToRawPackages, defaultEligibility } from './iap-mapping';
import { IN_APP_SKUS, PRODUCT_IDS, SUBSCRIPTION_SKUS } from './products';
import type { Eligibility, OfferStatus, RawPackage } from './paywall';

export const PRO_ENTITLEMENT = 'pro';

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
  ready: boolean;
  /** Web and other platforms without a native store. */
  unconfigured: boolean;
  openPaywall: (source?: string) => Promise<boolean>;
  restore: () => Promise<void>;
  manageSubscription: () => Promise<void>;
  devTogglePro: () => void;
  offer: OfferController;
};

const ProContext = createContext<ProContextValue | null>(null);

function isUserCancelled(error: unknown): boolean {
  const code = (error as { code?: string })?.code ?? '';
  return code.toLowerCase().includes('cancel') || code.toLowerCase().includes('user');
}

function ProProviderInner({ children }: { children: ReactNode }) {
  const unconfigured = Platform.OS === 'web';
  const [storePro, setStorePro] = useState(false);
  const [rewardPro, setRewardPro] = useState(false);
  const [ready, setReady] = useState(unconfigured);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [offerStatus, setOfferStatus] = useState<OfferStatus>('loading');
  const [eligibility, setEligibility] = useState<Record<string, Eligibility>>(() =>
    defaultEligibility(SUBSCRIPTION_SKUS),
  );
  const [busy, setBusy] = useState(false);
  const paywallDone = useRef<((bought: boolean) => void) | null>(null);
  const paywallSource = useRef('unknown');
  const [devPro, setDevPro] = useState(false);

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
      if (!isUserCancelled(error)) Alert.alert('Purchase not completed', 'Nothing was charged. Please try again.');
    },
    onError: (error) => {
      console.warn('IAP error', error);
      setOfferStatus('unavailable');
    },
  });

  const closePaywall = useCallback((bought: boolean) => {
    setPaywallOpen(false);
    setBusy(false);
    paywallDone.current?.(bought);
    paywallDone.current = null;
  }, []);

  const loadCatalog = useCallback(async () => {
    if (unconfigured || !connected) return;
    setOfferStatus('loading');
    try {
      await fetchProducts({ skus: [...SUBSCRIPTION_SKUS], type: 'subs' });
      await fetchProducts({ skus: [...IN_APP_SKUS], type: 'in-app' });
      setEligibility(defaultEligibility(SUBSCRIPTION_SKUS));
      const mapped = catalogToRawPackages(subscriptions, products);
      setOfferStatus(mapped.length > 0 ? 'ready' : 'unavailable');
    } catch (e) {
      console.warn('Product fetch failed', e);
      setOfferStatus('unavailable');
    }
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
    if (unconfigured) return;
    if (!connected) return;
    let active = true;
    (async () => {
      try {
        await syncStorePro();
      } catch (e) {
        console.warn('Ownership check failed', e);
      } finally {
        if (active) setReady(true);
      }
      await loadCatalog();
    })();
    return () => {
      active = false;
    };
  }, [unconfigured, connected, syncStorePro, loadCatalog]);

  const rawPackages = useMemo(() => {
    if (unconfigured || !connected) return [] as RawPackage[];
    return catalogToRawPackages(subscriptions, products);
  }, [subscriptions, products, connected, unconfigured]);

  const openPaywall = useCallback(
    async (source = 'unknown') => {
      if (unconfigured) {
        Alert.alert('Purchases not available', 'In-app purchases require an iOS or Android development build.');
        return false;
      }
      paywallSource.current = source;
      notePaywallShown();
      logPaywallShown(source);
      setOfferStatus('loading');
      void loadCatalog();
      paywallDone.current?.(false);
      return new Promise<boolean>((resolve) => {
        paywallDone.current = resolve;
        setPaywallOpen(true);
      });
    },
    [unconfigured, loadCatalog],
  );

  const purchasePlan = useCallback(
    async (productIdentifier: string) => {
      if (unconfigured) return;
      setBusy(true);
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
        if (!isUserCancelled(e)) Alert.alert('Purchase not completed', 'Nothing was charged. Please try again.');
        setBusy(false);
      }
    },
    [unconfigured, requestPurchase],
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
      packages: rawPackages,
      status: offerStatus === 'loading' && rawPackages.length > 0 ? 'ready' : offerStatus,
      eligibility,
      busy,
      purchase: (productIdentifier: string) => {
        void purchasePlan(productIdentifier);
      },
      restore: () => {
        void restoreFromPaywall();
      },
      retry: () => {
        void loadCatalog();
      },
    }),
    [rawPackages, offerStatus, eligibility, busy, purchasePlan, restoreFromPaywall, loadCatalog],
  );

  const isPro = unconfigured ? devPro : storePro || rewardPro;

  const value = useMemo<ProContextValue>(
    () => ({
      isPro,
      ready,
      unconfigured,
      openPaywall,
      restore,
      manageSubscription,
      devTogglePro: () => setDevPro((p) => !p),
      offer,
    }),
    [isPro, ready, unconfigured, openPaywall, restore, manageSubscription, offer],
  );

  return (
    <ProContext.Provider value={value}>
      {children}
      <Modal
        visible={paywallOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        statusBarTranslucent
        onRequestClose={() => closePaywall(false)}
      >
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          {paywallOpen ? (
            <PaywallScreen
              packages={offer.packages}
              status={offer.status}
              eligibility={offer.eligibility}
              busy={offer.busy}
              onPurchase={offer.purchase}
              onRestore={offer.restore}
              onRetry={offer.retry}
              onDismiss={() => closePaywall(false)}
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