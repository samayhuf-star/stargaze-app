import Purchases, {
  INTRO_ELIGIBILITY_STATUS,
  LOG_LEVEL,
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesPackage,
} from 'react-native-purchases';
import RevenueCatUI from 'react-native-purchases-ui';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, Modal, Platform } from 'react-native';
import { SafeAreaProvider, initialWindowMetrics } from 'react-native-safe-area-context';
import { PaywallScreen } from '../components/Paywall';
import type { Eligibility, OfferStatus, PaywallVariant, RawPackage } from './paywall';

/** Entitlement identifier configured in the RevenueCat dashboard. */
export const PRO_ENTITLEMENT = 'pro';

const IOS_KEY = process.env.EXPO_PUBLIC_RC_IOS_KEY ?? '';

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
  /** Pro bought as the one-time Lifetime plan. */
  isLifetime: boolean;
  ready: boolean;
  /** True when no RevenueCat key is set: purchases are disabled and a dev toggle is shown. */
  unconfigured: boolean;
  openPaywall: (source?: string, variant?: PaywallVariant) => Promise<boolean>;
  restore: () => Promise<void>;
  manageSubscription: () => Promise<void>;
  /** Development only: flips Pro on and off so gated UI can be tested before RevenueCat is set up. */
  devTogglePro: () => void;
  offer: OfferController;
};

const ProContext = createContext<ProContextValue | null>(null);

const hasPro = (info: CustomerInfo) => info.entitlements.active[PRO_ENTITLEMENT] !== undefined;

/** Lifetime owners have a non-expiring entitlement or a lifetime product id. */
export function isLifetimeInfo(info: CustomerInfo): boolean {
  const e = info.entitlements.active[PRO_ENTITLEMENT];
  if (!e) return false;
  return e.expirationDate == null || /life/i.test(e.productIdentifier ?? '');
}

function isCancelled(error: unknown): boolean {
  const err = error as { userCancelled?: boolean | null; code?: string };
  return !!err?.userCancelled || err?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;
}

function eligibilityFrom(status: INTRO_ELIGIBILITY_STATUS): Eligibility {
  if (status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE) return 'eligible';
  if (status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_INELIGIBLE) return 'ineligible';
  if (status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_NO_INTRO_OFFER_EXISTS) return 'none';
  return 'unknown';
}

/** Keeps the store product id that RevenueCat already attached to the package. */
function toRaw(pkg: PurchasesPackage): RawPackage {
  return {
    identifier: pkg.identifier,
    packageType: pkg.packageType,
    product: {
      identifier: pkg.product.identifier,
      priceString: pkg.product.priceString,
      price: pkg.product.price,
      title: pkg.product.title,
      introPrice: pkg.product.introPrice
        ? {
            price: pkg.product.introPrice.price,
            periodNumberOfUnits: pkg.product.introPrice.periodNumberOfUnits,
            periodUnit: pkg.product.introPrice.periodUnit,
          }
        : null,
    },
  };
}

