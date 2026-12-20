/**
 * Pure entitlement logic (no native code) so it can be unit tested.
 * Stargaze Pro = an active subscription (weekly / monthly / annual) OR the lifetime in-app purchase, owned by the signed-in
 * store account (Google Play account on Android, Apple ID on iOS).
 */

export type OfferLike = {
  id?: string | null;
  offerTokenAndroid?: string | null;
  basePlanIdAndroid?: string | null;
  paymentMode?: string | null;
  pricingPhasesAndroid?: { pricingPhaseList?: { priceAmountMicros?: string | number | null }[] | null } | null;
};

/** True when the offer starts with a free phase (Play free trial). */
export function isTrialOffer(o: OfferLike): boolean {
  if (o.paymentMode === 'free-trial') return true;
  const first = o.pricingPhasesAndroid?.pricingPhaseList?.[0];
  return !!first && Number(first.priceAmountMicros ?? 1) === 0;
}

/**
 * Google Play subscriptions need an offerToken. Prefer the free-trial offer when the user is eligible (Play only lists
 * offers the user is eligible for), otherwise the plain base plan offer, otherwise whatever is first.
 */
export function pickOfferToken(offers: OfferLike[] | null | undefined): string | null {
  const list = (offers ?? []).filter((o) => !!o.offerTokenAndroid);
  if (!list.length) return null;
  const trial = list.find(isTrialOffer);
  if (trial) return trial.offerTokenAndroid ?? null;
  const base = list.find((o) => !o.id) ?? list[0];
  return base.offerTokenAndroid ?? null;
}

export function offersHaveTrial(offers: OfferLike[] | null | undefined): boolean {
  return (offers ?? []).some(isTrialOffer);
}

export type PurchaseLike = { productId: string; purchaseState?: string | null; isSuspendedAndroid?: boolean | null; ids?: string[] | null };

/** A purchase counts only when it is fully purchased (not pending, not suspended for a failed renewal). */
export function entitledFrom(purchases: PurchaseLike[] | null | undefined, premiumIds: readonly string[]): boolean {
  return (purchases ?? []).some((p) => {
    const ids = p.ids && p.ids.length ? p.ids : [p.productId];
    if (!ids.some((i) => premiumIds.includes(i))) return false;
    if (p.purchaseState && p.purchaseState !== 'purchased') return false;
    if (p.isSuspendedAndroid) return false;
    return true;
  });
}

/** Decide the entitlement from a live query (true/false) or, when the store could not be reached (null), the last known value. */
/** Purchases that must be acknowledged within 3 days or Google Play refunds them. */
export function needsAcknowledge(p: PurchaseLike & { isAcknowledgedAndroid?: boolean | null }, premiumIds: readonly string[]): boolean {
  return entitledFrom([p], premiumIds) && p.isAcknowledgedAndroid === false;
}

/** Store wording: the app text was written for the App Store; on Android say Google Play / Google account. */
export function storeText(s: string, os: string): string {
  if (os !== 'android') return s;
  return s
    .replace(/Settings › Apple ID › Subscriptions/g, 'Google Play › Payments & subscriptions › Subscriptions')
    .replace(/Apple ID subscription settings/g, 'Google Play subscription settings')
    .replace(/Apple ID/g, 'Google account')
    .replace(/the App Store/g, 'Google Play')
    .replace(/App Store/g, 'Google Play');
}

