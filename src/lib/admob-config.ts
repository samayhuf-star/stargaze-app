import { Platform } from 'react-native';
import { STORE_AD_UNIT_IDS } from './admob-units';

/**
 * Stargaze production AdMob. Production units live in admob-units(.android).ts, so each store build carries only its own ids. __DEV__ always uses Google sample test units.
 *
 * Remote Config keys (optional overrides): admob_banner_id, admob_interstitial_id,
 * admob_rewarded_id, admob_native_id, admob_app_open_id,
 * admob_fullscreen_cooldown_sec, admob_fullscreen_session_cap
 */
export const ADMOB_PUBLISHER_ID = 'pub-1744216572388334';

export const ADMOB_IOS_APP_ID = 'ca-app-pub-1744216572388334~8349746692';

/** Google sample units — used in __DEV__ on every platform. */
export const GOOGLE_TEST_AD_UNIT_IDS = {
  banner: 'ca-app-pub-3940256099942544/6300978111',
  interstitial: 'ca-app-pub-3940256099942544/1033173712',
  rewarded: 'ca-app-pub-3940256099942544/5224354917',
  native: 'ca-app-pub-3940256099942544/2247696110',
  appOpen: 'ca-app-pub-3940256099942544/3419835294',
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
  if (Platform.OS !== 'web') return { ...STORE_AD_UNIT_IDS };
  return { ...GOOGLE_TEST_AD_UNIT_IDS };
}