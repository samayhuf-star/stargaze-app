import type { Product, ProductSubscription } from 'expo-iap';
import { IN_APP_SKUS, PRODUCT_IDS, SUBSCRIPTION_SKUS } from './products';
import type { Eligibility, RawIntro, RawPackage } from './paywall';

const PACKAGE_TYPE: Record<string, string> = {
  [PRODUCT_IDS.weekly]: 'WEEKLY',
  [PRODUCT_IDS.monthly]: 'MONTHLY',
  [PRODUCT_IDS.yearly]: 'ANNUAL',
  [PRODUCT_IDS.lifetime]: 'LIFETIME',
};

/** Free trial exactly as the store describes it. No offer from the store means no trial is shown. */
function introFromSubscription(sub: ProductSubscription): RawIntro | null {
  const offer = sub.subscriptionOffers?.find(
    (o) => o.paymentMode === 'free-trial' && (sub.platform !== 'ios' || o.type === 'introductory'),
  );
  if (offer?.period) {
    // StoreKit can describe one week as 1 x week or 7 x day, so multiply length by count.
    const count = offer.periodCount ?? offer.numberOfPeriodsIOS ?? 1;
    return { price: 0, periodNumberOfUnits: offer.period.value * Math.max(1, count), periodUnit: offer.period.unit };
  }
  return null;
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

/**
 * Trial eligibility before the store answers. iOS starts at 'none' and shows a trial only after StoreKit
 * confirms it for this Apple ID. Google Play lists only offers the account can use, so it starts at 'unknown'.
 */
export function defaultEligibility(ids: readonly string[], os: string): Record<string, Eligibility> {
  const out: Record<string, Eligibility> = {};
  for (const id of ids) out[id] = os === 'ios' || id === PRODUCT_IDS.lifetime ? 'none' : 'unknown';
  return out;
}
