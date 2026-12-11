import { useEffect, useState } from 'react';
import { readJson, writeJson } from './storage';

/** Bump when onboarding length or flow changes. */
export const ONBOARDING_STORAGE_KEY = 'onboarded-v3';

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
    return () => {
      alive = false;
      listeners.delete(listener);
    };
  }, []);

  const complete = async () => {
    publish(true);
    await writeJson(ONBOARDING_STORAGE_KEY, true);
  };

  return { loaded, onboarded, complete };
}

export type OnboardingArt = 'sky' | 'find' | 'align' | 'plan' | 'night';

export const ONBOARDING_SLIDES = [
  {
    id: 'welcome',
    title: 'Point your phone at the sky',
    body: 'See live stars, constellations, planets, the Sun and Moon matched to where you aim.',
    kicker: 'Live sky',
    art: 'sky' as OnboardingArt,
  },
  {
    id: 'find',
    title: 'Find anything overhead',
    body: 'Search the catalogue and follow on-screen guides to planets, bright stars, and deep-sky objects.',
    kicker: 'Guide & search',
    art: 'find' as OnboardingArt,
  },
  {
    id: 'align',
    title: 'Lock the map to the real sky',
    body: 'Sky Align learns your heading and tilt so labels sit on the objects you are actually looking at.',
    kicker: 'Sky Align',
    art: 'align' as OnboardingArt,
  },
  {
    id: 'tonight',
    title: 'Plan what to see tonight',
    body: 'Rise and set times, ISS passes, and alignment nights for your location — with Pro.',
    kicker: 'Tonight',
    art: 'plan' as OnboardingArt,
  },
  {
    id: 'night',
    title: 'Night-vision friendly mode',
    body: 'A dim red HUD keeps your eyes dark-adapted while you read names and guides outdoors.',
    kicker: 'Outdoors',
    art: 'night' as OnboardingArt,
  },
  {
    id: 'camera',
    title: 'Optional camera backdrop',
    body: 'Blend the live star map with your camera view so the sky behind your phone stays visible.',
    kicker: 'Camera',
    art: 'sky' as OnboardingArt,
  },
  {
    id: 'depth',
    title: 'Deeper maps with Pro',
    body: 'Fainter stars, Messier objects, extended time travel, and richer object cards.',
    kicker: 'Stargaze Pro',
    art: 'find' as OnboardingArt,
  },
  {
    id: 'iss',
    title: 'Track the ISS and events',
    body: 'Pro adds satellite passes, shower peaks, and planet detail screens worth opening in the field.',
    kicker: 'Events',
    art: 'plan' as OnboardingArt,
  },
  {
    id: 'permissions',
    title: 'Permissions for the field',
    body: 'Location, motion, and camera are used only on your device to orient the map. You can change them anytime in Settings.',
    kicker: 'Ready',
    art: 'night' as OnboardingArt,
    permissions: true,
  },
] as const;

export const ONBOARDING_PERMISSIONS = [
  { name: 'Location', why: 'Works out which stars are above you' },
  { name: 'Motion', why: 'Matches the map to where you point' },
  { name: 'Camera', why: 'Optional: the live sky behind the map' },
] as const;