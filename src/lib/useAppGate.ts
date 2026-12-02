import { appGate, type AppGate } from './gate';
import { useFreeTime } from './freeTime';
import { useOnboarded } from './onboarding';
import { usePro } from './purchases';

/** Current gate from purchases, onboarding and the free-time store. */
export function useAppGate(): { gate: AppGate; freeExhausted: boolean } {
  const { isPro, ready, unconfigured } = usePro();
  const { loaded, onboarded } = useOnboarded();
  const free = useFreeTime();
  const gate = appGate({
    onboardedLoaded: loaded,
    purchasesReady: ready,
    onboarded,
    isPro,
    purchasesConfigured: !unconfigured,
    freeLoaded: free.loaded,
    introSeen: free.introSeen,
    freeExhausted: free.exhausted,
  });
  return { gate, freeExhausted: free.exhausted };
}
