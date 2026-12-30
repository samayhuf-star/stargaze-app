import { buildPlans, type RawPackage } from '../src/lib/paywall';
import { getCatalogPackagesSync, setCatalogPackages } from '../src/lib/iap-catalog-cache';
import { PRODUCT_IDS } from '../src/lib/products';

let failed = 0;
const ok = (name: string, cond: boolean, info = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? ` ${info}` : ''}`);
  if (!cond) failed++;
};

ok('nothing is offered before the store answers', getCatalogPackagesSync().length === 0);
const first = buildPlans(getCatalogPackagesSync(), 'loading');
ok('first frame still lists four plans', first.length === 4);
ok('first frame has no price and cannot be bought', first.every((p) => p.price === '' && !p.purchasable));

const yearly: RawPackage = {
  identifier: 'ANNUAL',
  packageType: 'ANNUAL',
  product: { identifier: PRODUCT_IDS.yearly, priceString: '€29,99', price: 29.99, introPrice: null },
};
setCatalogPackages([yearly]);
const live = buildPlans(getCatalogPackagesSync(), 'ready');
ok('only plans the store returned are listed', live.length === 1 && live[0].productIdentifier === PRODUCT_IDS.yearly);
ok('the store price is shown', live[0].price === '€29,99' && live[0].purchasable);

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
