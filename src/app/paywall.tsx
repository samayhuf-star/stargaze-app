import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, View } from 'react-native';
import Purchases from 'react-native-purchases';
import { PaywallScreen } from '../components/Paywall';
import { appGate } from '../lib/gate';
import { useOnboarded } from '../lib/onboarding';
import { useOffer, usePro } from '../lib/purchases';
import { NV } from '../sky/theme';

/** Post-onboarding gate. Purchase, trial, or a successful restore is the only way into the sky. */
export default function HardPaywall() {
  const { isPro, ready, unconfigured } = usePro();
  const { loaded, onboarded } = useOnboarded();
  const offer = useOffer();

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (unconfigured) return;
    Purchases.setAttributes({ paywall_source: 'onboarding' });
  }, [unconfigured]);

  const gate = appGate({
    onboardedLoaded: loaded,
    purchasesReady: ready,
    onboarded,
    isPro,
    purchasesConfigured: !unconfigured,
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
      dismissible={false}
      onPurchase={offer.purchase}
      onRestore={offer.restore}
      onRetry={offer.retry}
    />
  );
}
