import { readJson, writeJson } from './storage';

/** Free actions before the usage-triggered paywall (config constant). */
export const PAYWALL_KEY_ACTION_THRESHOLD = 5;

const USAGE_COUNT_KEY = 'paywall-usage-actions-v1';
const LAST_SCHEDULED_KEY = 'paywall-last-scheduled-date-v1';
const POST_ONBOARDING_KEY = 'paywall-post-onboarding-pending-v1';

let sessionScheduledShown = false;
let postOnboardingPaywallPending = false;

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export function markPostOnboardingPaywallPending(): void {
  postOnboardingPaywallPending = true;
  void writeJson(POST_ONBOARDING_KEY, true);
}

export function clearPostOnboardingPaywallPending(): void {
  postOnboardingPaywallPending = false;
  void writeJson(POST_ONBOARDING_KEY, false);
}

export async function readPostOnboardingPaywallPending(): Promise<boolean> {
  const stored = await readJson<boolean>(POST_ONBOARDING_KEY, false);
  postOnboardingPaywallPending = stored;
  return stored;
}

export function isPostOnboardingPaywallPending(): boolean {
  return postOnboardingPaywallPending;
}

/** After any automatic paywall this session, do not show another scheduled one. */
export function markScheduledPaywallShownThisSession(): void {
  sessionScheduledShown = true;
}

export function wasScheduledPaywallShownThisSession(): boolean {
  return sessionScheduledShown;
}

export async function recordKeyAction(): Promise<number> {
  const current = await readJson<number>(USAGE_COUNT_KEY, 0);
  const next = current + 1;
  await writeJson(USAGE_COUNT_KEY, next);
  return next;
}

async function resetUsageCounter(): Promise<void> {
  await writeJson(USAGE_COUNT_KEY, 0);
}

async function markScheduledPromptedToday(): Promise<void> {
  await writeJson(LAST_SCHEDULED_KEY, todayUtc());
  await resetUsageCounter();
}

export type ScheduledPaywallReason = 'daily' | 'usage';

/**
 * Whether to show the daily/usage paywall (at most once per session).
 * Post-onboarding paywall is handled separately via {@link isPostOnboardingPaywallPending}.
 */
export async function evaluateScheduledPaywall(): Promise<ScheduledPaywallReason | null> {
  if (sessionScheduledShown) return null;
  const last = await readJson<string | null>(LAST_SCHEDULED_KEY, null);
  const usage = await readJson<number>(USAGE_COUNT_KEY, 0);
  const today = todayUtc();
  if (last !== today) return 'daily';
  if (usage >= PAYWALL_KEY_ACTION_THRESHOLD) return 'usage';
  return null;
}

export async function commitScheduledPaywallShown(): Promise<void> {
  markScheduledPaywallShownThisSession();
  await markScheduledPromptedToday();
}