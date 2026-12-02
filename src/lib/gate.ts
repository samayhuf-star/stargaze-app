export type AppGate = 'loading' | 'onboarding' | 'paywall' | 'sky';

export type GateInput = {
  onboardedLoaded: boolean;
  purchasesReady: boolean;
  onboarded: boolean;
  isPro: boolean;
  /** False when RevenueCat has no key. There is no entitlement to enforce, so the sky stays reachable for development. */
  purchasesConfigured: boolean;
};

/**
 * Where the app should be.
 * Not onboarded -> the 3-slide intro.
 * Onboarded without Pro -> the hard paywall.
 * Onboarded with Pro -> the live sky.
 */
export function appGate(input: GateInput): AppGate {
  if (!input.onboardedLoaded || !input.purchasesReady) return 'loading';
  if (!input.onboarded) return 'onboarding';
  if (input.purchasesConfigured && !input.isPro) return 'paywall';
  return 'sky';
}