export function ProProvider({ children }: { children: ReactNode }) {
  const unconfigured = Platform.OS !== 'ios' || IOS_KEY.length === 0;
  const [isPro, setIsPro] = useState(false);
  const [isLifetime, setIsLifetime] = useState(false);
  const [variant, setVariant] = useState<PaywallVariant>('main');
  const [ready, setReady] = useState(unconfigured);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [offerStatus, setOfferStatus] = useState<OfferStatus>('loading');
  const [eligibility, setEligibility] = useState<Record<string, Eligibility>>({});
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const paywallDone = useRef<((bought: boolean) => void) | null>(null);

  /** Closes the paywall and settles the pending openPaywall() call. Safe to call twice. */
  const closePaywall = useCallback((bought: boolean) => {
    setPaywallOpen(false);
    setBusy(false);
    paywallDone.current?.(bought);
    paywallDone.current = null;
  }, []);

  useEffect(() => {
    if (unconfigured) return;
    let active = true;
    (async () => {
      try {
        if (__DEV__) await Purchases.setLogLevel(LOG_LEVEL.DEBUG);
        Purchases.configure({ apiKey: IOS_KEY });
        Purchases.addCustomerInfoUpdateListener((info) => {
          if (!active) return;
          const pro = hasPro(info);
          setIsPro(pro);
          setIsLifetime(isLifetimeInfo(info));
          // A purchase can land here before the paywall reports it, so never
          // leave the paywall on screen once Pro is active.
          if (pro) closePaywall(true);
        });
        Purchases.setAttributes({ app: 'stargaze', platform: Platform.OS });
        const info = await Purchases.getCustomerInfo();
        if (active) {
          setIsPro(hasPro(info));
          setIsLifetime(isLifetimeInfo(info));
        }
      } catch (e) {
        console.warn('RevenueCat setup failed', e);
      } finally {
        if (active) {
          setReady(true);
          // Configure finishing can race an already-open paywall. Start a fresh
          // offerings fetch once the SDK is ready.
          setOfferStatus('loading');
          setAttempt((n) => n + 1);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [unconfigured, closePaywall]);

  useEffect(() => {
    if (unconfigured || !ready) return;
    let active = true;
    (async () => {
      try {
        const offerings = await Purchases.getOfferings();
        const available = offerings.current?.availablePackages ?? [];
        if (!active) return;
        setPackages(available);
        if (available.length === 0) {
          setOfferStatus('unavailable');
          return;
        }
        const ids = available.map((pkg) => pkg.product.identifier);
        try {
          const result = await Purchases.checkTrialOrIntroductoryPriceEligibility(ids);
          if (!active) return;
          const next: Record<string, Eligibility> = {};
          for (const id of ids) {
            const row = result[id];
            if (row) next[id] = eligibilityFrom(row.status);
          }
          setEligibility(next);
        } catch (e) {
          console.warn('Trial eligibility check failed', e);
        }
        if (active) setOfferStatus('ready');
      } catch (e) {
        console.warn('Offerings failed', e);
        if (active) {
          setPackages([]);
          setOfferStatus('unavailable');
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [unconfigured, ready, attempt]);

  const openPaywall = useCallback(async (source = 'unknown', which: PaywallVariant = 'main') => {
    if (unconfigured) {
      Alert.alert('Purchases not set up', 'Add EXPO_PUBLIC_RC_IOS_KEY (see .env.example) and build a development client to test the paywall.');
      return false;
    }
    // Lets RevenueCat segment conversions by where the paywall was opened from.
    Purchases.setAttributes({ paywall_source: source });
    // Our modal closes as soon as a purchase or restore reports Pro, instead of
    // waiting on the native RevenueCat sheet.
    paywallDone.current?.(false);
    setOfferStatus('loading');
    setVariant(which);
    return new Promise<boolean>((resolve) => {
      paywallDone.current = resolve;
      setPaywallOpen(true);
    });
  }, [unconfigured]);

  const purchasePlan = useCallback(async (productIdentifier: string) => {
    const pkg = packages.find((item) => item.product.identifier === productIdentifier);
    if (!pkg) {
      Alert.alert('App Store unavailable', "Prices couldn't be loaded. Check your connection and try again.");
      return;
    }
    setBusy(true);
    try {
      const { customerInfo } = await Purchases.purchasePackage(pkg);
      setIsPro(hasPro(customerInfo));
      setIsLifetime(isLifetimeInfo(customerInfo));
      closePaywall(true);
    } catch (e) {
      if (!isCancelled(e)) Alert.alert('Purchase not completed', 'Nothing was charged. Please try again.');
    } finally {
      setBusy(false);
    }
  }, [packages, closePaywall]);

  const restore = useCallback(async () => {
    if (unconfigured) return;
    try {
      setIsPro(hasPro(await Purchases.restorePurchases()));
    } catch (e) {
      console.warn('Restore failed', e);
    }
  }, [unconfigured]);

  const restoreFromPaywall = useCallback(async () => {
    if (unconfigured || busy) return;
    setBusy(true);
    try {
      const info = await Purchases.restorePurchases();
      const pro = hasPro(info);
      setIsPro(pro);
      if (pro) closePaywall(true);
      else Alert.alert('Nothing to restore', 'No Stargaze Pro purchase was found for this Apple ID.');
    } catch (e) {
      console.warn('Restore failed', e);
      Alert.alert('Restore failed', 'Please try again.');
    } finally {
      setBusy(false);
    }
  }, [unconfigured, busy, closePaywall]);

  const manageSubscription = useCallback(async () => {
    if (unconfigured) return;
    try {
      await RevenueCatUI.presentCustomerCenter();
    } catch (e) {
      console.warn('Customer Center failed', e);
    }
  }, [unconfigured]);

  const rawPackages = useMemo(() => packages.map(toRaw), [packages]);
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
        setOfferStatus('loading');
        setAttempt((n) => n + 1);
      },
    }),
    [rawPackages, offerStatus, eligibility, busy, purchasePlan, restoreFromPaywall],
  );

  const value = useMemo<ProContextValue>(
    () => ({ isPro, isLifetime, ready, unconfigured, openPaywall, restore, manageSubscription, devTogglePro: () => setIsPro((p) => !p), offer }),
    [isPro, isLifetime, ready, unconfigured, openPaywall, restore, manageSubscription, offer],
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
              variant={variant}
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
