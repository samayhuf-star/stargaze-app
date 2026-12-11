import {
  currentEntitlementIOS,
  endConnection,
  fetchProducts,
  finishTransaction,
  initConnection,
  isEligibleForIntroOfferIOS,
  isUserCancelledError,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
  showManageSubscriptionsIOS,
  type Product,
  type ProductSubscription,
  type ProductSubscriptionIOS,
  type Purchase,
} from 'expo-iap';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, Modal, Platform } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { PaywallScreen } from '../components/Paywall';
import { logAnalyticsEvent } from './analytics';
import {
  canStartLifetimeAppTrial,
  isLifetimeAppTrialActive,
  startLifetimeAppTrial,
} from './lifetime-trial';
import type { Eligibility, OfferStatus, RawIntro, RawPackage } from './paywall';
import { buildPlans } from './paywall';
import {
  ALL_PREMIUM_SKUS,
  IN_APP_SKUS,
  PRO_ENTITLEMENT,
  STORE_PRODUCT_IDS,
  SUBSCRIPTION_SKUS,
  type OpenPaywallContext,
  type PaywallPlacement,
  type PlanKindPref,
} from './store-products';

export { PRO_ENTITLEMENT };

const configured = Platform.OS === 'ios';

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
  /** True when IAP is unavailable on this platform; development toggle is shown instead. */
  unconfigured: boolean;
  lifetimeAppTrialEligible: boolean;
  openPaywall: (context?: string | OpenPaywallContext) => Promise<boolean>;
  restore: () => Promise<void>;
  manageSubscription: () => Promise<void>;
  devTogglePro: () => void;
  offer: OfferController;
};

const ProContext = createContext<ProContextValue | null>(null);

const PACKAGE_TYPE_BY_SKU: Record<string, string> = {
  [STORE_PRODUCT_IDS.weekly]: 'WEEKLY',
  [STORE_PRODUCT_IDS.monthly]: 'MONTHLY',
  [STORE_PRODUCT_IDS.yearly]: 'ANNUAL',
  [STORE_PRODUCT_IDS.lifetime]: 'LIFETIME',
};

function introFromSubscription(sub: ProductSubscriptionIOS): RawIntro | null {
  const mode = sub.introductoryPricePaymentModeIOS;
  if (mode === 'free-trial' || sub.introductoryPriceAsAmountIOS === '0' || sub.introductoryPriceIOS === '0') {
    const units = Number.parseInt(sub.introductoryPriceNumberOfPeriodsIOS ?? '7', 10);
    return {
      price: 0,
      periodNumberOfUnits: Number.isFinite(units) && units > 0 ? units : 7,
      periodUnit: sub.introductoryPriceSubscriptionPeriodIOS ?? 'DAY',
    };
  }
  if (sub.introductoryPriceIOS || sub.introductoryPriceAsAmountIOS) {
    const amount = Number.parseFloat(sub.introductoryPriceAsAmountIOS ?? sub.introductoryPriceIOS ?? '0');
    const units = Number.parseInt(sub.introductoryPriceNumberOfPeriodsIOS ?? '0', 10);
    if (Number.isFinite(amount) && amount > 0) {
      return {
        price: amount,
        periodNumberOfUnits: units > 0 ? units : undefined,
        periodUnit: sub.introductoryPriceSubscriptionPeriodIOS ?? undefined,
      };
    }
  }
  const offer = sub.subscriptionOffers?.find((row) => row.type === 'introductory');
  if (offer?.price !== undefined && offer.price <= 0) {
    return { price: 0, periodNumberOfUnits: 7, periodUnit: 'DAY' };
  }
  return null;
}

function productToRaw(item: Product | ProductSubscription): RawPackage {
  const isSub = item.type === 'subs';
  const sub = isSub ? (item as ProductSubscription) : null;
  const subIos = sub && sub.platform === 'ios' ? (sub as ProductSubscriptionIOS) : null;
  const packageType = PACKAGE_TYPE_BY_SKU[item.id] ?? 'CUSTOM';
  const intro = packageType === 'ANNUAL' && subIos ? introFromSubscription(subIos) : null;
  return {
    identifier: packageType === 'CUSTOM' ? item.id : packageType,
    packageType,
    product: {
      identifier: item.id,
      priceString: item.displayPrice,
      price: typeof item.price === 'number' ? item.price : null,
      title: item.title,
      introPrice: intro,
    },
  };
}

