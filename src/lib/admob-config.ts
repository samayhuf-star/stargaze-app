/**
 * TEST - replace with real AdMob unit IDs before production release.
 * Publisher: pub-1744216572388334
 *
 * Remote Config keys (optional overrides): admob_banner_id, admob_interstitial_id,
 * admob_rewarded_id, admob_native_id, admob_app_open_id,
 * admob_fullscreen_cooldown_sec, admob_fullscreen_session_cap
 */
export const ADMOB_PUBLISHER_ID = 'pub-1744216572388334';

export const TEST_AD_UNIT_IDS = {
  banner: 'ca-app-pub-3940256099942544/6300978111',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  native: 'ca-app-pub-3940256099942544/2247696110',
  appOpen: 'ca-app-pub-3940256099942544/3419835294',
} as const;

export type AdFormat = keyof typeof TEST_AD_UNIT_IDS;

export const DEFAULT_AD_CAPS = {
  fullscreenCooldownMs: 3 * 60 * 1000,
  fullscreenSessionCap: 3,
} as const;