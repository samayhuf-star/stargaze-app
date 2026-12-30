import {
  deepLinkToSubscriptions,
  fetchProducts as fetchStoreProducts,
  getAvailablePurchases,
  isEligibleForIntroOfferIOS,
  useIAP,
  type Product,
  type ProductSubscription,
} from 'expo-iap';
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import { logPurchaseCompleted, logPurchaseStarted } from './analytics';
import { notePaywallShown, notePurchasePrompt, rewardedUnlockActive } from './ads/caps';
import { catalogToRawPackages, defaultEligibility } from './iap-mapping';
import {
  getCatalogPackagesSync,
  hydrateCatalogCache,
  setCatalogPackages,
} from './iap-catalog-cache';
import { ALL_SKUS, IN_APP_SKUS, PRODUCT_IDS, SUBSCRIPTION_SKUS } from './products';
import { STORE_TIMEOUT_MS, grantsPro, isAlreadyOwned, isOwned, isPendingApproval, isUserCancelled, storeCanSell, withTimeout } from './purchase-guard';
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
  unconfigured: boolean;
  openPaywall: (source?: string) => Promise<boolean>;
  restore: () => Promise<void>;
  manageSubscription: () => Promise<void>;
  devTogglePro: () => void;
  /** Re-read the 24-hour unlock after a rewarded ad. */
  refreshReward: () => Promise<void>;
  /** Used by the /upgrade screen. */
  paywallSource: string;
  closePaywall: (bought: boolean, alreadyLeft?: boolean) => void;
  offer: OfferController;
};

const ProContext = createContext<ProContextValue | null>(null);

async function lookupStoreIds(sku: string): Promise<string[]> {
  const type = (SUBSCRIPTION_SKUS as readonly string[]).includes(sku) ? 'subs' : 'in-app';
  const rows = await fetchStoreProducts({ skus: [sku], type });
  return (rows ?? []).map((row) => row.id);
}

/** Ask StoreKit whether this Apple ID can still use each subscription's free trial. */
async function lookupEligibility(subs: readonly ProductSubscription[]): Promise<Record<string, Eligibility>> {
  const out = defaultEligibility(SUBSCRIPTION_SKUS, Platform.OS);
  if (Platform.OS !== 'ios') return out;
  for (const sub of subs) {
    if (sub.platform !== 'ios' || !sub.subscriptionGroupIdIOS) continue;
    try {
      out[sub.id] = (await isEligibleForIntroOfferIOS(sub.subscriptionGroupIdIOS)) ? 'eligible' : 'ineligible';
    } catch {
      /* Not confirmed: do not promise a trial. */
    }
  }
  return out;
}

async function ownsPro(): Promise<boolean> {
  const purchases = await getAvailablePurchases({ onlyIncludeActiveItemsIOS: true });
  return purchases.some((purchase) => isOwned(purchase, ALL_SKUS));
}

