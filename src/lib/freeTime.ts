import { useEffect, useState } from 'react';
import { readJson, writeJson } from './storage';

/** Free users get this much sky time in total (all sessions added up). Then the paywall stays. */
export const FREE_LIMIT_SECONDS = 10 * 60;
/** The close button on the paywall appears after this delay. */
export const PAYWALL_CLOSE_DELAY_MS = 3000;

const USED_KEY = 'free-seconds-v1';
const INTRO_KEY = 'intro-paywall-seen-v1';

type State = { loaded: boolean; used: number; introSeen: boolean };
type Listener = (s: State) => void;

let state: State = { loaded: false, used: 0, introSeen: false };
let loading = false;
const listeners = new Set<Listener>();

function publish(next: State) {
  state = next;
  listeners.forEach((l) => l(state));
}

function load() {
  if (state.loaded || loading) return;
  loading = true;
  Promise.all([readJson<number>(USED_KEY, 0), readJson<boolean>(INTRO_KEY, false)]).then(([used, introSeen]) => {
    publish({ loaded: true, used: Number.isFinite(used) ? Math.max(0, used) : 0, introSeen: introSeen === true });
  });
}

export const freeSecondsLeft = (used: number) => Math.max(0, FREE_LIMIT_SECONDS - used);
export const freeTimeExhausted = (used: number) => used >= FREE_LIMIT_SECONDS;

/** Adds sky time for a free user. Called by the sky screen while it is open and in the foreground. */
export function addFreeSeconds(seconds: number) {
  if (!state.loaded || seconds <= 0) return;
  const used = Math.min(FREE_LIMIT_SECONDS, state.used + seconds);
  if (used === state.used) return;
  publish({ ...state, used });
  void writeJson(USED_KEY, used);
}

/** The first paywall after onboarding was closed. Later launches go straight to the sky until free time runs out. */
export function markIntroPaywallSeen() {
  if (state.introSeen) return;
  publish({ ...state, introSeen: true });
  void writeJson(INTRO_KEY, true);
}

export function useFreeTime(): State & { left: number; exhausted: boolean } {
  const [s, setS] = useState(state);
  useEffect(() => {
    listeners.add(setS);
    load();
    // Catch an update that landed between the first render and this subscription.
    void Promise.resolve().then(() => setS(state));
    return () => {
      listeners.delete(setS);
    };
  }, []);
  return { ...s, left: freeSecondsLeft(s.used), exhausted: freeTimeExhausted(s.used) };
}
