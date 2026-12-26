import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import app from '../app.json';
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
ok('loading subscriptions advertise the 7-day trial', loading.filter((p) => p.kind !== 'lifetime').every((p) => p.trialDays === TRIAL_DAYS));
ok('loading lifetime has no trial', loading.find((p) => p.kind === 'lifetime')?.trialDays === null);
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
ok('localized price string wins', euro[0].price === '€29,99' && euro[0].priceIsLive);

const missingPrice = buildPlans([pkg('WEEKLY', 'com.samay.stargaze.weekly', '  ', 2.99)], 'ready');
ok('blank price string falls back for a configured weekly plan', missingPrice[0].price === '$2.99' && missingPrice[0].purchasable && !missingPrice[0].priceIsLive);
ok('fallback reassurance points at the App Store sheet', reassurance(missingPrice[0], 'ready').includes('App Store sheet'));

const customWeekly = buildPlans(
  [{ identifier: 'custom_week', packageType: 'CUSTOM', product: { identifier: 'com.samay.stargaze.weekly', priceString: '$2.99', price: 2.99, introPrice: intro(1, 'WEEK') } }],
  'ready',
);
ok('custom package id containing week maps to weekly', customWeekly[0].kind === 'weekly' && customWeekly[0].trialDays === 7);
ok('custom weekly keeps its product id', customWeekly[0].productIdentifier === 'com.samay.stargaze.weekly');

const six = buildPlans(
  [{ identifier: '$rc_six_month', packageType: 'SIX_MONTH', product: { identifier: 'com.samay.stargaze.sixmonth', priceString: '$14.99', price: 14.99, introPrice: null } }],
  'ready',
);
ok('non-standard package stays purchasable', six[0].title === '6 months' && six[0].purchasable && six[0].productIdentifier === 'com.samay.stargaze.sixmonth');
ok('package with no intro does not claim a trial', six[0].trialDays === null && ctaLabel(six[0], 'ready') === 'Subscribe');

const paidIntro = buildPlans([pkg('MONTHLY', 'com.samay.stargaze.monthly', '$5.99', 5.99, { introPrice: intro(7, 'DAY', 0.99) })], 'ready');
ok('a paid intro is not shown as a free trial', paidIntro[0].trialDays === null);

const ineligible: Record<string, Eligibility> = { 'com.samay.stargaze.yearly': 'ineligible' };
const blocked = buildPlans([pkg('ANNUAL', 'com.samay.stargaze.yearly', '$29.99', 29.99)], 'ready', ineligible);
ok('ineligible Apple ID does not see a trial', blocked[0].trialDays === null && ctaLabel(blocked[0], 'ready') === 'Subscribe');

const noIntro: Record<string, Eligibility> = { 'com.samay.stargaze.monthly': 'none' };
const none = buildPlans([pkg('MONTHLY', 'com.samay.stargaze.monthly', '$5.99', 5.99)], 'ready', noIntro);
ok('missing intro offer clears the trial', none[0].trialDays === null);

const threeDay = buildPlans([pkg('WEEKLY', 'com.samay.stargaze.weekly', '$2.99', 2.99, { introPrice: intro(3, 'DAY') })], 'ready');
ok('trial length follows StoreKit', threeDay[0].trialDays === 3 && ctaLabel(threeDay[0], 'ready') === 'Start 3-day free trial');

const cheaperWeek = buildPlans(
  [
    pkg('ANNUAL', 'com.samay.stargaze.yearly', '$29.99', 29.99),
    pkg('WEEKLY', 'com.samay.stargaze.weekly', '$0.10', 0.1),
  ],
  'ready',
);
ok('best value follows the live per-day price', cheaperWeek.find((p) => p.badge === 'Best value')?.kind === 'weekly');

const lone = buildPlans([pkg('MONTHLY', 'com.samay.stargaze.monthly', '$5.99', 5.99)], 'ready');
ok('a single plan is not badged best value', lone[0].badge === null);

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

const files = ['src/lib/paywall.ts', 'src/components/Paywall.tsx', 'src/lib/purchases.tsx', 'src/app/onboarding.tsx', 'src/app/tonight.tsx', 'src/lib/analytics.ts', 'src/lib/admob-config.ts'];
for (const file of files) assertClean(file, readFileSync(resolve(file), 'utf8'));

const paywallSource = readFileSync(resolve('src/components/Paywall.tsx'), 'utf8');
ok('screen renders the dismiss, restore, terms, and privacy controls', ['paywall-dismiss', 'paywall-restore', 'paywall-terms', 'paywall-privacy', 'paywall-cta'].every((id) => paywallSource.includes(id)));
ok('paywall uses safe area insets', paywallSource.includes('useSafeAreaInsets'));

const purchaseSource = readFileSync(resolve('src/lib/purchases.tsx'), 'utf8');
ok('purchases use expo-iap', purchaseSource.includes('useIAP') && purchaseSource.includes('requestPurchase'));
ok('restore uses expo-iap', purchaseSource.includes('restorePurchases'));
ok(
  'catalog lists standard skus',
  readFileSync(resolve('src/lib/products.ts'), 'utf8').includes('com.samay.stargaze.yearly'),
);
ok('entitlement id is unchanged', purchaseSource.includes("export const PRO_ENTITLEMENT = 'pro'"));
ok('subscription management deep link remains', purchaseSource.includes('deepLinkToSubscriptions'));

ok('analytics events are defined', readFileSync(resolve('src/lib/analytics.ts'), 'utf8').includes('onboarding_complete'));
const admobConfig = readFileSync(resolve('src/lib/admob-config.ts'), 'utf8');
ok('admob ios production banner unit', readFileSync(resolve('src/lib/admob-units.ts'), 'utf8').includes('4218929991'));
ok('admob android production banner unit', readFileSync(resolve('src/lib/admob-units.android.ts'), 'utf8').includes('9942261478'));
ok('admob keeps google test ids for dev', admobConfig.includes('GOOGLE_TEST_AD_UNIT_IDS'));

ok('marketing version is 1.3.0', app.expo.version === '1.3.0');
ok('eas project id unchanged', app.expo.extra.eas.projectId === '81213a4f-6512-4243-af34-be009dd5c44e');
ok('expo owner is rizwiz-enterprices', app.expo.owner === 'rizwiz-enterprices');
ok('ios.buildNumber stays unset for remote autoincrement', !('buildNumber' in app.expo.ios));

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
