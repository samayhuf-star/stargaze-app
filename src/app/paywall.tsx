import { Redirect } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, View } from 'react-native';
import Purchases from 'react-native-purchases';
import { PaywallScreen } from '../components/Paywall';
import { markIntroPaywallSeen } from '../lib/freeTime';
import { useOffer, usePro } from '../lib/purchases';
import { useAppGate } from '../lib/useAppGate';
import { NV } from '../sky/theme';

/** Post-onboarding paywall. Closable after 3 seconds while free time is left; after the 10 free minutes it stays. */
export default function GatePaywall() {
  const { unconfigured } = usePro();
  const { gate, freeExhausted } = useAppGate();
  const offer = useOffer();

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (unconfigured) return;
    Purchases.setAttributes({ paywall_source: freeExhausted ? 'free_time_over' : 'onboarding' });
  }, [unconfigured, freeExhausted]);

  if (gate === 'loading') return <View style={{ flex: 1, backgroundColor: NV.bg }} />;
  if (gate === 'onboarding') return <Redirect href="/onboarding" />;
  if (gate === 'sky') return <Redirect href="/" />;

  return (
    <PaywallScreen
      packages={offer.packages}
      status={offer.status}
      eligibility={offer.eligibility}
      busy={offer.busy}
      dismissible={!freeExhausted}
      onDismiss={markIntroPaywallSeen}
      freeTimeOver={freeExhausted}
      onPurchase={offer.purchase}
      onRestore={offer.restore}
      onRetry={offer.retry}
    />
  );
}
