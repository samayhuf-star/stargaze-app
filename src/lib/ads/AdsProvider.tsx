import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { usePathname } from 'expo-router';
import {
  AdEventType,
  AppOpenAd,
  InterstitialAd,
  RewardedAd,
  RewardedAdEventType,
} from 'react-native-google-mobile-ads';
import { peekAdRemoteConfig, loadAdRemoteConfig } from '../remote-config';
import { ensureAdConsent } from './consent';
import {
  canShowFullscreenAd,
  appOpenAdsEligible,
  recordFullscreenShown,
  setRewardedUnlockHours,
} from './caps';
import { AD_PLACEMENTS } from './placements';

type AdsContextValue = {
  adsAllowed: boolean;
  showInterstitial: (placement: string) => Promise<boolean>;
  showAppOpen: (placement: string) => Promise<boolean>;
  showRewardedForUnlock: () => Promise<boolean>;
  unitFor: (format: 'banner' | 'native') => string;
};

const AdsContext = createContext<AdsContextValue | null>(null);

type Props = {
  children: ReactNode;
  isPro: boolean;
  paywallDismissed: boolean;
};

const NO_AD_ROUTES = ['/onboarding', '/paywall'];

export function AdsProvider({ children, isPro, paywallDismissed }: Props) {
  const pathname = usePathname();
  const [ready] = useState(true);
  const interstitialRef = useRef<InterstitialAd | null>(null);
  const appOpenRef = useRef<AppOpenAd | null>(null);
  const rewardedRef = useRef<RewardedAd | null>(null);

  const adsAllowed =
    !isPro && paywallDismissed && !NO_AD_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));

  useEffect(() => {
    if (Platform.OS === 'web') return;
    const bootstrapUnits = peekAdRemoteConfig().units;
    interstitialRef.current = InterstitialAd.createForAdRequest(bootstrapUnits.interstitial);
    appOpenRef.current = AppOpenAd.createForAdRequest(bootstrapUnits.appOpen);
    rewardedRef.current = RewardedAd.createForAdRequest(bootstrapUnits.rewarded);
    void (async () => {
      await ensureAdConsent();
      await loadAdRemoteConfig();
      const { units } = peekAdRemoteConfig();
      interstitialRef.current = InterstitialAd.createForAdRequest(units.interstitial);
      appOpenRef.current = AppOpenAd.createForAdRequest(units.appOpen);
      rewardedRef.current = RewardedAd.createForAdRequest(units.rewarded);
    })();
  }, []);

  const showFullscreen = useCallback(
    async (ad: InterstitialAd | AppOpenAd | null, placement: string): Promise<boolean> => {
      if (!adsAllowed || !ready || !ad) return false;
      const cfg = peekAdRemoteConfig();
      if (!canShowFullscreenAd(cfg.fullscreenCooldownMs, cfg.fullscreenSessionCap)) return false;
      return new Promise((resolve) => {
        let shown = false;
        const closeUnsub = ad.addAdEventListener(AdEventType.CLOSED, () => {
          closeUnsub();
          if (shown) recordFullscreenShown();
          resolve(shown);
        });
        const fail = () => {
          closeUnsub();
          resolve(false);
        };
        ad.addAdEventListener(AdEventType.ERROR, fail);
        ad.addAdEventListener(AdEventType.LOADED, () => {
          ad.show()
            .then(() => {
              shown = true;
              if (__DEV__) console.log('ad_placement', placement);
            })
            .catch(fail);
        });
        ad.load();
      });
    },
    [adsAllowed, ready],
  );

  const showInterstitial = useCallback(
    (placement: string) => showFullscreen(interstitialRef.current, placement),
    [showFullscreen],
  );

  const showAppOpen = useCallback(
    async (placement: string) => {
      if (!(await appOpenAdsEligible())) return false;
      return showFullscreen(appOpenRef.current, placement);
    },
    [showFullscreen],
  );

  const showRewardedForUnlock = useCallback(async (): Promise<boolean> => {
    if (!adsAllowed || !ready || !rewardedRef.current) return false;
    const ad = rewardedRef.current;
    return new Promise<boolean>((resolve) => {
      let earned = false;
      const rewardUnsub = ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
      });
      const closeUnsub = ad.addAdEventListener(AdEventType.CLOSED, async () => {
        rewardUnsub();
        closeUnsub();
        if (earned) await setRewardedUnlockHours(24);
        resolve(earned);
      });
      ad.addAdEventListener(AdEventType.ERROR, () => resolve(false));
      ad.addAdEventListener(AdEventType.LOADED, () => {
        ad.show().catch(() => resolve(false));
        if (__DEV__) console.log('ad_placement', AD_PLACEMENTS.rewarded24hUnlock);
      });
      ad.load();
    });
  }, [adsAllowed, ready]);

  useEffect(() => {
    if (!adsAllowed || !ready) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void showAppOpen(AD_PLACEMENTS.skyResumeAppOpen);
    });
    return () => sub.remove();
  }, [adsAllowed, ready, showAppOpen]);

  const value = useMemo<AdsContextValue>(
    () => ({
      adsAllowed,
      showInterstitial,
      showAppOpen,
      showRewardedForUnlock,
      unitFor: (format) => peekAdRemoteConfig().units[format],
    }),
    [adsAllowed, showInterstitial, showAppOpen, showRewardedForUnlock],
  );

  return <AdsContext.Provider value={value}>{children}</AdsContext.Provider>;
}

export function useAds(): AdsContextValue {
  const ctx = useContext(AdsContext);
  if (!ctx) throw new Error('useAds must be used inside AdsProvider');
  return ctx;
}