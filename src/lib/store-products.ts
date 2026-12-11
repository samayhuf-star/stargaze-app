/**
 * Live App Store Connect product IDs for Stargaze (bundle com.samay.stargaze).
 */
export const STORE_PRODUCT_IDS = {
  weekly: 'com.samay.stargaze.weekly',
  monthly: 'com.samay.stargaze.monthly',
  yearly: 'com.samay.stargaze.yearly',
  lifetime: 'com.samay.stargaze.lifetime',
} as const;

export const SUBSCRIPTION_SKUS = [
  STORE_PRODUCT_IDS.weekly,
  STORE_PRODUCT_IDS.monthly,
  STORE_PRODUCT_IDS.yearly,
] as const;

export const IN_APP_SKUS = [STORE_PRODUCT_IDS.lifetime] as const;

export const ALL_PREMIUM_SKUS = [...SUBSCRIPTION_SKUS, ...IN_APP_SKUS] as const;

export type PaywallPlacement = 'post_onboarding' | 'daily' | 'usage' | 'settings';

export type PlanKindPref = 'weekly' | 'monthly' | 'yearly' | 'lifetime';

export type OpenPaywallContext = {
  placement: PaywallPlacement;
  /** Preselect a plan row when opening (e.g. lifetime after app trial ends). */
  preselectPlan?: PlanKindPref;
};

export const PRO_ENTITLEMENT = 'pro';