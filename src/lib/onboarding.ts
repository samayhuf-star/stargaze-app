import { useEffect, useState } from 'react';
import { getShot, SCREENSHOT_MODE, subscribeShot } from './screenshot';
import { readJson, writeJson } from './storage';

/** New key so testers who finished onboarded-v1 on build 10 see this flow once. Favourites and purchases are stored separately. */
export const ONBOARDING_STORAGE_KEY = 'onboarded-v2';

type Listener = (value: boolean) => void;

/** null until AsyncStorage has been read this session. */
let cached: boolean | null = null;
const listeners = new Set<Listener>();

function publish(value: boolean) {
  cached = value;
  listeners.forEach((listener) => listener(value));
}

/** Shared onboarding flag so a route guard updates in the same turn the intro is finished. */
export function useOnboarded(): { loaded: boolean; onboarded: boolean; complete: () => Promise<void> } {
  const [onboarded, setOnboarded] = useState(() => cached === true);
  const [loaded, setLoaded] = useState(() => cached !== null);
  const [shot, setCurrentShot] = useState(getShot);

  useEffect(() => {
    let alive = true;
    const listener: Listener = (value) => {
      if (!alive) return;
      setOnboarded(value);
      setLoaded(true);
    };
    listeners.add(listener);
    if (cached === null) {
      readJson<boolean>(ONBOARDING_STORAGE_KEY, false).then((value) => {
        if (alive && cached === null) publish(value);
      });
    }
    const unsubShot = SCREENSHOT_MODE ? subscribeShot(() => setCurrentShot(getShot())) : undefined;
    return () => {
      alive = false;
      listeners.delete(listener);
      unsubShot?.();
    };
  }, []);

  if (SCREENSHOT_MODE) {
    return { loaded: true, onboarded: shot !== 'onboarding', complete: async () => {} };
  }

  const complete = async () => {
    publish(true);
    await writeJson(ONBOARDING_STORAGE_KEY, true);
  };

  return { loaded, onboarded, complete };
}

export const ONBOARDING_SLIDES = [
  {
    id: 'sky',
    title: 'Point your phone at the sky',
    body: 'Instant live star, planet and constellation identification, in real time.',
  },
  {
    id: 'guide',
    title: 'Interactive Sky Guide & Search',
    body: "Find planets, constellations and deep-sky objects with guided direction arrows and tonight's best viewing highlights.",
  },
  {
    id: 'night',
    title: 'Night-Vision Friendly Viewing',
    body: 'A dark-adapted sky mode for outdoor viewing, so the screen does not wash out your night vision.',
  },
] as const;

export const ONBOARDING_PERMISSIONS = [
  { name: 'Location', why: 'Works out which stars are above you' },
  { name: 'Motion', why: 'Matches the map to where you point' },
  { name: 'Camera', why: 'Optional: the live sky behind the map' },
] as const;
