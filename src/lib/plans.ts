/** App Store product IDs. Package type on the current RevenueCat offering is the primary match. */
export const PLAN_ORDER = ['weekly', 'monthly', 'yearly', 'lifetime'] as const;

export type PlanId = (typeof PLAN_ORDER)[number];

export const STANDARD_TRIAL = '7-day free trial';

type PlanSpec = {
  id: PlanId;
  title: string;
  /** Shown when RevenueCat has not returned a localized price. */
  fallbackPrice: string;
  /** Billing period word used in disclosures. Empty for the lifetime purchase. */
  period: string;
  periodLabel: string;
  productId: string;
  subscription: boolean;
  badge?: string;
};

export const PLANS: Record<PlanId, PlanSpec> = {
  weekly: {
    id: 'weekly',
    title: 'Weekly',
    fallbackPrice: '$2.99',
    period: 'week',
    periodLabel: 'per week',
    productId: 'com.samay.stargaze.pro.weekly',
    subscription: true,
  },
  monthly: {
    id: 'monthly',
    title: 'Monthly',
    fallbackPrice: '$5.99',
    period: 'month',
    periodLabel: 'per month',
    productId: 'com.samay.stargaze.pro.monthly',
    subscription: true,
  },
  yearly: {
    id: 'yearly',
    title: 'Yearly',
    fallbackPrice: '$29.99',
    period: 'year',
    periodLabel: 'per year',
    productId: 'com.samay.stargaze.pro.yearly',
    subscription: true,
    badge: 'Best value',
  },
  lifetime: {
    id: 'lifetime',
    title: 'Lifetime',
    fallbackPrice: '$39.99',
    period: '',
    periodLabel: 'one-time',
    productId: 'com.samay.stargaze.pro.lifetime',
    subscription: false,
  },
};

const PACKAGE_TYPE_TO_PLAN: Record<string, PlanId> = {
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  ANNUAL: 'yearly',
  LIFETIME: 'lifetime',
};

export type IntroPriceInfo = {
  price: number;
  periodUnit: string;
  periodNumberOfUnits: number;
  priceString?: string;
};

/** The fields the paywall needs from a RevenueCat package. */
export type StorePackage = {
  identifier: string;
  packageType: string;
  product: {
    identifier: string;
    priceString: string;
    introPrice: IntroPriceInfo | null;
  };
};

export type OfferingShape<T extends StorePackage> = {
  weekly?: T | null;
  monthly?: T | null;
  annual?: T | null;
  lifetime?: T | null;
  availablePackages: readonly T[];
};

export function planForPackage(pkg: StorePackage): PlanId | null {
  const byType = PACKAGE_TYPE_TO_PLAN[pkg.packageType];
  if (byType) return byType;
  const productId = pkg.product.identifier.split(':')[0];
  const byProduct = PLAN_ORDER.find((id) => PLANS[id].productId === productId);
  if (byProduct) return byProduct;
  const haystack = `${pkg.identifier} ${productId}`.toLowerCase();
  if (haystack.includes('life')) return 'lifetime';
  if (haystack.includes('year') || haystack.includes('annual')) return 'yearly';
  if (haystack.includes('week')) return 'weekly';
  if (haystack.includes('month')) return 'monthly';
  return null;
}

export function mapOfferingPackages<T extends StorePackage>(offering: OfferingShape<T> | null | undefined): Partial<Record<PlanId, T>> {
  const mapped: Partial<Record<PlanId, T>> = {};
  if (!offering) return mapped;
  if (offering.weekly) mapped.weekly = offering.weekly;
  if (offering.monthly) mapped.monthly = offering.monthly;
  if (offering.annual) mapped.yearly = offering.annual;
  if (offering.lifetime) mapped.lifetime = offering.lifetime;
  for (const pkg of offering.availablePackages) {
    const plan = planForPackage(pkg);
    if (plan && !mapped[plan]) mapped[plan] = pkg;
  }
  return mapped;
}

/** Prefer the current offering, then fill any missing plan from the other offerings. */
export function mapOfferings<T extends StorePackage>(offerings: {
  current: OfferingShape<T> | null;
  all: { [key: string]: OfferingShape<T> };
}): Partial<Record<PlanId, T>> {
  const mapped = mapOfferingPackages(offerings.current);
  if (PLAN_ORDER.every((id) => mapped[id])) return mapped;
  for (const offering of Object.values(offerings.all)) {
    const extra = mapOfferingPackages(offering);
    for (const id of PLAN_ORDER) {
      if (!mapped[id] && extra[id]) mapped[id] = extra[id];
    }
  }
  return mapped;
}

export function planPrice(plan: PlanId, pkg: StorePackage | undefined): string {
  const live = pkg?.product.priceString?.trim();
  return live ? live : PLANS[plan].fallbackPrice;
}

/**
 * Trial line for a subscription. Store intro data wins when it names a free trial.
 * Missing metadata uses the 7-day trial these three plans are sold with.
 */
export function trialDetail(intro: IntroPriceInfo | null | undefined): string {
  if (!intro) return STANDARD_TRIAL;
  if (intro.price > 0) return intro.priceString ? `Introductory price ${intro.priceString}` : 'Introductory price';
  const unit = intro.periodUnit.toUpperCase();
  const count = intro.periodNumberOfUnits;
  if ((unit === 'DAY' && count === 7) || (unit === 'WEEK' && count === 1)) return STANDARD_TRIAL;
  const singular: Record<string, string> = { DAY: 'day', WEEK: 'week', MONTH: 'month', YEAR: 'year' };
  const name = singular[unit];
  if (!name) return STANDARD_TRIAL;
  return `${count}-${name} free trial`;
}

export function purchaseCta(plan: PlanId, trial: string, eligible: boolean): string {
  if (!PLANS[plan].subscription) return 'Buy Lifetime';
  if (!eligible) return 'Subscribe';
  if (trial === STANDARD_TRIAL) return 'Start 7-day free trial';
  if (trial.endsWith('free trial')) return `Start ${trial}`;
  return 'Continue';
}

export function ineligibleCopy(plan: PlanId, price: string, ineligible: boolean): string | null {
  if (!ineligible || !PLANS[plan].subscription) return null;
  return `The free trial has already been used on this Apple ID. Subscribing charges ${price} per ${PLANS[plan].period} today, then renews automatically.`;
}

const withArticle = (phrase: string) => (/^[aeiou]/i.test(phrase) ? `an ${phrase}` : `a ${phrase}`);

export function paywallLegal(prices: Record<PlanId, string>, trials: Record<'weekly' | 'monthly' | 'yearly', string>): string {
  const trialLine =
    trials.weekly === trials.monthly && trials.monthly === trials.yearly
      ? `Weekly, Monthly, and Yearly each include ${withArticle(trials.weekly)}.`
      : `Weekly includes ${withArticle(trials.weekly)}. Monthly includes ${withArticle(trials.monthly)}. Yearly includes ${withArticle(trials.yearly)}.`;
  return [
    trialLine,
    `After that, Weekly renews at ${prices.weekly} per week, Monthly at ${prices.monthly} per month, and Yearly at ${prices.yearly} per year.`,
    'These subscriptions renew automatically unless you cancel at least 24 hours before the trial or the current period ends.',
    'Payment is charged to your Apple ID.',
    'Your account is charged for renewal within 24 hours before the end of the current period.',
    'You can manage or cancel anytime in your App Store account settings.',
    'Any unused portion of a free trial is forfeited when you purchase a subscription.',
    `Lifetime is a one-time purchase of ${prices.lifetime} and does not auto-renew.`,
  ].join(' ');
}
