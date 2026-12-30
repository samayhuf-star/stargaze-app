import type { RawIntro, RawPackage } from './paywall';
import { IN_APP_SKUS, SUBSCRIPTION_SKUS } from './products';
import { readJson, writeJson } from './storage';

export const CATALOG_CACHE_STORAGE_KEY = 'iap-catalog-v2';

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

/** Synchronous read for paywall first paint. Empty until the store, or a saved store answer, is available. */
export function getCatalogPackagesSync(): RawPackage[] {
  return memory ?? [];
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
  const valid = rows.filter((r) => allowed.has(r.identifier) && r.priceString.trim().length > 0);
  // A live answer may have arrived while storage was being read. Never replace it with an old one.
  if (memory || valid.length === 0) return memory;
  memory = valid.map(rowToRaw);
  return memory;
}

export function catalogHasLiveStoreData(): boolean {
  return memory !== null && memory.length > 0 && memory.some((p) => (p.product.priceString ?? '').trim().length > 0);
}