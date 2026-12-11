/**
 * Paywall copy and plan mapping.
 * Prices come from StoreKit (expo-iap). The amounts
 * below are US list prices used only when a configured package has no
 * price string yet, or while the App Store request is still in flight.
 * No product identifier is invented here: a plan can be purchased only when
 * it was returned on that offering.
 */

export const TRIAL_DAYS = 7;

export type PlanKind = 'weekly' | 'monthly' | 'yearly' | 'lifetime' | 'custom';
export type StandardKind = Exclude<PlanKind, 'custom'>;
export type OfferStatus = 'loading' | 'ready' | 'unavailable';
export type Eligibility = 'unknown' | 'eligible' | 'ineligible' | 'none';

export type RawIntro = {
  price: number;
  periodNumberOfUnits?: number;
  periodUnit?: string | null;
};

/** Minimal package shape so plan mapping can be tested without the native SDK. */
export type RawPackage = {
  identifier: string;
  packageType: string;
  product: {
    identifier: string;
    priceString?: string | null;
    price?: number | null;
    title?: string | null;
    introPrice?: RawIntro | null;
  };
};

export type DisplayPlan = {
  key: string;
  kind: PlanKind;
  title: string;
  price: string;
  amount: number | null;
  priceIsLive: boolean;
  periodDays: number | null;
  trialDays: number | null;
  detail: string;
  badge: string | null;
  purchasable: boolean;
  packageIdentifier: string | null;
  productIdentifier: string | null;
};

export const FALLBACK_PRICE: Record<StandardKind, string> = {
  weekly: '$2.99',
  monthly: '$5.99',
  yearly: '$29.99',
  lifetime: '$39.99',
};

const FALLBACK_AMOUNT: Record<StandardKind, number> = {
  weekly: 2.99,
  monthly: 5.99,
  yearly: 29.99,
  lifetime: 39.99,
};

const PERIOD_DAYS: Record<StandardKind, number | null> = {
  weekly: 7,
  monthly: 30,
  yearly: 365,
  lifetime: null,
};

const STANDARD_TITLE: Record<StandardKind, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
  lifetime: 'Lifetime',
};

const STANDARD_ORDER: StandardKind[] = ['yearly', 'monthly', 'weekly', 'lifetime'];

export const COPY = {
  eyebrow: 'Stargaze Pro',
  headline: 'See the full sky tonight',
  subhead: 'Unlock the guide and the full sky.',
  continueFree: 'Continue with free',
  restore: 'Restore Purchases',
  terms: 'Terms',
  privacy: 'Privacy',
  loadingPrices: 'Confirming prices with the App Store…',
  unavailable: "The App Store didn't return prices. Check your connection and try again.",
  bestValue: 'Best value',
} as const;

export const BENEFITS = [
  {
    kicker: 'What',
    title: "Identify what's overhead",
    body: 'Fainter stars, Messier objects, and the ISS, named where you point.',
  },
  {
    kicker: 'Where',
    title: 'Know where to look tonight',
    body: 'Rise and set times, ISS flyovers, and the Tonight planner for your location.',
  },
  {
    kicker: 'Read more',
    title: 'Deeper sky guides and details',
    body: 'How high it sits, how bright it is, and what each object is.',
  },
] as const;

const PACKAGE_KIND: Record<string, StandardKind> = {
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  ANNUAL: 'yearly',
  LIFETIME: 'lifetime',
};

const EXTRA_PACKAGE: Record<string, { title: string; periodDays: number }> = {
  SIX_MONTH: { title: '6 months', periodDays: 182 },
  THREE_MONTH: { title: '3 months', periodDays: 91 },
  TWO_MONTH: { title: '2 months', periodDays: 61 },
};

/** Free-trial length from a StoreKit intro offer. Paid intros are not a free trial. */
export function freeTrialDays(intro: RawIntro | null | undefined): number | null {
  if (!intro || intro.price > 0) return null;
  const units = intro.periodNumberOfUnits ?? 0;
  if (units <= 0) return TRIAL_DAYS;
  const unit = (intro.periodUnit ?? 'DAY').toUpperCase();
  if (unit.startsWith('DAY')) return units;
  if (unit.startsWith('WEEK')) return units * 7;
  if (unit.startsWith('MONTH')) return units * 30;
  if (unit.startsWith('YEAR')) return units * 365;
  return units;
}

function kindFromText(text: string): StandardKind | null {
  const id = text.toLowerCase();
  if (id.includes('lifetime') || id.includes('life_time') || /(?:^|[^a-z])life(?:[^a-z]|$)/.test(id)) return 'lifetime';
  if (id.includes('annual') || id.includes('yearly') || id.includes('year')) return 'yearly';
  if (id.includes('week')) return 'weekly';
  if (id.includes('month') && !id.includes('six') && !id.includes('three') && !id.includes('two')) return 'monthly';
  return null;
}

function cleanTitle(title: string | null | undefined): string {
  const trimmed = (title ?? '').replace(/\s+/g, ' ').trim();
  return trimmed.length > 0 ? trimmed : 'Pro';
}

