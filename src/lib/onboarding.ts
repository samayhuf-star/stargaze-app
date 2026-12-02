/** New key so testers who finished onboarded-v1 on build 10 see this flow once. Favourites and purchases are stored separately. */
export const ONBOARDING_STORAGE_KEY = 'onboarded-v2';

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
