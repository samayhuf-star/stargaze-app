import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { BackHandler, View } from 'react-native';
import { PaywallScreen } from '../components/Paywall';
import { logAnalyticsEvent } from '../lib/analytics';
import { appGate, usePaywallSession } from '../lib/gate';
import { ONBOARDING_SLIDES, useOnboarded } from '../lib/onboarding';
import { useOffer, usePro } from '../lib/purchases';
import type { PaywallPlacement } from '../lib/store-products';
import { NV } from '../sky/theme';

/** Shown after onboarding. Close enters the free sky for the rest of this session. */
export default function PostOnboardingPaywall() {
  const { isPro, ready, unconfigured } = usePro();
  const { loaded, onboarded } = useOnboarded();
  const { dismissed, dismiss } = usePaywallSession();
  const offer = useOffer();
  const { placement: placementParam, screen_index: screenIndexParam } = useLocalSearchParams<{
    placement?: string;
    screen_index?: string;
  }>();
  const loggedPlacement = useRef<string | null>(null);

  const placement: PaywallPlacement =
    placementParam === 'post_onboarding' ? 'post_onboarding' : 'first_launch';
  const screenIndex =
    screenIndexParam != null && screenIndexParam !== 'end'
      ? Number.parseInt(screenIndexParam, 10)
      : screenIndexParam === 'end'
        ? ONBOARDING_SLIDES.length
        : undefined;

  useEffect(() => {
    const key = `${placement}:${screenIndexParam ?? ''}`;
    if (loggedPlacement.current === key) return;
    loggedPlacement.current = key;
    void logAnalyticsEvent('paywall_view', {
      placement,
      screen_index: Number.isFinite(screenIndex as number) ? screenIndex : screenIndexParam,
    });
  }, [placement, screenIndex, screenIndexParam]);

  const leave = useCallback(() => {
    dismiss();
    router.replace('/');
  }, [dismiss]);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      leave();
      return true;
    });
    return () => sub.remove();
  }, [leave]);

  const gate = appGate({
    onboardedLoaded: loaded,
    purchasesReady: ready,
    onboarded,
    isPro,
    purchasesConfigured: !unconfigured,
    paywallDismissed: dismissed,
  });

  if (gate === 'loading') return <View style={{ flex: 1, backgroundColor: NV.bg }} />;
  if (gate === 'onboarding') return <Redirect href="/onboarding" />;
  if (gate === 'sky') return <Redirect href="/" />;

  return (
    <PaywallScreen
      packages={offer.packages}
      status={offer.status}
      eligibility={offer.eligibility}
      busy={offer.busy}
      onPurchase={offer.purchase}
      onRestore={offer.restore}
      onRetry={offer.retry}
      onDismiss={leave}
      placement={placement}
    />
  );
}