function cyclePhrase(kind: PlanKind, title: string): string {
  if (kind === 'weekly') return 'every week';
  if (kind === 'monthly') return 'every month';
  if (kind === 'yearly') return 'every year';
  return title;
}

export type BuildPlanOptions = {
  /** App-side 7-day lifetime trial (StoreKit has no intro on non-consumables). */
  lifetimeAppTrialEligible?: boolean;
};

function detailFor(kind: PlanKind, title: string, trialDays: number | null, priceLabel?: string): string {
  if (kind === 'lifetime' && trialDays) {
    const price = priceLabel ?? FALLBACK_PRICE.lifetime;
    return `${trialDays} days free, then ${price} one-time`;
  }
  if (kind === 'lifetime') return 'One-time purchase. No renewal.';
  if (kind === 'custom') {
    return trialDays ? `${trialDays} days free, then ${title}` : title;
  }
  if (trialDays) return `${trialDays} days free, then ${cyclePhrase(kind, title)}`;
  return `Billed ${cyclePhrase(kind, title)}`;
}

function classify(pkg: RawPackage): { kind: PlanKind; title: string; periodDays: number | null } {
  const standard = PACKAGE_KIND[pkg.packageType];
  if (standard) return { kind: standard, title: STANDARD_TITLE[standard], periodDays: PERIOD_DAYS[standard] };
  const extra = EXTRA_PACKAGE[pkg.packageType];
  if (extra) return { kind: 'custom', title: extra.title, periodDays: extra.periodDays };
  const inferred = kindFromText(`${pkg.identifier} ${pkg.product.identifier}`);
  if (inferred) return { kind: inferred, title: STANDARD_TITLE[inferred], periodDays: PERIOD_DAYS[inferred] };
  return { kind: 'custom', title: cleanTitle(pkg.product.title), periodDays: null };
}

function trialFor(
  kind: PlanKind,
  intro: RawIntro | null | undefined,
  eligibility: Eligibility | undefined,
  placeholder: boolean,
  options?: BuildPlanOptions,
): number | null {
  if (kind === 'lifetime') return options?.lifetimeAppTrialEligible ? TRIAL_DAYS : null;
  if (kind !== 'yearly') return null;
  if (placeholder) return TRIAL_DAYS;
  const days = freeTrialDays(intro);
  if (!days) return null;
  if (eligibility === 'ineligible' || eligibility === 'none') return null;
  return days;
}

function standardPlans(options?: BuildPlanOptions): DisplayPlan[] {
  return STANDARD_ORDER.map((kind) => {
    const trialDays = trialFor(kind, null, undefined, true, options);
    return {
      key: `fallback-${kind}`,
      kind,
      title: STANDARD_TITLE[kind],
      price: FALLBACK_PRICE[kind],
      amount: FALLBACK_AMOUNT[kind],
      priceIsLive: false,
      periodDays: PERIOD_DAYS[kind],
      trialDays,
      detail: detailFor(kind, STANDARD_TITLE[kind], trialDays, FALLBACK_PRICE[kind]),
      badge: null,
      purchasable: false,
      packageIdentifier: null,
      productIdentifier: null,
    };
  });
}

function withBadges(plans: DisplayPlan[]): DisplayPlan[] {
  const comparable = plans.filter((plan) => plan.periodDays != null && plan.amount != null && plan.amount > 0);
  if (comparable.length < 2) return plans;
  let bestKey = comparable[0].key;
  let bestRate = (comparable[0].amount as number) / (comparable[0].periodDays as number);
  for (const plan of comparable.slice(1)) {
    const rate = (plan.amount as number) / (plan.periodDays as number);
    const cheaper = rate < bestRate - 1e-9;
    const tieYearly = Math.abs(rate - bestRate) <= 1e-9 && plan.kind === 'yearly';
    if (cheaper || tieYearly) {
      bestRate = rate;
      bestKey = plan.key;
    }
  }
  return plans.map((plan) => (plan.key === bestKey ? { ...plan, badge: COPY.bestValue } : plan));
}

/**
 * Plans to render.
 * `loading` and `unavailable` show the standard list as non-purchasable placeholders.
 * `ready` shows only packages on the current offering, with live price strings.
 */
function planFromPackage(
  pkg: RawPackage,
  eligibility: Readonly<Record<string, Eligibility>>,
  options: BuildPlanOptions | undefined,
  keySuffix = '',
): DisplayPlan | null {
  const classified = classify(pkg);
  if (classified.kind === 'custom') return null;
  const kind = classified.kind;
  const live = (pkg.product.priceString ?? '').trim();
  const price = live || FALLBACK_PRICE[kind];
  const amount =
    typeof pkg.product.price === 'number' && Number.isFinite(pkg.product.price) ? pkg.product.price : FALLBACK_AMOUNT[kind];
  const trialDays = trialFor(kind, pkg.product.introPrice, eligibility[pkg.product.identifier], false, options);
  return {
    key: `live-${kind}${keySuffix}`,
    kind,
    title: STANDARD_TITLE[kind],
    price,
    amount,
    priceIsLive: live.length > 0,
    periodDays: PERIOD_DAYS[kind],
    trialDays,
    detail: detailFor(kind, STANDARD_TITLE[kind], trialDays, price),
    badge: null,
    purchasable: true,
    packageIdentifier: pkg.identifier,
    productIdentifier: pkg.product.identifier,
  };
}

