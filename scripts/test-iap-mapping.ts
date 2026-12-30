import type { Product, ProductSubscription } from 'expo-iap';
import { catalogToRawPackages, defaultEligibility } from '../src/lib/iap-mapping';
import { buildPlans } from '../src/lib/paywall';
import { ALL_SKUS, PRODUCT_IDS, SUBSCRIPTION_SKUS } from '../src/lib/products';
import { grantsPro, isAlreadyOwned, isOwned, isPendingApproval, isUserCancelled } from '../src/lib/purchase-guard';

let failed = 0;
const ok = (name: string, cond: boolean, info = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? ` ${info}` : ''}`);
  if (!cond) failed++;
};

const sub = (id: string, offers: unknown[] = []) =>
  ({ id, platform: 'ios', displayPrice: '$1.00', price: 1, title: id, type: 'subs', subscriptionOffers: offers }) as unknown as ProductSubscription;
const trial = (value: number, unit: string, periodCount: number, type = 'introductory') => ({ type, paymentMode: 'free-trial', price: 0, period: { value, unit }, periodCount });
const lifetime = { id: PRODUCT_IDS.lifetime, platform: 'ios', displayPrice: '$39.99', price: 39.99, title: 'Lifetime', type: 'in-app' } as unknown as Product;

const days = (offers: unknown[], eligibility: 'eligible' | 'none' = 'eligible') =>
  buildPlans(catalogToRawPackages([sub(PRODUCT_IDS.yearly, offers)], []), 'ready', { [PRODUCT_IDS.yearly]: eligibility })[0].trialDays;
ok('one week is 7 days', days([trial(1, 'week', 1)]) === 7);
ok('seven days in one period is 7 days', days([trial(7, 'day', 1)]) === 7);
ok('seven one-day periods is 7 days', days([trial(1, 'day', 7)]) === 7);
ok('no store offer means no trial', days([]) === null);
ok('a promotional offer is not advertised as the trial', days([trial(1, 'week', 1, 'promotional')]) === null);
ok('no trial until StoreKit confirms eligibility', days([trial(1, 'week', 1)], 'none') === null);
ok('iOS starts without a trial claim', Object.values(defaultEligibility(SUBSCRIPTION_SKUS, 'ios')).every((e) => e === 'none'));

const mapped = catalogToRawPackages([sub(PRODUCT_IDS.weekly)], [lifetime]);
ok('missing products are left out', mapped.map((p) => p.packageType).join(',') === 'WEEKLY,LIFETIME');

const now = 1_000_000;
const bought = { productId: PRODUCT_IDS.yearly, purchaseState: 'purchased' };
ok('a paid plan unlocks Pro', grantsPro({ ...bought, expirationDateIOS: now + 1 }, ALL_SKUS, now));
ok('lifetime unlocks Pro', grantsPro({ productId: PRODUCT_IDS.lifetime, purchaseState: 'purchased' }, ALL_SKUS, now));
ok('a pending purchase does not', !grantsPro({ ...bought, purchaseState: 'pending' }, ALL_SKUS, now));
ok('an expired plan does not', !grantsPro({ ...bought, expirationDateIOS: now - 1 }, ALL_SKUS, now));
ok('a plan in a billing grace period stays Pro', isOwned({ ...bought, expirationDateIOS: now - 1 }, ALL_SKUS));
ok('a refunded purchase is not owned', !isOwned({ ...bought, revocationDateIOS: now - 1 }, ALL_SKUS));
ok('a refunded purchase does not', !grantsPro({ ...bought, revocationDateIOS: now - 1 }, ALL_SKUS, now));
ok('an unknown product does not', !grantsPro({ ...bought, productId: 'other' }, ALL_SKUS, now));

ok('Ask to Buy is pending, not failed', isPendingApproval({ code: 'pending' }) && isPendingApproval({ code: 'deferred-payment' }) && !isUserCancelled({ code: 'pending' }));
ok('already owned is recognised', isAlreadyOwned({ code: 'already-owned' }));

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
