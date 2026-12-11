import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import appJson from '../app.json';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const app = { expo: require('../app.config.js')().expo ?? appJson.expo };
import {
  BENEFITS,
  COPY,
  FALLBACK_PRICE,
  TRIAL_DAYS,
  buildPlans,
  ctaLabel,
  preferredPlan,
  reassurance,
  visibleCopy,
  type Eligibility,
  type OfferStatus,
  type RawPackage,
} from '../src/lib/paywall';

let failed = 0;
const ok = (name: string, cond: boolean, info = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? ` ${info}` : ''}`);
  if (!cond) failed++;
};

const intro = (units: number, unit: string, price = 0) => ({ price, periodNumberOfUnits: units, periodUnit: unit });

function pkg(packageType: string, productId: string, priceString: string, price: number, extra: Partial<RawPackage['product']> = {}): RawPackage {
  return {
    identifier: packageType === 'CUSTOM' ? productId : `$rc_${packageType.toLowerCase()}`,
    packageType,
    product: { identifier: productId, priceString, price, introPrice: intro(7, 'DAY'), ...extra },
  };
}

const standard = [
  pkg('ANNUAL', 'com.samay.stargaze.yearly', '$29.99', 29.99),
  pkg('MONTHLY', 'com.samay.stargaze.monthly', '$5.99', 5.99),
  pkg('WEEKLY', 'com.samay.stargaze.weekly', '$2.99', 2.99),
  pkg('LIFETIME', 'com.samay.stargaze.lifetime', '$39.99', 39.99, { introPrice: null }),
];

// Placeholders before StoreKit answers, and when it doesn't.
const loading = buildPlans([], 'loading');
ok('loading shows the four standard plans', loading.map((p) => p.kind).join(',') === 'yearly,monthly,weekly,lifetime');
ok('loading prices are the US list prices', loading.every((p) => p.kind !== 'custom' && p.price === FALLBACK_PRICE[p.kind]));
ok('loading plans are not purchasable and carry no product id', loading.every((p) => !p.purchasable && p.productIdentifier === null));
ok('loading only yearly advertises the trial', loading.find((p) => p.kind === 'yearly')?.trialDays === TRIAL_DAYS);
ok('loading weekly and monthly have no trial', loading.filter((p) => p.kind === 'weekly' || p.kind === 'monthly').every((p) => p.trialDays === null));
ok('loading lifetime has no trial by default', loading.find((p) => p.kind === 'lifetime')?.trialDays === null);
const loadingLifetimeTrial = buildPlans([], 'loading', {}, { lifetimeAppTrialEligible: true });
ok('loading lifetime shows app-side trial when eligible', loadingLifetimeTrial.find((p) => p.kind === 'lifetime')?.trialDays === TRIAL_DAYS);
ok('lifetime trial detail copy', loadingLifetimeTrial.find((p) => p.kind === 'lifetime')?.detail === '7 days free, then $39.99 one-time');
ok('loading yearly is best value', loading.find((p) => p.kind === 'yearly')?.badge === 'Best value');
ok('loading CTA is the free trial', ctaLabel(preferredPlan(loading), 'loading') === 'Start 7-day free trial');

const down = buildPlans([], 'unavailable');
ok('unavailable keeps fallback prices and blocks purchase', down.every((p) => !p.purchasable && p.price === FALLBACK_PRICE[p.kind as keyof typeof FALLBACK_PRICE]));
ok('unavailable CTA retries', ctaLabel(preferredPlan(down), 'unavailable') === 'Try again');
ok('unavailable does not state a charge', reassurance(preferredPlan(down), 'unavailable') === 'Cancel anytime. The App Store confirms the final price.');

// Live offering: product ids and localized prices are preserved.
const live = buildPlans(standard, 'ready');
ok('ready order leads with yearly', live.map((p) => p.kind).join(',') === 'yearly,monthly,weekly,lifetime');
ok('live prices replace fallbacks', live.every((p) => p.priceIsLive));
for (const plan of live) {
  const source = standard.find((item) => item.product.identifier === plan.productIdentifier);
  ok(`keeps product id ${plan.productIdentifier}`, !!source && plan.price === source.product.priceString && plan.purchasable);
}
ok('default plan is yearly', preferredPlan(live)?.kind === 'yearly');
ok('yearly trial CTA', ctaLabel(preferredPlan(live), 'ready') === 'Start 7-day free trial');
ok('yearly reassurance names price and cancel', reassurance(preferredPlan(live), 'ready') === '7 days free, then $29.99/year. Cancel anytime.');
ok('lifetime reassurance has no renewal', reassurance(live.find((p) => p.kind === 'lifetime') ?? null, 'ready') === '$39.99 once. Yours to keep.');
ok('lifetime CTA does not claim a trial', ctaLabel(live.find((p) => p.kind === 'lifetime') ?? null, 'ready') === 'Unlock forever');

const euro = buildPlans([pkg('ANNUAL', 'com.samay.stargaze.yearly', '€29,99', 29.99)], 'ready');
ok('localized price string wins', euro.find((p) => p.kind === 'yearly')?.price === '€29,99' && euro.find((p) => p.kind === 'yearly')?.priceIsLive === true);

const missingPrice = buildPlans([pkg('WEEKLY', 'com.samay.stargaze.weekly', '  ', 2.99)], 'ready');
const weeklyPlan = missingPrice.find((p) => p.kind === 'weekly');
ok('blank price string falls back for a configured weekly plan', weeklyPlan?.price === '$2.99' && weeklyPlan?.purchasable && !weeklyPlan?.priceIsLive);
ok('fallback reassurance points at the App Store sheet', reassurance(weeklyPlan ?? null, 'ready').includes('App Store sheet'));

const customWeekly = buildPlans(
  [{ identifier: 'custom_week', packageType: 'CUSTOM', product: { identifier: 'com.samay.stargaze.weekly', priceString: '$2.99', price: 2.99, introPrice: intro(1, 'WEEK') } }],
  'ready',
);
ok('custom package id containing week maps to weekly without trial', customWeekly.find((p) => p.kind === 'weekly')?.trialDays === null);
ok('custom weekly keeps its product id', customWeekly.find((p) => p.kind === 'weekly')?.productIdentifier === 'com.samay.stargaze.weekly');

const partial = buildPlans([pkg('MONTHLY', 'com.samay.stargaze.monthly', '$5.99', 5.99)], 'ready');
ok('partial offering still renders four plans', partial.length === 4);
ok('partial offering fills missing tiers as placeholders', partial.filter((p) => !p.purchasable).length === 3);
ok('package with no intro does not claim a trial', partial.find((p) => p.kind === 'monthly')?.trialDays === null);

const paidIntro = buildPlans([pkg('MONTHLY', 'com.samay.stargaze.monthly', '$5.99', 5.99, { introPrice: intro(7, 'DAY', 0.99) })], 'ready');
ok('a paid intro on monthly is not shown as a free trial', paidIntro.find((p) => p.kind === 'monthly')?.trialDays === null);

const ineligible: Record<string, Eligibility> = { 'com.samay.stargaze.yearly': 'ineligible' };
const blocked = buildPlans([pkg('ANNUAL', 'com.samay.stargaze.yearly', '$29.99', 29.99)], 'ready', ineligible);
const blockedYearly = blocked.find((p) => p.kind === 'yearly');
ok('ineligible Apple ID does not see a trial', blockedYearly?.trialDays === null && ctaLabel(blockedYearly ?? null, 'ready') === 'Subscribe');

const threeDay = buildPlans([pkg('ANNUAL', 'com.samay.stargaze.yearly', '$29.99', 29.99, { introPrice: intro(3, 'DAY') })], 'ready');
const yearlyTrial = threeDay.find((p) => p.kind === 'yearly');
ok('trial length follows StoreKit on yearly only', yearlyTrial?.trialDays === 3 && ctaLabel(yearlyTrial ?? null, 'ready') === 'Start 3-day free trial');

const cheaperWeek = buildPlans(
  [
    pkg('ANNUAL', 'com.samay.stargaze.yearly', '$29.99', 29.99),
    pkg('WEEKLY', 'com.samay.stargaze.weekly', '$0.10', 0.1),
  ],
  'ready',
);
ok('best value follows the live per-day price', cheaperWeek.find((p) => p.badge === 'Best value')?.kind === 'weekly');

const lone = buildPlans([pkg('MONTHLY', 'com.samay.stargaze.monthly', '$5.99', 5.99)], 'ready');
ok('a single live plan can still badge best value among placeholders', lone.some((p) => p.badge === 'Best value'));

// Approved phrases and the dismiss control.
ok('headline is the approved line', COPY.headline === 'See the full sky tonight');
ok('subhead unlocks the guide and full sky', COPY.subhead === 'Unlock the guide and the full sky.');
ok('dismiss is Continue with free', COPY.continueFree === 'Continue with free');
ok('benefits cover what, where, and read more', BENEFITS.map((b) => b.kicker).join(',') === 'What,Where,Read more');

const forbidden = [
  /\bartificial intelligence\b/i,
  /\bmachine learning\b/i,
  /\bchatbots?\b/i,
  /\bllms?\b/i,
  /\bgpt\b/i,
  /\bmedical\b/i,
  /\bmedicine\b/i,
  /\bdiagnos/i,
  /\bhealth(?:y|care)?\b/i,
  /\btherap(?:y|ies|eutic)\b/i,
  /\btreatments?\b/i,
  /\bclinical\b/i,
  /\bsymptoms?\b/i,
  /\bprescriptions?\b/i,
  /\bdoctors?\b/i,
  /\bphysicians?\b/i,
  /\bwellness\b/i,
  /\bcures?\b/i,
  /\bAI\b/,
];

function assertClean(label: string, text: string) {
  const hit = forbidden.find((pattern) => pattern.test(text));
  ok(`${label} has no AI or medical claims`, !hit, hit ? `matched ${hit}` : '');
}

const statuses: OfferStatus[] = ['loading', 'ready', 'unavailable'];
for (const status of statuses) {
  const plans = status === 'ready' ? live : buildPlans([], status);
  assertClean(`${status} paywall copy`, visibleCopy(plans, status).join('\n'));
}

const files = ['src/lib/paywall.ts', 'src/components/Paywall.tsx', 'src/lib/purchases.tsx', 'src/app/onboarding.tsx', 'src/app/tonight.tsx'];
for (const file of files) assertClean(file, readFileSync(resolve(file), 'utf8'));

const paywallSource = readFileSync(resolve('src/components/Paywall.tsx'), 'utf8');
ok('screen renders the dismiss, restore, terms, and privacy controls', ['paywall-dismiss', 'paywall-restore', 'paywall-terms', 'paywall-privacy', 'paywall-cta'].every((id) => paywallSource.includes(id)));
ok('paywall uses safe area insets', paywallSource.includes('useSafeAreaInsets'));

const purchaseSource = readFileSync(resolve('src/lib/purchases.tsx'), 'utf8');
const storeProducts = readFileSync(resolve('src/lib/store-products.ts'), 'utf8');
ok('purchase uses StoreKit requestPurchase', purchaseSource.includes('requestPurchase'));
ok('restore checks currentEntitlementIOS', purchaseSource.includes('currentEntitlementIOS'));
ok('products load via expo-iap fetchProducts', purchaseSource.includes('fetchProducts'));
ok('entitlement id is unchanged', storeProducts.includes("PRO_ENTITLEMENT = 'pro'"));
ok('manage subscriptions uses StoreKit UI', purchaseSource.includes('showManageSubscriptionsIOS'));
ok('weekly product id is configured', storeProducts.includes("'com.samay.stargaze.weekly'"));
ok('monthly product id is configured', storeProducts.includes("'com.samay.stargaze.monthly'"));
ok('yearly product id is configured', storeProducts.includes("'com.samay.stargaze.yearly'"));
ok('lifetime product id is configured', storeProducts.includes("'com.samay.stargaze.lifetime'"));
ok('lifetime app trial uses secure storage', purchaseSource.includes('lifetime-trial') && purchaseSource.includes('startLifetimeAppTrial'));

ok('marketing version is 1.2.0', app.expo.version === '1.2.0');
ok('eas project id unchanged', app.expo.extra.eas.projectId === '0c2d74e9-045e-4171-813e-9912426a9c2c');
ok('owner unchanged', app.expo.owner === 'kroszs-team');
ok('ios.buildNumber bumped for release', app.expo.ios?.buildNumber === '12');

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
