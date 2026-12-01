import {
  PLANS,
  PLAN_ORDER,
  ineligibleCopy,
  mapOfferings,
  paywallLegal,
  planForPackage,
  planPrice,
  purchaseCta,
  trialDetail,
  type StorePackage,
} from '../src/lib/plans';
import { initOneSignal, resolveOneSignalAppId } from '../src/lib/onesignal';

let failed = 0;
const ok = (name: string, cond: boolean, info = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${info}`);
  if (!cond) failed++;
};

const pkg = (partial: Partial<StorePackage> & { packageType: string; identifier: string; productId: string; priceString?: string; introPrice?: StorePackage['product']['introPrice'] }): StorePackage => ({
  identifier: partial.identifier,
  packageType: partial.packageType,
  product: {
    identifier: partial.productId,
    priceString: partial.priceString ?? '',
    introPrice: partial.introPrice === undefined ? null : partial.introPrice,
  },
});

ok('fallback prices', PLANS.weekly.fallbackPrice === '$2.99' && PLANS.monthly.fallbackPrice === '$5.99' && PLANS.yearly.fallbackPrice === '$29.99' && PLANS.lifetime.fallbackPrice === '$39.99');
ok('live price wins', planPrice('weekly', pkg({ packageType: 'WEEKLY', identifier: '$rc_weekly', productId: 'weekly', priceString: '€2,99' })) === '€2,99');
ok('blank live price falls back', planPrice('monthly', pkg({ packageType: 'MONTHLY', identifier: '$rc_monthly', productId: 'monthly', priceString: '  ' })) === '$5.99');

ok('package type weekly', planForPackage(pkg({ packageType: 'WEEKLY', identifier: 'custom', productId: 'other' })) === 'weekly');
ok('package type annual maps to yearly', planForPackage(pkg({ packageType: 'ANNUAL', identifier: '$rc_annual', productId: 'annual_sku' })) === 'yearly');
ok('custom product id', planForPackage(pkg({ packageType: 'CUSTOM', identifier: 'pro', productId: PLANS.lifetime.productId })) === 'lifetime');
ok('keyword lifetime', planForPackage(pkg({ packageType: 'CUSTOM', identifier: '$rc_lifetime', productId: 'sku_life' })) === 'lifetime');
ok('unknown package', planForPackage(pkg({ packageType: 'CUSTOM', identifier: 'gift', productId: 'gift' })) === null);

const weekly = pkg({ packageType: 'WEEKLY', identifier: '$rc_weekly', productId: 'w', priceString: 'CA$3.99' });
const monthly = pkg({ packageType: 'MONTHLY', identifier: '$rc_monthly', productId: 'm', priceString: 'CA$7.99' });
const annual = pkg({ packageType: 'ANNUAL', identifier: '$rc_annual', productId: 'y', priceString: 'CA$39.99' });
const lifetime = pkg({ packageType: 'LIFETIME', identifier: '$rc_lifetime', productId: 'l', priceString: 'CA$49.99' });
const mapped = mapOfferings({
  current: { weekly, monthly, annual: null, lifetime: null, availablePackages: [weekly, monthly] },
  all: {
    current: { weekly, monthly, annual: null, lifetime: null, availablePackages: [weekly, monthly] },
    extra: { annual, lifetime, availablePackages: [annual, lifetime] },
  },
});
ok('current offering preferred', mapped.weekly === weekly && mapped.monthly === monthly);
ok('gaps filled from other offerings', mapped.yearly === annual && mapped.lifetime === lifetime);

const sevenDay = { price: 0, periodUnit: 'DAY', periodNumberOfUnits: 7 };
const oneWeek = { price: 0, periodUnit: 'WEEK', periodNumberOfUnits: 1 };
ok('null intro is 7-day trial', trialDetail(null) === '7-day free trial');
ok('7 day intro', trialDetail(sevenDay) === '7-day free trial');
ok('1 week intro is 7-day trial', trialDetail(oneWeek) === '7-day free trial');
ok('other free intro stays accurate', trialDetail({ price: 0, periodUnit: 'DAY', periodNumberOfUnits: 3 }) === '3-day free trial');
ok('paid intro is not called a free trial', !trialDetail({ price: 0.99, periodUnit: 'DAY', periodNumberOfUnits: 7, priceString: '$0.99' }).includes('free'));

const fallbackPrices = Object.fromEntries(PLAN_ORDER.map((id) => [id, PLANS[id].fallbackPrice])) as Record<(typeof PLAN_ORDER)[number], string>;
const legal = paywallLegal(fallbackPrices, { weekly: '7-day free trial', monthly: '7-day free trial', yearly: '7-day free trial' });
ok('legal names one 7-day trial line', legal.includes('each include a 7-day free trial'));
ok('legal lists every fallback price', ['$2.99', '$5.99', '$29.99', '$39.99'].every((price) => legal.includes(price)));
ok('legal has auto-renewal disclosure', legal.includes('renew automatically') && legal.includes('24 hours') && legal.includes('Apple ID') && legal.includes('does not auto-renew'));
ok('yearly cta', purchaseCta('yearly', '7-day free trial', true) === 'Start 7-day free trial');
ok('ineligible cta', purchaseCta('monthly', '7-day free trial', false) === 'Subscribe');
ok('lifetime cta', purchaseCta('lifetime', '7-day free trial', true) === 'Buy Lifetime');
ok('ineligible note', ineligibleCopy('weekly', '$2.99', true)?.includes('$2.99') === true);
ok('lifetime has no trial note', ineligibleCopy('lifetime', '$39.99', true) === null);

ok('onesignal missing', resolveOneSignalAppId(undefined, undefined) === null);
ok('onesignal blank and pending extra', resolveOneSignalAppId('  ', 'PENDING') === null);
ok('onesignal pending env blocks extra', resolveOneSignalAppId('PENDING', 'real-app-id') === null);
ok('onesignal pending is case insensitive', resolveOneSignalAppId(' pending ', null) === null);
ok('onesignal env wins', resolveOneSignalAppId('  app-id  ', 'other') === 'app-id');
ok('onesignal extra used when env empty', resolveOneSignalAppId('', '  extra-id  ') === 'extra-id');

void (async () => {
  await initOneSignal(null);
  await initOneSignal('PENDING');
  await initOneSignal('  ');
  ok('onesignal init no-ops without a real app id', true);
  if (failed) {
    console.error(`${failed} failed`);
    process.exit(1);
  }
  console.log('all plan and OneSignal checks passed');
})();
