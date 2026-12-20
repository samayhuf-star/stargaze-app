/**
 * Android-only RevenueCat SDK adapter (Google Play + Amazon Appstore; Samsung/Huawei stay AdMob-only).
 * iOS never loads or invokes this module — iOS keeps its existing expo-iap path 100% untouched.
 */
import type { CustomerInfo, PurchasesPackage } from 'react-native-purchases';
import { PRODUCT_IDS } from './products';
import type { RawPackage } from './paywall';

export type AndroidStore = 'play' | 'amazon' | 'samsung' | 'huawei';

export const RC_ENTITLEMENT_ID = 'pro';
const RC_ANDROID_KEY = process.env.EXPO_PUBLIC_RC_ANDROID_KEY || 'goog_SsTyyBVVjniZIrZksMKieAlGEhB';
const RC_AMAZON_KEY = process.env.EXPO_PUBLIC_RC_AMAZON_KEY || 'amzn_nlNhhkqWJZQzMMcWucKYZOXClqZ';

export function getAndroidStore(): AndroidStore {
  const raw = (process.env.EXPO_PUBLIC_STORE ?? '').trim().toLowerCase();
  if (raw === 'amazon' || process.env.EXPO_PUBLIC_USE_AMAZON === 'true') return 'amazon';
  if (raw === 'samsung') return 'samsung';
  if (raw === 'huawei') return 'huawei';
  return 'play';
}

export function isAndroidStoreBillingSupported(): boolean {
  const store = getAndroidStore();
  return store === 'play' || store === 'amazon';
}

export function getAndroidManageSubscriptionsUrl(): string {
  if (getAndroidStore() === 'amazon') {
    return 'https://www.amazon.com/gp/mas/your-account/myapps';
  }
  return 'https://play.google.com/store/account/subscriptions?package=com.samay.stargaze';
}

let configured = false;
let packagesBySku: Record<string, PurchasesPackage> = {};

function skuAndTypeForRcPackage(pkg: PurchasesPackage): { sku: string; pkgType: string } | null {
  const id = (pkg.identifier || '').toLowerCase();
  const pt = String(pkg.packageType || '').toUpperCase();
  const baseProd = (pkg.product?.identifier || '').split(':')[0].toLowerCase();
  if (id === '$rc_weekly' || pt === 'WEEKLY' || baseProd === PRODUCT_IDS.weekly) {
    return { sku: PRODUCT_IDS.weekly, pkgType: 'WEEKLY' };
  }
  if (id === '$rc_monthly' || pt === 'MONTHLY' || baseProd === PRODUCT_IDS.monthly) {
    return { sku: PRODUCT_IDS.monthly, pkgType: 'MONTHLY' };
  }
  if (id === '$rc_annual' || pt === 'ANNUAL' || baseProd === PRODUCT_IDS.yearly) {
    return { sku: PRODUCT_IDS.yearly, pkgType: 'ANNUAL' };
  }
  if (id === '$rc_lifetime' || pt === 'LIFETIME' || baseProd === PRODUCT_IDS.lifetime) {
    return { sku: PRODUCT_IDS.lifetime, pkgType: 'LIFETIME' };
  }
  return null;
}

function hasEntitlement(info: CustomerInfo | null | undefined): boolean {
  return Boolean(info?.entitlements?.active?.[RC_ENTITLEMENT_ID]);
}

function loadPurchases(): typeof import('react-native-purchases') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('react-native-purchases');
}

export async function configureAndroidRevenueCat(onPro: (pro: boolean) => void): Promise<boolean> {
  if (!isAndroidStoreBillingSupported()) {
    onPro(false);
    return false;
  }
  if (configured) return true;
  const store = getAndroidStore();
  const apiKey = store === 'amazon' ? RC_AMAZON_KEY : RC_ANDROID_KEY;
  if (!apiKey) return false;
  const { default: Purchases, LOG_LEVEL } = loadPurchases();
  if (__DEV__) {
    try { void Purchases.setLogLevel(LOG_LEVEL.DEBUG); } catch { /* ignore */ }
  }
  Purchases.configure(store === 'amazon' ? { apiKey, useAmazon: true } : { apiKey });
  configured = true;
  Purchases.addCustomerInfoUpdateListener((info: CustomerInfo) => {
    onPro(hasEntitlement(info));
  });
  return true;
}

export async function fetchAndroidPackages(): Promise<RawPackage[]> {
  if (!isAndroidStoreBillingSupported() || !configured) return [];
  const { default: Purchases } = loadPurchases();
  const offerings = await Purchases.getOfferings();
  const avail = offerings.current?.availablePackages ?? [];
  const nextMap: Record<string, PurchasesPackage> = {};
  const bySku = new Map<string, RawPackage>();

  for (const pkg of avail) {
    const match = skuAndTypeForRcPackage(pkg);
    if (!match) continue;
    nextMap[match.sku] = pkg;
    const intro = pkg.product?.introPrice;
    const hasFreeTrial = Boolean(intro && intro.price === 0);
    bySku.set(match.sku, {
      identifier: match.pkgType,
      packageType: match.pkgType,
      product: {
        identifier: match.sku,
        priceString: pkg.product?.priceString || '',
        price: typeof pkg.product?.price === 'number' ? pkg.product.price : null,
        title: pkg.product?.title || match.sku,
        introPrice: hasFreeTrial
          ? {
              price: 0,
              periodNumberOfUnits: intro?.periodNumberOfUnits ?? 7,
              periodUnit: String(intro?.periodUnit ?? 'DAY'),
            }
          : null,
      },
    });
  }
  packagesBySku = nextMap;
  const ordered: RawPackage[] = [];
  for (const sku of [PRODUCT_IDS.weekly, PRODUCT_IDS.monthly, PRODUCT_IDS.yearly, PRODUCT_IDS.lifetime]) {
    const row = bySku.get(sku);
    if (row) ordered.push(row);
  }
  return ordered;
}

export async function checkAndroidPro(): Promise<boolean> {
  if (!isAndroidStoreBillingSupported() || !configured) return false;
  const { default: Purchases } = loadPurchases();
  const info = await Purchases.getCustomerInfo();
  return hasEntitlement(info);
}

export async function purchaseAndroidPackage(
  sku: string,
): Promise<'purchased' | 'cancelled' | 'unavailable'> {
  if (!isAndroidStoreBillingSupported() || !configured) return 'unavailable';
  if (!packagesBySku[sku]) {
    try { await fetchAndroidPackages(); } catch { /* ignore */ }
  }
  const pkg = packagesBySku[sku];
  if (!pkg) return 'unavailable';
  const { default: Purchases, PURCHASES_ERROR_CODE } = loadPurchases();
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    return hasEntitlement(customerInfo) ? 'purchased' : 'unavailable';
  } catch (err: unknown) {
    const e = err as { userCancelled?: boolean; code?: string };
    if (e?.userCancelled || e?.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) {
      return 'cancelled';
    }
    return 'unavailable';
  }
}

export async function restoreAndroidPurchases(): Promise<boolean> {
  if (!isAndroidStoreBillingSupported() || !configured) return false;
  const { default: Purchases } = loadPurchases();
  const info = await Purchases.restorePurchases();
  return hasEntitlement(info);
}
