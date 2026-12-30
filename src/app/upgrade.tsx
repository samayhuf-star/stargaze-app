import { useEffect } from 'react';
import { PaywallScreen } from '../components/Paywall';
import { usePro } from '../lib/purchases';

/**
 * The paywall opened from inside the app. It is a route, not a React Native Modal, because iOS cannot
 * present a root-level Modal while a modal route (Planet, Alignments, Tonight) is already on screen.
 */
export default function Upgrade() {
  const { offer, paywallSource, closePaywall } = usePro();

  // Leaving any other way, such as the Android back button, still ends the request.
  useEffect(() => () => closePaywall(false, true), [closePaywall]);

  return (
    <PaywallScreen
      packages={offer.packages}
      status={offer.status}
      eligibility={offer.eligibility}
      busy={offer.busy}
      onPurchase={offer.purchase}
      onRestore={offer.restore}
      onRetry={offer.retry}
      onDismiss={() => closePaywall(false)}
      analyticsSource={paywallSource}
    />
  );
}
