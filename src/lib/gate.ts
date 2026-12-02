export type AppGate = 'loading' | 'onboarding' | 'paywall' | 'sky';

export type GateInput = {
  onboardedLoaded: boolean;
  purchasesReady: boolean;
  onboarded: boolean;
  isPro: boolean;
  /** False when RevenueCat has no key. There is no entitlement to enforce, so the sky stays reachable for development. */
  purchasesConfigured: boolean;
  /** Free-time store has been read. */
  freeLoaded: boolean;
  /** The first paywall after onboarding was closed with the close button. */
  introSeen: boolean;
  /** The 10 free minutes are used up. */
  freeExhausted: boolean;
};

/**
 * Where the app should be.
 * Not onboarded -> the intro.
 * Onboarded without Pro -> the paywall once (closable after 3 seconds), then the sky
 * in free mode until 10 minutes of sky time are used, then the paywall for good.
 * Pro -> the live sky.
 */
export function appGate(input: GateInput): AppGate {
  if (!input.onboardedLoaded || !input.purchasesReady) return 'loading';
  if (!input.onboarded) return 'onboarding';
  if (!input.purchasesConfigured || input.isPro) return 'sky';
  if (!input.freeLoaded) return 'loading';
  if (!input.introSeen || input.freeExhausted) return 'paywall';
  return 'sky';
}

/** The paywall can be closed only while free time is left. */
export const paywallDismissible = (input: Pick<GateInput, 'freeExhausted'>) => !input.freeExhausted;
