/** App Store product identifiers (from RevenueCat / App Store Connect configuration). */
export const STORE_PRODUCT_IDS = {
  monthly: 'com.samay.stargaze.monthly',
  yearly: 'com.samay.stargaze.yearly',
  weekly: 'com.samay.stargaze.weekly',
  lifetime: 'com.samay.stargaze.lifetime',
} as const;

export const SUBSCRIPTION_SKUS = [
  STORE_PRODUCT_IDS.yearly,
  STORE_PRODUCT_IDS.monthly,
  STORE_PRODUCT_IDS.weekly,
] as const;

export const IN_APP_SKUS = [STORE_PRODUCT_IDS.lifetime] as const;

export const ALL_PREMIUM_SKUS = [...SUBSCRIPTION_SKUS, ...IN_APP_SKUS] as const;

export type PaywallPlacement = 'first_launch' | 'post_onboarding' | 'in_app';

/** Logical premium access (previously RevenueCat entitlement `pro`). */
export const PRO_ENTITLEMENT = 'pro';