function ProProviderInner({ children }: { children: ReactNode }) {
  const unconfigured = Platform.OS === 'web';
  const [storePro, setStorePro] = useState(false);
  const [rewardPro, setRewardPro] = useState(false);
  /** Do not block paywall route on ownership or catalog fetch. */
  const [ready] = useState(true);
  const [packages, setPackages] = useState<RawPackage[]>(getCatalogPackagesSync);
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [eligibility, setEligibility] = useState<Record<string, Eligibility>>(() => defaultEligibility(SUBSCRIPTION_SKUS, Platform.OS));
  const [busy, setBusy] = useState(false);
  const paywallDone = useRef<((bought: boolean) => void) | null>(null);
  const [paywallSource, setPaywallSource] = useState('unknown');
  const [devPro, setDevPro] = useState(false);
  const fetchInFlight = useRef(false);
  const purchaseMessageShown = useRef(false);

  const closePaywall = useCallback((bought: boolean, alreadyLeft = false) => {
    setBusy(false);
    const done = paywallDone.current;
    if (!done) return;
    paywallDone.current = null;
    if (!alreadyLeft && router.canGoBack()) router.back();
    done(bought);
  }, []);

  /** expo-iap reports one failure through both the event and the rejected promise. Show it once. */
  const reportPurchaseError = useCallback(
    (error: unknown) => {
      setBusy(false);
      if (isUserCancelled(error) || purchaseMessageShown.current) return;
      purchaseMessageShown.current = true;
      if (isPendingApproval(error)) {
        Alert.alert('Waiting for approval', 'Your purchase needs approval. Stargaze Pro unlocks when it is approved.');
        return;
      }
      if (isAlreadyOwned(error)) {
        ownsPro().then(
          (pro) => {
            setStorePro(pro);
            if (pro) closePaywall(true);
            else Alert.alert('Already purchased', 'Tap Restore Purchases to unlock Stargaze Pro.');
          },
          () => Alert.alert('Already purchased', 'Tap Restore Purchases to unlock Stargaze Pro.'),
        );
        return;
      }
      Alert.alert('Purchase not completed', 'Please try again. If you were charged, tap Restore Purchases.');
    },
    [closePaywall],
  );

  const refreshReward = useCallback(async () => {
    setRewardPro(await rewardedUnlockActive());
  }, []);

  const { connected, requestPurchase, restorePurchases, finishTransaction, reconnect } = useIAP({
    onPurchaseSuccess: async (purchase) => {
      if (purchase.purchaseState === 'pending') {
        reportPurchaseError({ code: 'pending' });
        return;
      }
      // The verified transaction is the proof. Do not wait for a second store query to unlock.
      if (grantsPro(purchase, ALL_SKUS)) {
        setStorePro(true);
        closePaywall(true);
      } else {
        setBusy(false);
      }
      logPurchaseCompleted(purchase.productId);
      try {
        await finishTransaction({ purchase, isConsumable: false });
      } catch (e) {
        console.warn('finishTransaction failed', e);
      }
    },
    onPurchaseError: reportPurchaseError,
    onError: (error) => {
      console.warn('IAP error', error);
    },
  });

  const refreshCatalog = useCallback(async (): Promise<void> => {
    if (fetchInFlight.current) return;
    fetchInFlight.current = true;
    try {
      // Asked separately, so a problem with one product type does not hide the other.
      const [subs, inApp] = await Promise.allSettled([
        withTimeout(fetchStoreProducts({ skus: [...SUBSCRIPTION_SKUS], type: 'subs' }), STORE_TIMEOUT_MS),
        withTimeout(fetchStoreProducts({ skus: [...IN_APP_SKUS], type: 'in-app' }), STORE_TIMEOUT_MS),
      ]);
      const subRows = (subs.status === 'fulfilled' ? subs.value ?? [] : []) as ProductSubscription[];
      const inAppRows = (inApp.status === 'fulfilled' ? inApp.value ?? [] : []) as Product[];
      const mapped = catalogToRawPackages(subRows, inAppRows);
      if (mapped.length === 0) {
        setCatalogFailed(true);
        return;
      }
      setCatalogPackages(mapped);
      setPackages(mapped);
      setCatalogFailed(false);
      setEligibility(await lookupEligibility(subRows));
    } finally {
      fetchInFlight.current = false;
    }
  }, []);

  const retryCatalog = useCallback(async () => {
    setCatalogFailed(false);
    if (connected || (await reconnect())) await refreshCatalog();
    else setCatalogFailed(true);
  }, [connected, reconnect, refreshCatalog]);

  useEffect(() => {
    void hydrateCatalogCache().then((rows) => {
      if (rows?.length) setPackages(rows);
    });
  }, []);

  useEffect(() => {
    if (unconfigured || !connected) return;
    queueMicrotask(() => {
      ownsPro().then(setStorePro, (e) => console.warn('Ownership check failed', e));
      void refreshCatalog();
    });
  }, [unconfigured, connected, refreshCatalog]);

  useEffect(() => {
    if (unconfigured || connected) return;
    const timer = setTimeout(() => setCatalogFailed(true), STORE_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [unconfigured, connected]);

  useEffect(() => {
    if (unconfigured) return;
    queueMicrotask(() => void refreshReward());
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshReward();
    });
    return () => sub.remove();
  }, [unconfigured, refreshReward]);

  const status: OfferStatus = packages.length > 0 ? 'ready' : catalogFailed ? 'unavailable' : 'loading';

  const openPaywall = useCallback(
    async (source = 'unknown') => {
      if (unconfigured) {
        Alert.alert('Purchases not available', 'In-app purchases need the installed app, not the web preview.');
        return false;
      }
      setPaywallSource(source);
      notePaywallShown();
      if (connected) void refreshCatalog();
      if (paywallDone.current) return false; // already open
      return new Promise<boolean>((resolve) => {
        paywallDone.current = resolve;
        router.push('/upgrade');
      });
    },
    [unconfigured, connected, refreshCatalog],
  );

  const purchasePlan = useCallback(
    async (productIdentifier: string) => {
      if (unconfigured) return;
      setBusy(true);
      purchaseMessageShown.current = false;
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
      } finally {
        setBusy(false);
      }
    },
    [unconfigured, connected, reconnect, requestPurchase, reportPurchaseError],
  );

  const restore = useCallback(async () => {
    if (unconfigured || busy) return;
    setBusy(true);
    try {
      if (!connected && !(await reconnect())) throw new Error('store not connected');
      await restorePurchases();
      const pro = await ownsPro();
      setStorePro(pro);
      if (pro) {
        closePaywall(true);
        Alert.alert('Purchases restored', 'Stargaze Pro is active.');
      } else {
        Alert.alert('Nothing to restore', 'No Stargaze Pro purchase was found for this account.');
      }
    } catch (e) {
      if (!isUserCancelled(e)) Alert.alert('Restore did not finish', 'Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }, [unconfigured, busy, connected, reconnect, restorePurchases, closePaywall]);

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
      packages,
      status,
      eligibility,
      busy,
      purchase: (productIdentifier: string) => {
        void purchasePlan(productIdentifier);
      },
      restore: () => {
        void restore();
      },
      retry: () => {
        void retryCatalog();
      },
    }),
    [packages, status, eligibility, busy, purchasePlan, restore, retryCatalog],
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
      refreshReward,
      paywallSource,
      closePaywall,
      offer,
    }),
    [isPro, ready, unconfigured, openPaywall, restore, manageSubscription, refreshReward, paywallSource, closePaywall, offer],
  );

  return <ProContext.Provider value={value}>{children}</ProContext.Provider>;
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