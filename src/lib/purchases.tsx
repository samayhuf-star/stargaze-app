import { deepLinkToSubscriptions, useIAP } from 'expo-iap';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, Linking, Modal, Platform } from 'react-native';
import {
  checkAndroidPro,
  configureAndroidRevenueCat,
  fetchAndroidPackages,
  getAndroidManageSubscriptionsUrl,
  isAndroidStoreBillingSupported,
  purchaseAndroidPackage,
  restoreAndroidPurchases,
} from './androidRevenueCat';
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
import { pickOfferToken } from './androidBilling';
import type { Eligibility, OfferStatus, RawPackage } from './paywall';

export const PRO_ENTITLEMENT = 'pro';

/**
 * Android is FREE with AdMob ads by default: every Pro feature is unlocked and the optional Pro plans
 * (Weekly / Monthly / Yearly / Lifetime) remove ALL ads as soon as one is bought. iOS is unchanged (paywall + subscriptions).
 * isPro is the real store entitlement and drives ads (AdsProvider, Remove ads button, first-launch paywall);
 * hasAllFeatures is what feature gates read. They are separate so unlocking features never turns ads off.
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

function isUserCancelled(error: unknown): boolean {
  const code = (error as { code?: string })?.code ?? '';
  return code.toLowerCase().includes('cancel') || code.toLowerCase().includes('user');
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
      // Play "pending" purchases (delayed payment methods) are not entitled yet.
      if (purchase.purchaseState === 'pending') {
        setBusy(false);
        Alert.alert('Payment pending', 'Your payment is still being processed. Stargaze Pro unlocks automatically when it completes.');
        return;
      }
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
      if (unconfigured) {
        Alert.alert('Purchases not available', 'In-app purchases require an iOS or Android development build.');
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
      notePurchasePrompt();
      logPurchaseStarted(productIdentifier);
      try {
        if (!connected) await refreshCatalog();
        const isSub = (SUBSCRIPTION_SKUS as readonly string[]).includes(productIdentifier);
        if (isSub) {
          // Google Play needs an offerToken to buy a subscription base plan.
          let google: { skus: string[]; subscriptionOffers?: { sku: string; offerToken: string }[] } = { skus: [productIdentifier] };
          if (Platform.OS === 'android') {
            const row = subscriptions.find((s) => s.id === productIdentifier) as { subscriptionOffers?: Parameters<typeof pickOfferToken>[0] } | undefined;
            const offerToken = pickOfferToken(row?.subscriptionOffers);
            if (!offerToken) {
              Alert.alert('Purchase not available', 'Google Play has not returned this plan yet. Please try again in a moment.');
              void refreshCatalog();
              setBusy(false);
              return;
            }
            google = { skus: [productIdentifier], subscriptionOffers: [{ sku: productIdentifier, offerToken }] };
          }
          await requestPurchase({
            type: 'subs',
            request: {
              apple: { sku: productIdentifier },
              google,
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
    [unconfigured, connected, requestPurchase, refreshCatalog, subscriptions],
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
        visible={paywallOpen}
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


function AndroidProProvider({ children }: { children: ReactNode }) {
  const billingSupported = isAndroidStoreBillingSupported();
  const [storePro, setStorePro] = useState(false);
  const [rewardPro, setRewardPro] = useState(false);
  const [ready] = useState(true);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [catalogTick, setCatalogTick] = useState(0);
  const [eligibility] = useState<Record<string, Eligibility>>(() => defaultEligibility(SUBSCRIPTION_SKUS));
  const [busy, setBusy] = useState(false);
  const paywallDone = useRef<((bought: boolean) => void) | null>(null);
  const [paywallAnalyticsSource, setPaywallAnalyticsSource] = useState('unknown');
  const [devPro, setDevPro] = useState(false);
  const configuredRef = useRef(false);

  const refreshOwnership = useCallback(async () => {
    const rewarded = await rewardedUnlockActive();
    setRewardPro(rewarded);
  }, []);

  const closePaywall = useCallback((bought: boolean) => {
    setPaywallOpen(false);
    setBusy(false);
    paywallDone.current?.(bought);
    paywallDone.current = null;
  }, []);

  const refreshCatalog = useCallback(async (): Promise<RawPackage[]> => {
    if (!billingSupported || !configuredRef.current) return getCatalogPackagesSync();
    try {
      const mapped = await fetchAndroidPackages();
      if (mapped.length > 0) {
        setCatalogPackages(mapped);
        setCatalogTick((t) => t + 1);
        return mapped;
      }
    } catch (e) {
      console.warn('RevenueCat offerings fetch failed', e);
    }
    return getCatalogPackagesSync();
  }, [billingSupported]);

  useEffect(() => {
    void hydrateCatalogCache().then((rows) => {
      if (rows?.length) queueMicrotask(() => setCatalogTick((t) => t + 1));
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await refreshOwnership();
      if (!billingSupported) {
        setStorePro(false);
        return;
      }
      try {
        const ok = await configureAndroidRevenueCat((pro) => {
          if (!cancelled) setStorePro(pro);
        });
        if (!ok || cancelled) return;
        configuredRef.current = true;
        const [pro] = await Promise.all([checkAndroidPro(), refreshCatalog()]);
        if (!cancelled) setStorePro(pro);
      } catch (e) {
        console.warn('Android RevenueCat init failed', e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [billingSupported, refreshOwnership, refreshCatalog]);

  const displayPackages = useMemo(() => {
    void catalogTick;
    return getCatalogPackagesSync();
  }, [catalogTick]);

  const openPaywall = useCallback(
    async (source = 'unknown') => {
      if (!billingSupported) {
        Alert.alert('Purchases not available', 'In-app purchases are not available on this store build. All features are already unlocked.');
        return false;
      }
      setPaywallAnalyticsSource(source);
      notePaywallShown();
      void refreshCatalog();
      paywallDone.current?.(false);
      return new Promise<boolean>((resolve) => {
        paywallDone.current = resolve;
        setPaywallOpen(true);
      });
    },
    [billingSupported, refreshCatalog],
  );

  const purchasePlan = useCallback(
    async (productIdentifier: string) => {
      if (!billingSupported) {
        Alert.alert('Purchases not available', 'In-app purchases are not available on this store build.');
        return;
      }
      setBusy(true);
      notePurchasePrompt();
      logPurchaseStarted(productIdentifier);
      try {
        if (!configuredRef.current) {
          const ok = await configureAndroidRevenueCat((pro) => setStorePro(pro));
          configuredRef.current = ok;
        }
        const res = await purchaseAndroidPackage(productIdentifier);
        if (res === 'purchased') {
          logPurchaseCompleted(productIdentifier);
          setStorePro(true);
          await refreshOwnership();
          closePaywall(true);
          return;
        }
        if (res === 'unavailable') {
          Alert.alert('Purchase not available', 'This plan is not available right now. Please try again in a moment.');
          void refreshCatalog();
        }
      } catch {
        Alert.alert('Purchase not completed', 'Nothing was charged. Please try again.');
      } finally {
        setBusy(false);
      }
    },
    [billingSupported, refreshOwnership, closePaywall, refreshCatalog],
  );

  const restore = useCallback(async () => {
    if (!billingSupported) return;
    try {
      const pro = await restoreAndroidPurchases();
      setStorePro(pro);
    } catch (e) {
      console.warn('Restore failed', e);
    }
  }, [billingSupported]);

  const restoreFromPaywall = useCallback(async () => {
    if (!billingSupported || busy) return;
    setBusy(true);
    try {
      const pro = await restoreAndroidPurchases();
      setStorePro(pro);
      const rewarded = await rewardedUnlockActive();
      if (pro || rewarded) closePaywall(true);
      else Alert.alert('Nothing to restore', 'No Stargaze Pro purchase was found for this account.');
    } catch {
      Alert.alert('Nothing to restore', 'No Stargaze Pro purchase was found for this account.');
    } finally {
      setBusy(false);
    }
  }, [billingSupported, busy, closePaywall]);

  const manageSubscription = useCallback(async () => {
    try {
      await Linking.openURL(getAndroidManageSubscriptionsUrl());
    } catch (e) {
      console.warn('Subscription management failed', e);
    }
  }, []);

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

  const isPro = storePro || rewardPro;
  const hasAllFeatures = true;

  const value = useMemo<ProContextValue>(
    () => ({
      isPro,
      hasAllFeatures,
      ready,
      unconfigured: !billingSupported,
      openPaywall,
      restore,
      manageSubscription,
      devTogglePro: () => setDevPro((p) => !p),
      offer,
    }),
    [isPro, hasAllFeatures, ready, billingSupported, openPaywall, restore, manageSubscription, offer, devPro],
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
  if (Platform.OS === 'android') {
    return <AndroidProProvider>{children}</AndroidProProvider>;
  }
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