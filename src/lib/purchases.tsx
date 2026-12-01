import Purchases, { LOG_LEVEL, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import RevenueCatUI from 'react-native-purchases-ui';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, Modal, Platform, View } from 'react-native';
import { Paywall, type PaywallPlanView } from '../components/Paywall';
import { PLAN_ORDER, PLANS, ineligibleCopy, mapOfferings, paywallLegal, planPrice, purchaseCta, trialDetail, type PlanId } from './plans';

/** Entitlement identifier configured in the RevenueCat dashboard. */
export const PRO_ENTITLEMENT = 'pro';

const IOS_KEY = process.env.EXPO_PUBLIC_RC_IOS_KEY ?? '';

type RestoreResult = 'restored' | 'none' | 'failed' | 'unconfigured';

type ProContextValue = {
  isPro: boolean;
  ready: boolean;
  /** True when no RevenueCat key is set: purchases are disabled and a dev toggle is shown. */
  unconfigured: boolean;
  openPaywall: (source?: string) => Promise<boolean>;
  restore: () => Promise<RestoreResult>;
  manageSubscription: () => Promise<void>;
  /** Development only: flips Pro on and off so gated UI can be tested before RevenueCat is set up. */
  devTogglePro: () => void;
};

const ProContext = createContext<ProContextValue | null>(null);

const hasPro = (info: CustomerInfo) => info.entitlements.active[PRO_ENTITLEMENT] !== undefined;

