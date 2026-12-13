import { Platform } from 'react-native';

type Params = Record<string, string | number | boolean>;

let ready = false;
let logFn: ((name: string, params?: Params) => Promise<void>) | null = null;

/** Firebase Analytics when GoogleService-Info.plist / google-services.json are present; otherwise no-op. */
export async function initAnalytics(): Promise<void> {
  if (ready || Platform.OS === 'web') {
    ready = true;
    return;
  }
  try {
    const { getAnalytics, logEvent } = await import('@react-native-firebase/analytics');
    const analytics = getAnalytics();
    logFn = async (name, params) => {
      await logEvent(analytics, name as never, params as never);
    };
  } catch (error) {
    if (__DEV__) console.warn('Analytics init skipped (missing Firebase config?)', error);
    logFn = null;
  } finally {
    ready = true;
  }
}

export function logAnalyticsEvent(name: string, params?: Params): void {
  if (!ready) return;
  void logFn?.(name, params).catch(() => {});
}

export function logOnboardingStep(step: number): void {
  logAnalyticsEvent(`onboarding_step_${step}`);
}

export function logOnboardingComplete(): void {
  logAnalyticsEvent('onboarding_complete');
}

export function logPaywallShown(source: string, loadMs?: number): void {
  logAnalyticsEvent('paywall_shown', loadMs != null ? { source, load_ms: Math.round(loadMs) } : { source });
}

export function logPurchaseStarted(productId: string): void {
  logAnalyticsEvent('purchase_started', { product_id: productId });
}

export function logPurchaseCompleted(productId: string): void {
  logAnalyticsEvent('purchase_completed', { product_id: productId });
}