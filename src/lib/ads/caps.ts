import { readJson, writeJson } from '../storage';

/** Set when onboarding finishes; until then, skip app-open ads. */
const APP_OPEN_ELIGIBLE_KEY = 'app-open-ads-eligible';
const REWARD_UNLOCK_KEY = 'rewarded-pro-unlock-until';
let fullscreenShownThisSession = 0;
let lastFullscreenAt = 0;
let lastPaywallInteractionAt = 0;
let lastPurchasePromptAt = 0;

export function notePaywallShown(): void {
  lastPaywallInteractionAt = Date.now();
}

export function notePurchasePrompt(): void {
  lastPurchasePromptAt = Date.now();
}

export function recordFullscreenShown(): void {
  fullscreenShownThisSession += 1;
  lastFullscreenAt = Date.now();
}

export function resetAdSessionCaps(): void {
  fullscreenShownThisSession = 0;
}

export function canShowFullscreenAd(cooldownMs: number, sessionCap: number, graceMs = 45_000): boolean {
  const now = Date.now();
  if (now - lastPaywallInteractionAt < graceMs) return false;
  if (now - lastPurchasePromptAt < graceMs) return false;
  if (fullscreenShownThisSession >= sessionCap) return false;
  if (lastFullscreenAt > 0 && now - lastFullscreenAt < cooldownMs) return false;
  return true;
}

export async function enableAppOpenAds(): Promise<void> {
  await writeJson(APP_OPEN_ELIGIBLE_KEY, true);
}

export async function appOpenAdsEligible(): Promise<boolean> {
  return readJson<boolean>(APP_OPEN_ELIGIBLE_KEY, false);
}

export async function setRewardedUnlockHours(hours: number): Promise<void> {
  await writeJson(REWARD_UNLOCK_KEY, Date.now() + hours * 60 * 60 * 1000);
}

export async function rewardedUnlockActive(): Promise<boolean> {
  const until = await readJson<number>(REWARD_UNLOCK_KEY, 0);
  return until > Date.now();
}