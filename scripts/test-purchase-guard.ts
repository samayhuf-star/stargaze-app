import * as ios from '../src/lib/products';
import * as android from '../src/lib/products.android';
import { isUserCancelled, storeCanSell } from '../src/lib/purchase-guard';

let failed = 0;
const ok = (name: string, cond: boolean) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
  if (!cond) failed++;
};

async function main() {
  const sku = ios.PRODUCT_IDS.lifetime;
  const up = { connected: true, reconnect: async () => true, timeoutMs: 20 };

  ok('ios lifetime id matches App Store Connect', sku === 'stargaze_pro_lifetime');
  ok('android lifetime id is unchanged', android.PRODUCT_IDS.lifetime === 'com.samay.stargaze.lifetime');
  ok('both stores expose the same plans', Object.keys(ios.PRODUCT_IDS).join() === Object.keys(android.PRODUCT_IDS).join());

  ok('sells a product the store returned', await storeCanSell(sku, { ...up, lookup: async (id) => [id] }));
  ok('blocks an unknown product', !(await storeCanSell(sku, { ...up, lookup: async () => [] })));
  ok('blocks when lookup throws', !(await storeCanSell(sku, { ...up, lookup: async () => { throw new Error('x'); } })));
  ok('blocks when the store hangs', !(await storeCanSell(sku, { ...up, lookup: () => new Promise(() => {}) })));
  ok('blocks when reconnect fails', !(await storeCanSell(sku, { ...up, connected: false, reconnect: async () => false, lookup: async (id) => [id] })));
  ok('reconnects, then sells', await storeCanSell(sku, { ...up, connected: false, lookup: async (id) => [id] }));

  ok('cancel is silent', isUserCancelled({ code: 'user-cancelled' }));
  ok('user-error is reported', !isUserCancelled({ code: 'user-error' }));

  console.log(failed ? `\n${failed} FAILED` : '\nall passed');
  process.exit(failed ? 1 : 0);
}

void main();
