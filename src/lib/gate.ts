import { useEffect, useState } from 'react';
import { isPostOnboardingPaywallPending, readPostOnboardingPaywallPending } from './paywall-schedule';

export type AppGate = 'loading' | 'onboarding' | 'paywall' | 'sky';

export type GateInput = {
  onboardedLoaded: boolean;
  purchasesReady: boolean;
  onboarded: boolean;
  isPro: boolean;
  /** False when StoreKit is unavailable on this platform (non-iOS). */
  purchasesConfigured: boolean;
  /** First paywall immediately after onboarding completes. */
  postOnboardingPaywallPending: boolean;
};

/**
 * Routing guard: onboarding, mandatory post-onboarding paywall, then sky.
 * Daily/usage paywalls are shown from the sky screen (modal), not via this gate.
 */
export function appGate(input: GateInput): AppGate {
  if (!input.onboardedLoaded || !input.purchasesReady) return 'loading';
  if (!input.onboarded) return 'onboarding';
  if (input.purchasesConfigured && !input.isPro && input.postOnboardingPaywallPending) return 'paywall';
  return 'sky';
}

/** Sync hook for components that need reactive post-onboarding paywall state. */
export function usePostOnboardingPaywallPending(): boolean {
  const [pending, setPending] = useState(() => isPostOnboardingPaywallPending());
  useEffect(() => {
    let alive = true;
    void readPostOnboardingPaywallPending().then((value) => {
      if (alive) setPending(value);
    });
    const id = setInterval(() => setPending(isPostOnboardingPaywallPending()), 250);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, []);
  return pending;
}