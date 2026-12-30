/** Pure purchase helpers, kept free of native imports so they can be tested. */

export const STORE_TIMEOUT_MS = 15_000;

/** True only when the user dismissed the store sheet. `user-error` is a real failure. */
export function isUserCancelled(error: unknown): boolean {
  const code = String((error as { code?: unknown } | null)?.code ?? '').toLowerCase();
  return code.includes('cancel');
}

/** Ask to Buy and bank approval: the purchase is waiting, not failed. */
export function isPendingApproval(error: unknown): boolean {
  const code = String((error as { code?: unknown } | null)?.code ?? '').toLowerCase();
  return code === 'pending' || code === 'deferred-payment';
}

export function isAlreadyOwned(error: unknown): boolean {
  return String((error as { code?: unknown } | null)?.code ?? '').toLowerCase() === 'already-owned';
}

type OwnedPurchase = {
  productId: string;
  purchaseState?: string | null;
  expirationDateIOS?: number | null;
  revocationDateIOS?: number | null;
};

/** For purchases the store lists as active. It keeps a plan active in a billing grace period, past its expiry date. */
export function isOwned(purchase: OwnedPurchase, skus: readonly string[]): boolean {
  return skus.includes(purchase.productId) && purchase.purchaseState !== 'pending' && !purchase.revocationDateIOS;
}

/** For one incoming transaction, which may be an old one replayed: it must also not be expired. */
export function grantsPro(purchase: OwnedPurchase, skus: readonly string[], now = Date.now()): boolean {
  return isOwned(purchase, skus) && !(purchase.expirationDateIOS && purchase.expirationDateIOS <= now);
}

export function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('store timed out')), ms);
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

type StoreDeps = {
  connected: boolean;
  reconnect: () => Promise<boolean>;
  /** Ask the store for one product and return the ids it knows. */
  lookup: (sku: string) => Promise<readonly string[]>;
  timeoutMs?: number;
};

/**
 * A purchase may start only after the store has connected and returned that exact product.
 * The paywall paints cached prices first, so a visible price is not proof that it can be bought.
 */
export async function storeCanSell(sku: string, deps: StoreDeps): Promise<boolean> {
  const ms = deps.timeoutMs ?? STORE_TIMEOUT_MS;
  try {
    if (!deps.connected && !(await withTimeout(deps.reconnect(), ms))) return false;
    const ids = await withTimeout(deps.lookup(sku), ms);
    return ids.includes(sku);
  } catch {
    return false;
  }
}
