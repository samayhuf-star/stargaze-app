import { useEffect, useState } from 'react';

export type AppGate = 'loading' | 'onboarding' | 'paywall' | 'sky';

export type GateInput = {
  onboardedLoaded: boolean;
  purchasesReady: boolean;
  onboarded: boolean;
  isPro: boolean;
  /** False when RevenueCat has no key. There is no entitlement to enforce, so the sky stays reachable for development. */
  purchasesConfigured: boolean;
  /** True after Close on the paywall during this app session. */
  paywallDismissed: boolean;
};

/**
 * Where the app should be.
 * Not onboarded -> the 3-slide intro.
 * Onboarded without Pro, until Close this session -> the paywall.
 * Onboarded with Pro, or after Close -> the live sky.
 */
export function appGate(input: GateInput): AppGate {
  if (!input.onboardedLoaded || !input.purchasesReady) return 'loading';
  if (!input.onboarded) return 'onboarding';
  if (input.purchasesConfigured && !input.isPro && !input.paywallDismissed) return 'paywall';
  return 'sky';
}

let sessionDismissed = false;
const dismissListeners = new Set<() => void>();

/** Lets the free sky open after Close. A new app launch shows the paywall again. */
export function dismissPaywallForSession(): void {
  if (sessionDismissed) return;
  sessionDismissed = true;
  dismissListeners.forEach((listener) => listener());
}

export function usePaywallSession(): { dismissed: boolean; dismiss: () => void } {
  const [dismissed, setDismissed] = useState(sessionDismissed);
  useEffect(() => {
    const listener = () => setDismissed(sessionDismissed);
    dismissListeners.add(listener);
    return () => {
      dismissListeners.delete(listener);
    };
  }, []);
  return { dismissed, dismiss: dismissPaywallForSession };
}
