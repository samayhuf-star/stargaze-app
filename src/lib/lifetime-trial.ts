import * as SecureStore from 'expo-secure-store';
import { STORE_PRODUCT_IDS } from './store-products';

export const LIFETIME_TRIAL_DAYS = 7;

/** Survives reinstall on iOS when Keychain item persists for the same bundle id. */
const TRIAL_START_KEY = 'stargaze.lifetimeTrialStartIso';

function daysSince(iso: string): number {
  const started = Date.parse(iso);
  if (!Number.isFinite(started)) return Number.POSITIVE_INFINITY;
  return (Date.now() - started) / (1000 * 60 * 60 * 24);
}

export async function readLifetimeTrialStart(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync(TRIAL_START_KEY);
  } catch {
    return null;
  }
}

export async function startLifetimeAppTrial(): Promise<void> {
  const iso = new Date().toISOString();
  await SecureStore.setItemAsync(TRIAL_START_KEY, iso, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function isLifetimeAppTrialActive(): Promise<boolean> {
  const iso = await readLifetimeTrialStart();
  if (!iso) return false;
  return daysSince(iso) < LIFETIME_TRIAL_DAYS;
}

/** Trial was started and the 7-day window has ended (user must purchase lifetime). */
export async function isLifetimeAppTrialExpired(): Promise<boolean> {
  const iso = await readLifetimeTrialStart();
  if (!iso) return false;
  return daysSince(iso) >= LIFETIME_TRIAL_DAYS;
}

/** True when the user has never started the app-side lifetime trial. */
export async function canStartLifetimeAppTrial(): Promise<boolean> {
  const iso = await readLifetimeTrialStart();
  return iso === null;
}

export const LIFETIME_TRIAL_PRODUCT_ID = STORE_PRODUCT_IDS.lifetime;