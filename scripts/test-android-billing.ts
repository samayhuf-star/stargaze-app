import app from '../app.json';
import { entitledFrom, needsAcknowledge, pickOfferToken, storeText } from '../src/lib/androidBilling';
import { ALL_SKUS, IN_APP_SKUS, PRODUCT_IDS, SUBSCRIPTION_SKUS } from '../src/lib/products';

let failed = 0;
const ok = (name: string, cond: boolean, info = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? ` ${info}` : ''}`);
  if (!cond) failed++;
};

ok('4 Pro plans: weekly, monthly, yearly (subs) + lifetime (in-app)', SUBSCRIPTION_SKUS.length === 3 && IN_APP_SKUS.length === 1 && ALL_SKUS.length === 4);
ok('android versionCode is 6', (app as { expo: { android: { versionCode: number } } }).expo.android.versionCode === 6);

ok('offer token: trial first', pickOfferToken([{ id: 'x', offerTokenAndroid: 'trial', paymentMode: 'free-trial' }, { id: null, offerTokenAndroid: 'base' }]) === 'trial');
ok('offer token: base plan', pickOfferToken([{ id: null, offerTokenAndroid: 'base' }]) === 'base');
ok('offer token: none', pickOfferToken([]) === null && pickOfferToken(null) === null);

for (const sku of Object.values(PRODUCT_IDS)) {
  ok(`any plan removes ads: ${sku}`, entitledFrom([{ productId: sku, purchaseState: 'purchased' }], ALL_SKUS) === true);
}
ok('pending purchase keeps ads on', entitledFrom([{ productId: PRODUCT_IDS.weekly, purchaseState: 'pending' }], ALL_SKUS) === false);
ok('suspended sub keeps ads on', entitledFrom([{ productId: PRODUCT_IDS.monthly, purchaseState: 'purchased', isSuspendedAndroid: true }], ALL_SKUS) === false);
ok('unrelated sku does not remove ads', entitledFrom([{ productId: 'other', purchaseState: 'purchased' }], ALL_SKUS) === false);
ok('unacknowledged purchase flagged', needsAcknowledge({ productId: PRODUCT_IDS.lifetime, purchaseState: 'purchased', isAcknowledgedAndroid: false }, ALL_SKUS) === true);
ok('store wording on android', storeText('charged to your Apple ID in the App Store', 'android') === 'charged to your Google account in Google Play');
ok('store wording unchanged on ios', storeText('Apple ID', 'ios') === 'Apple ID');

if (failed) {
  console.error(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log('\nall android billing checks passed');