const isCancelled = (error: unknown) => {
  if (typeof error !== 'object' || error === null) return false;
  const code = 'code' in error ? String(error.code) : '';
  if (code === Purchases.PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return true;
  return 'userCancelled' in error && error.userCancelled === true;
};

export function ProProvider({ children }: { children: ReactNode }) {
  const unconfigured = Platform.OS !== 'ios' || IOS_KEY.length === 0;
  const [isPro, setIsPro] = useState(false);
  const [ready, setReady] = useState(unconfigured);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [packagesByPlan, setPackagesByPlan] = useState<Partial<Record<PlanId, PurchasesPackage>>>({});
  const [ineligible, setIneligible] = useState<Partial<Record<PlanId, boolean>>>({});
  const [selected, setSelected] = useState<PlanId>('yearly');
  const [busy, setBusy] = useState(false);
  const paywallDone = useRef<((bought: boolean) => void) | null>(null);
  const paywallOpenRef = useRef(false);

  /** Closes the paywall and settles the pending openPaywall() call. Safe to call twice. */
  const closePaywall = useCallback((bought: boolean) => {
    paywallOpenRef.current = false;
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
          // A purchase can land here before the paywall reports it, so never
          // leave the paywall on screen once Pro is active.
          if (pro) closePaywall(true);
        });
        void Purchases.setAttributes({ app: 'stargaze', platform: Platform.OS });
        const info = await Purchases.getCustomerInfo();
        if (active) setIsPro(hasPro(info));
      } catch (e) {
        console.warn('RevenueCat setup failed', e);
      } finally {
        if (active) setReady(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [unconfigured, closePaywall]);

  useEffect(() => {
    if (!paywallOpen || unconfigured || !ready) return;
    let active = true;
    (async () => {
      try {
        const offerings = await Purchases.getOfferings();
        if (!active) return;
        const mapped = mapOfferings(offerings);
        setPackagesByPlan(mapped);
        void Purchases.trackCustomPaywallImpression({ paywallId: 'stargaze-pro', offering: offerings.current }).catch((error) => {
          console.warn('Paywall impression failed', error);
        });
        const ids = PLAN_ORDER.map((id) => mapped[id]?.product.identifier).filter((id): id is string => !!id);
        if (ids.length === 0) return;
        try {
          const eligibility = await Purchases.checkTrialOrIntroductoryPriceEligibility(ids);
          if (!active) return;
          const next: Partial<Record<PlanId, boolean>> = {};
          for (const id of PLAN_ORDER) {
            const productId = mapped[id]?.product.identifier;
            if (!productId) continue;
            const status = eligibility[productId]?.status ?? eligibility[productId.split(':')[0]]?.status;
            next[id] = status === Purchases.INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_INELIGIBLE;
          }
          setIneligible(next);
        } catch (error) {
          console.warn('Trial eligibility check failed', error);
        }
      } catch (error) {
        console.warn('Offerings failed', error);
      }
    })();
    return () => {
      active = false;
    };
  }, [paywallOpen, unconfigured, ready]);

  const openPaywall = useCallback(async (source = 'unknown') => {
    if (!unconfigured) {
      void Purchases.setAttributes({ paywall_source: source }).catch((error) => {
        console.warn('Paywall source attribute failed', error);
      });
    }
    paywallDone.current?.(false);
    paywallOpenRef.current = true;
    setIneligible({});
    return new Promise<boolean>((resolve) => {
      paywallDone.current = resolve;
      setPaywallOpen(true);
    });
  }, [unconfigured]);

  const restore = useCallback(async (): Promise<RestoreResult> => {
    if (unconfigured) return 'unconfigured';
    try {
      const pro = hasPro(await Purchases.restorePurchases());
      setIsPro(pro);
      return pro ? 'restored' : 'none';
    } catch (e) {
      console.warn('Restore failed', e);
      return 'failed';
    }
  }, [unconfigured]);

  const manageSubscription = useCallback(async () => {
    if (unconfigured) return;
    try {
      await RevenueCatUI.presentCustomerCenter();
    } catch (e) {
      console.warn('Customer Center failed', e);
    }
  }, [unconfigured]);

  const purchaseSelected = useCallback(async () => {
    if (busy) return;
    if (unconfigured) {
      Alert.alert('Purchases not set up', 'Add EXPO_PUBLIC_RC_IOS_KEY (see .env.example) and build a development client to test purchases.');
      return;
    }
    const pkg = packagesByPlan[selected];
    if (!pkg) {
      Alert.alert('Plan unavailable', `${PLANS[selected].title} is not in the current RevenueCat offering yet.`);
      return;
    }
    setBusy(true);
    try {
      const { customerInfo } = await Purchases.purchasePackage(pkg);
      const pro = hasPro(customerInfo);
      setIsPro(pro);
      if (pro) closePaywall(true);
      else Alert.alert('Purchase received', 'The App Store completed the purchase, but Stargaze Pro is not active on this account yet. Try Restore Purchases.');
    } catch (error) {
      const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
      if (code === Purchases.PURCHASES_ERROR_CODE.PRODUCT_ALREADY_PURCHASED_ERROR) {
        const result = await restore();
        if (result === 'restored') closePaywall(true);
        else Alert.alert('Already purchased', 'This Apple ID already owns the plan, but Pro is not active yet. Try Restore Purchases again.');
        return;
      }
      if (!isCancelled(error)) {
        console.warn('Purchase failed', error);
        Alert.alert('Purchase failed', 'The App Store could not complete the purchase. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  }, [busy, unconfigured, packagesByPlan, selected, closePaywall, restore]);

  const restoreFromPaywall = useCallback(async () => {
    if (busy) return;
    if (unconfigured) {
      Alert.alert('Purchases not set up', 'Add EXPO_PUBLIC_RC_IOS_KEY (see .env.example) and build a development client to test purchases.');
      return;
    }
    setBusy(true);
    try {
      const result = await restore();
      if (result === 'restored') closePaywall(true);
      else if (result === 'failed') Alert.alert('Restore failed', 'The App Store could not restore purchases. Please try again.');
      else Alert.alert('Nothing to restore', 'No active Stargaze Pro purchase was found for this Apple ID.');
    } finally {
      setBusy(false);
    }
  }, [busy, unconfigured, restore, closePaywall]);

  const plans = useMemo<PaywallPlanView[]>(
    () =>
      PLAN_ORDER.map((id) => {
        const spec = PLANS[id];
        const pkg = packagesByPlan[id];
        return {
          id,
          title: spec.title,
          price: planPrice(id, pkg),
          periodLabel: spec.periodLabel,
          detail: spec.subscription ? trialDetail(pkg?.product.introPrice) : 'One-time purchase',
          badge: spec.badge,
        };
      }),
    [packagesByPlan],
  );

  const prices = useMemo(() => {
    const out = {} as Record<PlanId, string>;
    for (const plan of plans) out[plan.id] = plan.price;
    return out;
  }, [plans]);

  const trials = useMemo(
    () => ({
      weekly: plans.find((plan) => plan.id === 'weekly')?.detail ?? '7-day free trial',
      monthly: plans.find((plan) => plan.id === 'monthly')?.detail ?? '7-day free trial',
      yearly: plans.find((plan) => plan.id === 'yearly')?.detail ?? '7-day free trial',
    }),
    [plans],
  );

  const value = useMemo<ProContextValue>(
    () => ({ isPro, ready, unconfigured, openPaywall, restore, manageSubscription, devTogglePro: () => setIsPro((p) => !p) }),
    [isPro, ready, unconfigured, openPaywall, restore, manageSubscription],
  );

  return (
    <ProContext.Provider value={value}>
      {children}
      <Modal
        visible={paywallOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => closePaywall(false)}
        onDismiss={() => {
          // Swipe-to-dismiss does not go through the Close button. Ignore the callback
          // when we already closed the sheet, so a late animation cannot resolve a newer open.
          if (paywallOpenRef.current) closePaywall(false);
        }}
      >
        <View style={{ flex: 1, backgroundColor: '#070b1e' }}>
          {paywallOpen && (
            <Paywall
              plans={plans}
              selected={selected}
              busy={busy}
              cta={purchaseCta(selected, plans.find((plan) => plan.id === selected)?.detail ?? '7-day free trial', !ineligible[selected])}
              ineligibleNote={ineligibleCopy(selected, prices[selected], !!ineligible[selected])}
              legal={paywallLegal(prices, trials)}
              onSelect={setSelected}
              onPurchase={purchaseSelected}
              onRestore={restoreFromPaywall}
              onClose={() => closePaywall(false)}
            />
          )}
        </View>
      </Modal>
    </ProContext.Provider>
  );
}

export function usePro(): ProContextValue {
  const ctx = useContext(ProContext);
  if (!ctx) throw new Error('usePro must be used inside ProProvider');
  return ctx;
}
