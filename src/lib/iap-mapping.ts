import type { Product, ProductSubscription } from 'expo-iap';
import { IN_APP_SKUS, PRODUCT_IDS, SUBSCRIPTION_SKUS } from './products';
import type { Eligibility, RawIntro, RawPackage } from './paywall';

const PACKAGE_TYPE: Record<string, string> = {
  [PRODUCT_IDS.weekly]: 'WEEKLY',
  [PRODUCT_IDS.monthly]: 'MONTHLY',
  [PRODUCT_IDS.yearly]: 'ANNUAL',
  [PRODUCT_IDS.lifetime]: 'LIFETIME',
};

function introFromSubscription(sub: ProductSubscription): RawIntro | null {
  if (sub.platform === 'ios') {
    const mode = sub.introductoryPricePaymentModeIOS;
    const modeText = String(mode ?? '').toLowerCase();
    if (!modeText.includes('free') && !modeText.includes('trial')) return null;
    const units = Number(sub.introductoryPriceNumberOfPeriodsIOS ?? 0);
    const period = sub.introductoryPriceSubscriptionPeriodIOS ?? 'DAY';
    if (units <= 0) return { price: 0 };
    return { price: 0, periodNumberOfUnits: units, periodUnit: period };
  }
  const offer = sub.subscriptionOffers?.[0] as { pricingPhases?: { priceAmountMicros?: number; billingPeriod?: { count?: number; unit?: string } }[] } | undefined;
  const freePhase = offer?.pricingPhases?.find((p) => (p.priceAmountMicros ?? 1) === 0);
  if (!freePhase) return { price: 0, periodNumberOfUnits: 7, periodUnit: 'DAY' };
  return {
    price: 0,
    periodNumberOfUnits: freePhase.billingPeriod?.count ?? 7,
    periodUnit: freePhase.billingPeriod?.unit ?? 'DAY',
  };
}

function productToRaw(p: Product | ProductSubscription): RawPackage {
  const id = p.id;
  const isSub = (SUBSCRIPTION_SKUS as readonly string[]).includes(id);
  const sub = isSub ? (p as ProductSubscription) : null;
  const intro = sub ? introFromSubscription(sub) : null;
  return {
    identifier: PACKAGE_TYPE[id] ?? id,
    packageType: PACKAGE_TYPE[id] ?? 'CUSTOM',
    product: {
      identifier: id,
      priceString: p.displayPrice,
      price: typeof p.price === 'number' ? p.price : null,
      title: p.title,
      introPrice: intro,
    },
  };
}

/** Store catalog rows in paywall-compatible shape, standard plans first. */
export function catalogToRawPackages(subs: ProductSubscription[], inApp: Product[]): RawPackage[] {
  const byId = new Map<string, RawPackage>();
  for (const sub of subs) byId.set(sub.id, productToRaw(sub));
  for (const item of inApp) byId.set(item.id, productToRaw(item));
  const ordered: RawPackage[] = [];
  for (const sku of [...SUBSCRIPTION_SKUS, ...IN_APP_SKUS]) {
    const row = byId.get(sku);
    if (row) ordered.push(row);
  }
  return ordered;
}

/** Trial eligibility when we cannot ask StoreKit directly (heuristic: unknown until purchase sheet). */
export function defaultEligibility(ids: readonly string[]): Record<string, Eligibility> {
  const out: Record<string, Eligibility> = {};
  for (const id of ids) {
    if (id === PRODUCT_IDS.lifetime) out[id] = 'none';
    else out[id] = 'unknown';
  }
  return out;
}