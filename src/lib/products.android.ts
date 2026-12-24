/** Google Play product identifiers. iOS uses products.ts. Keep both files in the same shape. */
export const PRODUCT_IDS = {
  weekly: 'com.samay.stargaze.weekly',
  monthly: 'com.samay.stargaze.monthly',
  yearly: 'com.samay.stargaze.yearly',
  lifetime: 'com.samay.stargaze.lifetime',
} as const;

export const SUBSCRIPTION_SKUS = [
  PRODUCT_IDS.weekly,
  PRODUCT_IDS.monthly,
  PRODUCT_IDS.yearly,
] as const;

export const IN_APP_SKUS = [PRODUCT_IDS.lifetime] as const;

export const ALL_SKUS = [...SUBSCRIPTION_SKUS, ...IN_APP_SKUS] as const;

export type ProductSku = (typeof ALL_SKUS)[number];