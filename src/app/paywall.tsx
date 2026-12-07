import { Redirect, router } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { BackHandler, View } from 'react-native';
import Purchases from 'react-native-purchases';
import { PaywallScreen } from '../components/Paywall';
import { appGate, usePaywallSession } from '../lib/gate';
import { useOnboarded } from '../lib/onboarding';
import { useOffer, usePro } from '../lib/purchases';
import { SCREENSHOT_MODE } from '../lib/screenshot';
import { NV } from '../sky/theme';

/** Shown after onboarding. Close enters the free sky for the rest of this session. */
export default function PostOnboardingPaywall() {
  const { isPro, ready, unconfigured } = usePro();
  const { loaded, onboarded } = useOnboarded();
  const { dismissed, dismiss } = usePaywallSession();
  const offer = useOffer();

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

  useEffect(() => {
    if (SCREENSHOT_MODE || unconfigured) return;
    Purchases.setAttributes({ paywall_source: 'onboarding' });
  }, [unconfigured]);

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
    />
  );
}
