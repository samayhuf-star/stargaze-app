/**
 * Live App Store Connect product IDs for Stargaze (bundle com.samay.stargaze).
 * Do not use RevenueCat Test Store or com.krosz.* unless ASC products are recreated there.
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

export type PaywallPlacement = 'first_launch' | 'post_onboarding' | 'onboarding_interstitial' | 'in_app';

export type OpenPaywallContext = {
  placement: PaywallPlacement;
  /** 0-based onboarding slide index when placement is onboarding_interstitial. */
  screenIndex?: number;
};

/** Logical premium access (StoreKit entitlement for any premium SKU). */
export const PRO_ENTITLEMENT = 'pro';