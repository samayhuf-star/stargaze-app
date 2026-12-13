import { Platform } from 'react-native';

/**
 * Stargaze production AdMob (iOS + Android). __DEV__ always uses Google sample test units.
 *
 * Remote Config keys (optional overrides): admob_banner_id, admob_interstitial_id,
 * admob_rewarded_id, admob_native_id, admob_app_open_id,
 * admob_fullscreen_cooldown_sec, admob_fullscreen_session_cap
 */
export const ADMOB_PUBLISHER_ID = 'pub-1744216572388334';

export const ADMOB_IOS_APP_ID = 'ca-app-pub-1744216572388334~8349746692';
export const ADMOB_ANDROID_APP_ID = 'ca-app-pub-1744216572388334~2550856614';

const UNIT_PREFIX = 'ca-app-pub-1744216572388334';

/** Google sample units — used in __DEV__ on every platform. */
export const GOOGLE_TEST_AD_UNIT_IDS = {
  banner: 'ca-app-pub-3940256099942544/6300978111',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  native: 'ca-app-pub-3940256099942544/2247696110',
  appOpen: 'ca-app-pub-3940256099942544/3419835294',
} as const;

/** Stargaze iOS production ad units (release builds only). */
export const IOS_PRODUCTION_AD_UNIT_IDS = {
  banner: `${UNIT_PREFIX}/4218929991`,
  interstitial: `${UNIT_PREFIX}/9279684984`,
  rewarded: `${UNIT_PREFIX}/5433753405`,
  native: `${UNIT_PREFIX}/3616294763`,
  appOpen: `${UNIT_PREFIX}/5952628153`,
} as const;

/** Stargaze Android production ad units (release builds only). */
export const ANDROID_PRODUCTION_AD_UNIT_IDS = {
  banner: `${UNIT_PREFIX}/9942261478`,
  interstitial: `${UNIT_PREFIX}/7035675343`,
  rewarded: `${UNIT_PREFIX}/2554815336`,
  native: `${UNIT_PREFIX}/8385726514`,
  appOpen: `${UNIT_PREFIX}/7072644849`,
} as const;

/** @deprecated Use GOOGLE_TEST_AD_UNIT_IDS */
export const TEST_AD_UNIT_IDS = GOOGLE_TEST_AD_UNIT_IDS;

export type AdFormat = keyof typeof GOOGLE_TEST_AD_UNIT_IDS;

export const DEFAULT_AD_CAPS = {
  fullscreenCooldownMs: 3 * 60 * 1000,
  fullscreenSessionCap: 3,
} as const;

/** Baseline units before Remote Config; respects __DEV__ and platform. */
export function resolvedDefaultAdUnitIds(): Record<AdFormat, string> {
  if (__DEV__) return { ...GOOGLE_TEST_AD_UNIT_IDS };
  if (Platform.OS === 'android') return { ...ANDROID_PRODUCTION_AD_UNIT_IDS };
  if (Platform.OS === 'ios') return { ...IOS_PRODUCTION_AD_UNIT_IDS };
  return { ...GOOGLE_TEST_AD_UNIT_IDS };
}