/**
 * Plans to render — always the four standard tiers (weekly, monthly, yearly, lifetime).
 */
export function buildPlans(
  packages: readonly RawPackage[],
  status: OfferStatus,
  eligibility: Readonly<Record<string, Eligibility>> = {},
  options?: BuildPlanOptions,
): DisplayPlan[] {
  if (status !== 'ready' || packages.length === 0) return withBadges(standardPlans(options));

  const byKind = new Map<StandardKind, DisplayPlan>();
  packages.forEach((pkg, index) => {
    const plan = planFromPackage(pkg, eligibility, options, packages.length > 1 ? `-${index}` : '');
    if (plan && !byKind.has(plan.kind as StandardKind)) {
      byKind.set(plan.kind as StandardKind, plan);
    }
  });

  const merged = STANDARD_ORDER.map((kind) => {
    const live = byKind.get(kind);
    if (live) return live;
    const fallback = standardPlans(options).find((plan) => plan.kind === kind);
    return fallback ?? standardPlans(options)[0];
  });

  return withBadges(merged);
}

export function preferredPlan(plans: readonly DisplayPlan[], preselect?: StandardKind | null): DisplayPlan | null {
  if (preselect) return plans.find((plan) => plan.kind === preselect) ?? null;
  return plans.find((plan) => plan.kind === 'yearly') ?? plans.find((plan) => plan.trialDays) ?? plans[0] ?? null;
}

export function ctaLabel(plan: DisplayPlan | null, status: OfferStatus): string {
  if (status === 'unavailable') return 'Try again';
  if (status !== 'ready' || !plan?.purchasable) return `Start ${TRIAL_DAYS}-day free trial`;
  if (plan.kind === 'lifetime') return 'Unlock forever';
  if (plan.trialDays) return `Start ${plan.trialDays}-day free trial`;
  return 'Subscribe';
}

function pricePer(plan: DisplayPlan): string {
  if (plan.kind === 'weekly') return `${plan.price}/week`;
  if (plan.kind === 'monthly') return `${plan.price}/month`;
  if (plan.kind === 'yearly') return `${plan.price}/year`;
  return plan.price;
}

/** One line directly above the purchase button. Always includes the price once the store has answered. */
export function reassurance(plan: DisplayPlan | null, status: OfferStatus): string {
  if (status !== 'ready' || !plan?.purchasable) return 'Cancel anytime. The App Store confirms the final price.';
  if (plan.kind === 'lifetime' && plan.trialDays) {
    return `${plan.trialDays} days free, then ${plan.price} one-time. Free access starts on this device — purchase to keep Pro after.`;
  }
  if (plan.kind === 'lifetime') return `${plan.price} once. Yours to keep.`;
  const price = pricePer(plan);
  const offer = plan.trialDays ? `${plan.trialDays} days free, then ${price}. Cancel anytime.` : `${price}. Cancel anytime.`;
  if (!plan.priceIsLive) return `${offer} The App Store sheet has the final price.`;
  return offer;
}

export function legalCopy(plan: DisplayPlan | null): string {
  if (plan?.kind === 'lifetime' && plan.trialDays) {
    return 'The 7-day lifetime trial grants full Pro access on this device only (stored in the iOS Keychain). It is not an App Store subscription and your Apple ID is not charged. After 7 days, purchase lifetime for $39.99 to keep Pro.';
  }
  if (plan?.kind === 'lifetime') return 'Lifetime is a one-time purchase charged to your Apple ID. It does not renew.';
  const renewal =
    'Subscriptions renew automatically at the same price unless you cancel at least 24 hours before the current period ends. Manage or cancel anytime in your Apple ID settings.';
  if (plan?.trialDays) {
    return `The free trial lasts ${plan.trialDays} days. Payment is charged to your Apple ID when the trial ends. ${renewal} If this Apple ID has already used a trial, the plan starts at the price shown.`;
  }
  return `Payment is charged to your Apple ID when you confirm. ${renewal}`;
}

/** Every user-visible phrase for a rendered offer, used to keep claims reviewable. */
export function visibleCopy(plans: readonly DisplayPlan[], status: OfferStatus): string[] {
  const selected = preferredPlan(plans);
  const lines: string[] = [
    COPY.eyebrow,
    COPY.headline,
    COPY.subhead,
    COPY.continueFree,
    COPY.restore,
    COPY.terms,
    COPY.privacy,
    ctaLabel(selected, status),
    reassurance(selected, status),
    legalCopy(selected),
    ...BENEFITS.flatMap((benefit) => [benefit.kicker, benefit.title, benefit.body]),
  ];
  if (status === 'loading') lines.push(COPY.loadingPrices);
  if (status === 'unavailable') lines.push(COPY.unavailable);
  for (const plan of plans) lines.push(plan.title, plan.price, plan.detail, plan.badge ?? '');
  return lines;
}
