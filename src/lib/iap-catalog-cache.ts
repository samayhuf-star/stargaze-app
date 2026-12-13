import { FALLBACK_AMOUNT, FALLBACK_PRICE, TRIAL_DAYS, type RawIntro, type RawPackage } from './paywall';
import { IN_APP_SKUS, PRODUCT_IDS, SUBSCRIPTION_SKUS } from './products';
import { readJson, writeJson } from './storage';

export const CATALOG_CACHE_STORAGE_KEY = 'iap-catalog-v1';

type CachedRow = {
  identifier: string;
  packageType: string;
  priceString: string;
  currency: string | null;
  price: number | null;
  title: string | null;
  introPrice: RawIntro | null;
  cachedAt: number;
};

let hydrated = false;
let memory: RawPackage[] | null = null;

const INTRO_7_DAY: RawIntro = { price: 0, periodNumberOfUnits: TRIAL_DAYS, periodUnit: 'DAY' };

function rowToRaw(row: CachedRow): RawPackage {
  return {
    identifier: row.packageType,
    packageType: row.packageType,
    product: {
      identifier: row.identifier,
      priceString: row.priceString,
      price: row.price,
      title: row.title ?? undefined,
      introPrice: row.introPrice,
    },
  };
}

function rawToRow(pkg: RawPackage): CachedRow {
  const currency =
    pkg.product.priceString?.trim() && typeof pkg.product.price === 'number'
      ? inferCurrencyCode(pkg.product.priceString)
      : null;
  return {
    identifier: pkg.product.identifier,
    packageType: pkg.packageType,
    priceString: pkg.product.priceString ?? '',
    currency,
    price: pkg.product.price ?? null,
    title: pkg.product.title ?? null,
    introPrice: pkg.product.introPrice ?? null,
    cachedAt: Date.now(),
  };
}

function inferCurrencyCode(displayPrice: string): string | null {
  if (displayPrice.includes('€')) return 'EUR';
  if (displayPrice.includes('£')) return 'GBP';
  if (displayPrice.includes('¥')) return 'JPY';
  if (displayPrice.includes('$')) return 'USD';
  return null;
}

/** Hard-coded USD catalog for first frame before StoreKit or disk cache answers. */
export function fallbackRawPackages(): RawPackage[] {
  const defs: { id: string; type: string; price: string; amount: number; intro: RawIntro | null }[] = [
    { id: PRODUCT_IDS.yearly, type: 'ANNUAL', price: FALLBACK_PRICE.yearly, amount: FALLBACK_AMOUNT.yearly, intro: INTRO_7_DAY },
    { id: PRODUCT_IDS.monthly, type: 'MONTHLY', price: FALLBACK_PRICE.monthly, amount: FALLBACK_AMOUNT.monthly, intro: INTRO_7_DAY },
    { id: PRODUCT_IDS.weekly, type: 'WEEKLY', price: FALLBACK_PRICE.weekly, amount: FALLBACK_AMOUNT.weekly, intro: INTRO_7_DAY },
    { id: PRODUCT_IDS.lifetime, type: 'LIFETIME', price: FALLBACK_PRICE.lifetime, amount: FALLBACK_AMOUNT.lifetime, intro: null },
  ];
  return defs.map((d) => ({
    identifier: d.type,
    packageType: d.type,
    product: {
      identifier: d.id,
      priceString: d.price,
      price: d.amount,
      introPrice: d.intro,
    },
  }));
}

/** Synchronous read for paywall first paint. */
export function getCatalogPackagesSync(): RawPackage[] {
  if (memory && memory.length > 0) return memory;
  return fallbackRawPackages();
}

export function setCatalogPackages(packages: readonly RawPackage[]): void {
  if (packages.length === 0) return;
  memory = [...packages];
  void writeJson(
    CATALOG_CACHE_STORAGE_KEY,
    packages.map(rawToRow),
  );
}

/** Warm memory from AsyncStorage (non-blocking for first paint). */
export async function hydrateCatalogCache(): Promise<RawPackage[] | null> {
  if (hydrated) return memory;
  hydrated = true;
  const rows = await readJson<CachedRow[]>(CATALOG_CACHE_STORAGE_KEY, []);
  const allowed = new Set<string>([...SUBSCRIPTION_SKUS, ...IN_APP_SKUS]);
  const valid = rows.filter((r) => allowed.has(r.identifier));
  if (valid.length === 0) return null;
  memory = valid.map(rowToRaw);
  return memory;
}

export function catalogHasLiveStoreData(): boolean {
  return memory !== null && memory.length > 0 && memory.some((p) => (p.product.priceString ?? '').trim().length > 0);
}