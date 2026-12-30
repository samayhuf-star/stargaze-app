import { useEffect, useState } from 'react';
import { readJson, writeJson } from './storage';

/** New key so testers who finished onboarded-v2 see the expanded flow once. */
export const ONBOARDING_STORAGE_KEY = 'onboarded-v3';

export type InterestId = 'stars' | 'planets' | 'constellations' | 'iss';
export type ExperienceLevel = 'new' | 'casual' | 'advanced';

export type OnboardingProfile = {
  interests: InterestId[];
  experience: ExperienceLevel;
};

export const ONBOARDING_PROFILE_KEY = 'onboarding-profile-v1';

type Listener = (value: boolean) => void;

let cached: boolean | null = null;
const listeners = new Set<Listener>();

function publish(value: boolean) {
  cached = value;
  listeners.forEach((listener) => listener(value));
}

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

export async function saveOnboardingProfile(profile: OnboardingProfile): Promise<void> {
  await writeJson(ONBOARDING_PROFILE_KEY, profile);
}

export async function readOnboardingProfile(): Promise<OnboardingProfile | null> {
  return readJson<OnboardingProfile | null>(ONBOARDING_PROFILE_KEY, null);
}

export type OnboardingStep =
  | { id: 'welcome'; title: string; body: string }
  | { id: 'interests'; title: string; body: string }
  | { id: 'experience'; title: string; body: string }
  | { id: 'value_ar'; title: string; body: string }
  | { id: 'value_guide'; title: string; body: string }
  | { id: 'value_night'; title: string; body: string }
  | { id: 'location'; title: string; body: string }
  | { id: 'sensors'; title: string; body: string }
  | { id: 'notifications'; title: string; body: string };

export const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: 'welcome',
    title: 'Your pocket planetarium',
    body: 'Stargaze Lite maps the real sky to your phone so you can identify stars, planets, and constellations in seconds.',
  },
  {
    id: 'interests',
    title: 'What do you want to spot first?',
    body: 'Pick a few topics. You can explore everything else too.',
  },
  {
    id: 'experience',
    title: 'How familiar is the night sky?',
    body: 'We will match tips and labels to your comfort level under the stars.',
  },
  {
    id: 'value_ar',
    title: 'AR-style sky matching',
    body: 'Tilt and pan to line up the map with the real sky. Fainter objects stay visible when you upgrade to Pro.',
  },
  {
    id: 'value_guide',
    title: 'Guided find & Tonight',
    body: 'Search any object, follow arrows, and open the Tonight planner for rise and set times. The planner and ISS flyovers are part of Pro.',
  },
  {
    id: 'value_night',
    title: 'Built for dark skies',
    body: 'Night-vision red mode keeps your eyes adapted while labels stay readable outdoors.',
  },
  {
    id: 'location',
    title: 'Accurate sky for where you stand',
    body: 'Location is used on device to calculate which stars are above your horizon. We never sell your location.',
  },
  {
    id: 'sensors',
    title: 'Camera & motion for live AR',
    body: 'Motion aligns the map to where you point. Camera optionally shows the live sky behind the star chart.',
  },
  {
    id: 'notifications',
    title: 'Helpful sky alerts',
    body: 'If you allow notifications, Stargaze can send a short note when the sky is worth a look. You can turn them off in Settings.',
  },
];

export const INTEREST_OPTIONS: { id: InterestId; label: string; hint: string }[] = [
  { id: 'stars', label: 'Bright stars', hint: 'Learn the seasonal sky' },
  { id: 'planets', label: 'Planets', hint: 'Follow Mars, Jupiter, and friends' },
  { id: 'constellations', label: 'Constellations', hint: 'Orion, Ursa Major, and more' },
  { id: 'iss', label: 'ISS passes', hint: 'Catch flyovers overhead' },
];

export const EXPERIENCE_OPTIONS: { id: ExperienceLevel; label: string; detail: string }[] = [
  { id: 'new', label: 'Just getting started', detail: 'Simple labels and gentle prompts' },
  { id: 'casual', label: 'Weekend stargazer', detail: 'Balanced detail for quick sessions' },
  { id: 'advanced', label: 'Experienced observer', detail: 'Deeper catalogs and precision tools' },
];

export const ONBOARDING_PERMISSIONS = [
  { name: 'Location', why: 'Works out which stars are above you' },
  { name: 'Motion', why: 'Matches the map to where you point' },
  { name: 'Camera', why: 'Optional: the live sky behind the map' },
] as const;