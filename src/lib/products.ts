/**
 * App Store product identifiers. Google Play overrides live in products.android.ts.
 * Lifetime was created in App Store Connect as `stargaze_pro_lifetime`, not with the
 * com.samay prefix. A wrong id here makes StoreKit fail the purchase (App Review 2.1b).
 */
export const PRODUCT_IDS = {
  weekly: 'com.samay.stargaze.weekly',
  monthly: 'com.samay.stargaze.monthly',
  yearly: 'com.samay.stargaze.yearly',
  lifetime: 'stargaze_pro_lifetime',
} as const;

export const SUBSCRIPTION_SKUS = [
  PRODUCT_IDS.weekly,
  PRODUCT_IDS.monthly,
  PRODUCT_IDS.yearly,
] as const;

export const IN_APP_SKUS = [PRODUCT_IDS.lifetime] as const;

export const ALL_SKUS = [...SUBSCRIPTION_SKUS, ...IN_APP_SKUS] as const;

export type ProductSku = (typeof ALL_SKUS)[number];