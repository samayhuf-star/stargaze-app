import { buildPlans, FALLBACK_PRICE } from '../src/lib/paywall';
import { fallbackRawPackages, getCatalogPackagesSync, setCatalogPackages } from '../src/lib/iap-catalog-cache';
import { PRODUCT_IDS } from '../src/lib/products';

let failed = 0;
const ok = (name: string, cond: boolean, info = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? ` ${info}` : ''}`);
  if (!cond) failed++;
};

const fallback = fallbackRawPackages();
ok('fallback exposes four product ids', fallback.length === 4 && fallback.every((p) => p.product.identifier.length > 0));

const syncPlans = buildPlans(getCatalogPackagesSync(), 'ready');
ok('sync catalog renders four purchasable plans', syncPlans.length === 4 && syncPlans.every((p) => p.purchasable && p.productIdentifier));
ok('sync yearly shows fallback usd price', syncPlans.find((p) => p.kind === 'yearly')?.price === FALLBACK_PRICE.yearly);

const yearlyLive = fallback.map((pkg) =>
  pkg.product.identifier === PRODUCT_IDS.yearly
    ? { ...pkg, product: { ...pkg.product, priceString: '€29,99', price: 29.99 } }
    : pkg,
);
setCatalogPackages(yearlyLive);
const updated = buildPlans(getCatalogPackagesSync(), 'ready');
ok('cache update swaps localized yearly price', updated.find((p) => p.kind === 'yearly')?.price === '€29,99');
ok('cache update keeps purchasable plans', updated.length === 4 && updated.every((p) => p.purchasable));

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);