async function hasPremiumEntitlement(): Promise<boolean> {
  for (const sku of ALL_PREMIUM_SKUS) {
    try {
      const entitlement = await currentEntitlementIOS(sku);
      if (entitlement) return true;
    } catch {
      /* entitlement not found for sku */
    }
  }
  return false;
}

export function ProProvider({ children }: { children: ReactNode }) {
  const unconfigured = !configured;
  const [isPro, setIsPro] = useState(false);
  const [ready, setReady] = useState(unconfigured);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [paywallPlacement, setPaywallPlacement] = useState<PaywallPlacement>('settings');
  const [storeProducts, setStoreProducts] = useState<RawPackage[]>([]);
  const [offerStatus, setOfferStatus] = useState<OfferStatus>('loading');
  const [eligibility, setEligibility] = useState<Record<string, Eligibility>>({});
  const [busy, setBusy] = useState(false);
  const paywallDone = useRef<((bought: boolean) => void) | null>(null);
  const pendingProductId = useRef<string | null>(null);
  const subscriptionGroupId = useRef<string | null>(null);
  const storeProductsRef = useRef(storeProducts);
  const eligibilityRef = useRef(eligibility);

  useEffect(() => {
    storeProductsRef.current = storeProducts;
    eligibilityRef.current = eligibility;
  }, [storeProducts, eligibility]);

  const closePaywall = useCallback((bought: boolean) => {
    setPaywallOpen(false);
    setBusy(false);
    paywallDone.current?.(bought);
    paywallDone.current = null;
  }, []);

  const [lifetimeAppTrialEligible, setLifetimeAppTrialEligible] = useState(false);
  const [paywallPreselectPlan, setPaywallPreselectPlan] = useState<PlanKindPref | null>(null);

  const refreshAccessFlags = useCallback(async () => {
    if (unconfigured) return false;
    const storePro = await hasPremiumEntitlement();
    const trialPro = await isLifetimeAppTrialActive();
    const pro = storePro || trialPro;
    setIsPro(pro);
    setLifetimeAppTrialEligible(await canStartLifetimeAppTrial());
    if (pro) closePaywall(true);
    return pro;
  }, [unconfigured, closePaywall]);

  const applyEntitlement = refreshAccessFlags;

  const loadOfferings = useCallback(async () => {
    if (unconfigured) return;
    setOfferStatus('loading');
    try {
      const [subscriptions, inApp] = await Promise.all([
        fetchProducts({ skus: [...SUBSCRIPTION_SKUS], type: 'subs' }),
        fetchProducts({ skus: [...IN_APP_SKUS], type: 'in-app' }),
      ]);
      const rows: RawPackage[] = [];
      for (const item of subscriptions ?? []) {
        rows.push(productToRaw(item));
        if (item.platform === 'ios' && item.type === 'subs' && item.subscriptionGroupIdIOS) {
          subscriptionGroupId.current = item.subscriptionGroupIdIOS;
        }
      }
      for (const item of inApp ?? []) {
        rows.push(productToRaw(item));
      }

      const targetOrder = [STORE_PRODUCT_IDS.yearly, STORE_PRODUCT_IDS.monthly, STORE_PRODUCT_IDS.lifetime, STORE_PRODUCT_IDS.weekly];
      rows.sort((a, b) => {
        const ai = targetOrder.indexOf(a.product.identifier as (typeof targetOrder)[number]);
        const bi = targetOrder.indexOf(b.product.identifier as (typeof targetOrder)[number]);
        return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
      });

      setStoreProducts(rows);
      if (rows.length === 0) {
        setOfferStatus('unavailable');
        return;
      }

      const nextEligibility: Record<string, Eligibility> = {};
      const groupId = subscriptionGroupId.current;
      let groupEligible: boolean | null = null;
      if (groupId) {
        try {
          groupEligible = await isEligibleForIntroOfferIOS(groupId);
        } catch (error) {
          console.warn('Intro offer eligibility failed', error);
        }
      }
      for (const row of rows) {
        if (row.packageType !== 'ANNUAL' || row.product.introPrice == null) {
          nextEligibility[row.product.identifier] = 'none';
          continue;
        }
        if (groupEligible === true) nextEligibility[row.product.identifier] = 'eligible';
        else if (groupEligible === false) nextEligibility[row.product.identifier] = 'ineligible';
        else nextEligibility[row.product.identifier] = 'unknown';
      }
      setEligibility(nextEligibility);
      setOfferStatus('ready');
    } catch (error) {
      console.warn('Store products failed', error);
      setStoreProducts([]);
      setOfferStatus('unavailable');
    }
  }, [unconfigured]);

  useEffect(() => {
    if (unconfigured) return;
    let active = true;

    const onPurchaseUpdated = async (purchase: Purchase) => {
      try {
        const productId = purchase.productId;
        await finishTransaction({ purchase, isConsumable: false });
        const pro = await applyEntitlement();
        if (pro) {
          void logAnalyticsEvent('purchase_success', { product_id: productId });
          if (productId === STORE_PRODUCT_IDS.yearly) {
            const trialEligible =
              eligibilityRef.current[productId] === 'eligible' || eligibilityRef.current[productId] === 'unknown';
            const row = storeProductsRef.current.find((item) => item.product.identifier === productId);
            if (row?.product.introPrice && row.product.introPrice.price <= 0 && trialEligible) {
              void logAnalyticsEvent('trial_start', { product_id: productId });
            }
          }
        } else {
          void logAnalyticsEvent('purchase_fail', { product_id: productId, reason: 'no_entitlement' });
        }
      } catch (error) {
        console.warn('Finish transaction failed', error);
        void logAnalyticsEvent('purchase_fail', {
          product_id: purchase.productId,
          reason: 'finish_failed',
        });
      } finally {
        setBusy(false);
        pendingProductId.current = null;
      }
    };

    const onPurchaseError = (error: unknown) => {
      setBusy(false);
      const productId = pendingProductId.current ?? 'unknown';
      pendingProductId.current = null;
      if (isUserCancelledError(error)) return;
      void logAnalyticsEvent('purchase_fail', { product_id: productId, reason: 'store_error' });
      Alert.alert('Purchase not completed', 'Nothing was charged. Please try again.');
    };

    const updatedSub = purchaseUpdatedListener(onPurchaseUpdated);
    const errorSub = purchaseErrorListener(onPurchaseError);

    (async () => {
      try {
        await initConnection();
        if (!active) return;
        await applyEntitlement();
        await loadOfferings();
      } catch (error) {
        console.warn('StoreKit setup failed', error);
        setOfferStatus('unavailable');
      } finally {
        if (active) setReady(true);
      }
    })();

    return () => {
      active = false;
      updatedSub.remove();
      errorSub.remove();
      void endConnection();
    };
  }, [unconfigured, applyEntitlement, loadOfferings]);

  const openPaywall = useCallback(
    async (context: string | OpenPaywallContext = 'settings') => {
      if (unconfigured) {
        Alert.alert('Purchases not available', 'In-app purchases are only supported on iOS development builds.');
        return false;
      }
      const known: PaywallPlacement[] = ['post_onboarding', 'daily', 'usage', 'settings'];
      const parsed: OpenPaywallContext =
        typeof context === 'string'
          ? {
              placement: known.includes(context as PaywallPlacement) ? (context as PaywallPlacement) : 'usage',
            }
          : context;
      setPaywallPlacement(parsed.placement);
      setPaywallPreselectPlan(parsed.preselectPlan ?? null);
      paywallDone.current?.(false);
      setOfferStatus((status) => (storeProducts.length > 0 ? status : 'loading'));
      return new Promise<boolean>((resolve) => {
        paywallDone.current = resolve;
        setPaywallOpen(true);
        void logAnalyticsEvent('paywall_view', { placement: parsed.placement });
      });
    },
    [unconfigured, storeProducts.length],
  );

  const purchasePlan = useCallback(
    async (productIdentifier: string) => {
      const row = storeProducts.find((item) => item.product.identifier === productIdentifier);
      if (!row) {
        Alert.alert('App Store unavailable', "Prices couldn't be loaded. Check your connection and try again.");
        return;
      }
      setBusy(true);
      pendingProductId.current = productIdentifier;
      void logAnalyticsEvent('purchase_attempt', { product_id: productIdentifier });

      const plans = buildPlans(storeProducts, offerStatus, eligibility, { lifetimeAppTrialEligible });
      const selected = plans.find((plan) => plan.productIdentifier === productIdentifier);
      const startsAppLifetimeTrial =
        productIdentifier === STORE_PRODUCT_IDS.lifetime &&
        lifetimeAppTrialEligible &&
        (selected?.trialDays ?? 0) > 0;

      if (startsAppLifetimeTrial) {
        try {
          await startLifetimeAppTrial();
          setLifetimeAppTrialEligible(false);
          await refreshAccessFlags();
          void logAnalyticsEvent('trial_start', { product_id: productIdentifier, trial_type: 'app_lifetime' });
          closePaywall(true);
        } catch (error) {
          console.warn('Lifetime app trial failed', error);
          void logAnalyticsEvent('purchase_fail', { product_id: productIdentifier, reason: 'app_trial_failed' });
          Alert.alert('Trial not started', 'Please try again.');
        } finally {
          setBusy(false);
          pendingProductId.current = null;
        }
        return;
      }

      try {
        const isSub = row.packageType !== 'LIFETIME';
        await requestPurchase({
          type: isSub ? 'subs' : 'in-app',
          request: { apple: { sku: productIdentifier } },
        });
      } catch (error) {
        setBusy(false);
        pendingProductId.current = null;
        if (!isUserCancelledError(error)) {
          void logAnalyticsEvent('purchase_fail', { product_id: productIdentifier, reason: 'request_failed' });
          Alert.alert('Purchase not completed', 'Nothing was charged. Please try again.');
        }
      }
    },
    [storeProducts, offerStatus, eligibility, lifetimeAppTrialEligible, refreshAccessFlags, closePaywall],
  );

  const restore = useCallback(async () => {
    if (unconfigured) return;
    try {
      await applyEntitlement();
    } catch (error) {
      console.warn('Restore failed', error);
    }
  }, [unconfigured, applyEntitlement]);

  const restoreFromPaywall = useCallback(async () => {
    if (unconfigured || busy) return;
    setBusy(true);
    try {
      const pro = await applyEntitlement();
      if (pro) closePaywall(true);
      else Alert.alert('Nothing to restore', 'No Stargaze Pro purchase was found for this Apple ID.');
    } catch (error) {
      console.warn('Restore failed', error);
      Alert.alert('Restore failed', 'Please try again.');
    } finally {
      setBusy(false);
    }
  }, [unconfigured, busy, closePaywall, applyEntitlement]);

  const manageSubscription = useCallback(async () => {
    if (unconfigured) return;
    try {
      await showManageSubscriptionsIOS();
      await applyEntitlement();
    } catch (error) {
      console.warn('Manage subscriptions failed', error);
    }
  }, [unconfigured, applyEntitlement]);

  const offer = useMemo<OfferController>(
    () => ({
      packages: storeProducts,
      status: offerStatus === 'loading' && storeProducts.length > 0 ? 'ready' : offerStatus,
      eligibility,
      busy,
      purchase: (productIdentifier: string) => {
        void purchasePlan(productIdentifier);
      },
      restore: () => {
        void restoreFromPaywall();
      },
      retry: () => {
        void loadOfferings();
      },
    }),
    [storeProducts, offerStatus, eligibility, busy, purchasePlan, restoreFromPaywall, loadOfferings],
  );

  const value = useMemo<ProContextValue>(
    () => ({
      isPro,
      ready,
      unconfigured,
      lifetimeAppTrialEligible,
      openPaywall,
      restore,
      manageSubscription,
      devTogglePro: () => setIsPro((p) => !p),
      offer,
    }),
    [isPro, ready, unconfigured, lifetimeAppTrialEligible, openPaywall, restore, manageSubscription, offer],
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
              placement={paywallPlacement}
              lifetimeAppTrialEligible={lifetimeAppTrialEligible}
              initialPlanKind={paywallPreselectPlan}
            />
          ) : null}
        </SafeAreaProvider>
      </Modal>
    </ProContext.Provider>
  );
}

export function usePro(): ProContextValue {
  const ctx = useContext(ProContext);
  if (!ctx) throw new Error('usePro must be used inside ProProvider');
  return ctx;
}

export function useOffer(): OfferController {
  return usePro().offer;
}