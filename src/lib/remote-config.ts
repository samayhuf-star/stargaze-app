import { Platform } from 'react-native';
import { DEFAULT_AD_CAPS, resolvedDefaultAdUnitIds, type AdFormat } from './admob-config';

export type AdRemoteConfig = {
  units: Record<AdFormat, string>;
  fullscreenCooldownMs: number;
  fullscreenSessionCap: number;
};

let cached: AdRemoteConfig | null = null;

function defaults(): AdRemoteConfig {
  return {
    units: { ...resolvedDefaultAdUnitIds() },
    fullscreenCooldownMs: DEFAULT_AD_CAPS.fullscreenCooldownMs,
    fullscreenSessionCap: DEFAULT_AD_CAPS.fullscreenSessionCap,
  };
}

/** Loads AdMob unit IDs and caps from Firebase Remote Config when available. */
export async function loadAdRemoteConfig(): Promise<AdRemoteConfig> {
  if (cached) return cached;
  const base = defaults();
  if (Platform.OS === 'web') {
    cached = base;
    return base;
  }
  try {
    const { fetchAndActivate, getNumber, getRemoteConfig, getString } = await import('@react-native-firebase/remote-config');
    const remoteConfig = getRemoteConfig();
    remoteConfig.defaultConfig = {
      admob_banner_id: base.units.banner,
      admob_interstitial_id: base.units.interstitial,
      admob_rewarded_id: base.units.rewarded,
      admob_native_id: base.units.native,
      admob_app_open_id: base.units.appOpen,
      admob_fullscreen_cooldown_sec: base.fullscreenCooldownMs / 1000,
      admob_fullscreen_session_cap: base.fullscreenSessionCap,
    };
    await fetchAndActivate(remoteConfig);
    const str = (key: string, fallback: string) => {
      const v = getString(remoteConfig, key).trim();
      return v.length > 0 ? v : fallback;
    };
    const num = (key: string, fallback: number) => {
      const v = getNumber(remoteConfig, key);
      return Number.isFinite(v) && v > 0 ? v : fallback;
    };
    cached = {
      units: {
        banner: str('admob_banner_id', base.units.banner),
        interstitial: str('admob_interstitial_id', base.units.interstitial),
        rewarded: str('admob_rewarded_id', base.units.rewarded),
        native: str('admob_native_id', base.units.native),
        appOpen: str('admob_app_open_id', base.units.appOpen),
      },
      fullscreenCooldownMs: num('admob_fullscreen_cooldown_sec', base.fullscreenCooldownMs / 1000) * 1000,
      fullscreenSessionCap: Math.floor(num('admob_fullscreen_session_cap', base.fullscreenSessionCap)),
    };
  } catch (error) {
    if (__DEV__) console.warn('Remote Config unavailable; using test AdMob ids', error);
    cached = base;
  }
  return cached;
}

export function peekAdRemoteConfig(): AdRemoteConfig {
  return cached ?? defaults();
}