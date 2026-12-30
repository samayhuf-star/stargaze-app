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
import { adChoicesRequired, prepareAds } from './consent';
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
  /** 'unavailable' means no ad could be shown. */
  showRewardedForUnlock: () => Promise<'earned' | 'closed' | 'unavailable'>;
  /** Show the "Ad choices" row in Settings. */
  adChoices: boolean;
  unitFor: (format: 'banner' | 'native') => string;
};

const AdsContext = createContext<AdsContextValue | null>(null);

type Props = {
  children: ReactNode;
  isPro: boolean;
  paywallDismissed: boolean;
  onReward: () => Promise<void>;
};

const NO_AD_ROUTES = ['/onboarding', '/paywall', '/upgrade'];
const LOAD_TIMEOUT_MS = 20_000;

type FullscreenAd = InterstitialAd | AppOpenAd | RewardedAd;

/** Loads and shows one ad. Resolves when it closes, or with shown = false when none could be shown. */
function presentAd(ad: FullscreenAd): Promise<{ shown: boolean; earned: boolean }> {
  return new Promise((resolve) => {
    let shown = false;
    let earned = false;
    let settled = false;
    const unsubs: (() => void)[] = [];
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      unsubs.forEach((unsub) => unsub());
      resolve({ shown, earned });
    };
    const timer = setTimeout(finish, LOAD_TIMEOUT_MS);
    const show = () => {
      if (settled) return;
      clearTimeout(timer);
      shown = true;
      ad.show().catch(() => {
        shown = false;
        finish();
      });
    };
    // CLOSED and ERROR are the same on every ad type; the library's union type cannot be called directly.
    const common = ad as InterstitialAd;
    unsubs.push(common.addAdEventListener(AdEventType.CLOSED, finish));
    unsubs.push(common.addAdEventListener(AdEventType.ERROR, () => {
      shown = false;
      finish();
    }));
    if (ad instanceof RewardedAd) {
      unsubs.push(ad.addAdEventListener(RewardedAdEventType.LOADED, show));
      unsubs.push(ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => {
        earned = true;
      }));
    } else {
      unsubs.push(ad.addAdEventListener(AdEventType.LOADED, show));
    }
    if (ad.loaded) show();
    else ad.load();
  });
}

export function AdsProvider({ children, isPro, paywallDismissed, onReward }: Props) {
  const pathname = usePathname();
  const [ready, setReady] = useState(false);
  const [adChoices, setAdChoices] = useState(false);
  const preparing = useRef(false);
  const interstitialRef = useRef<InterstitialAd | null>(null);
  const appOpenRef = useRef<AppOpenAd | null>(null);
  const rewardedRef = useRef<RewardedAd | null>(null);

  const eligible =
    !isPro && paywallDismissed && !NO_AD_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
  const adsAllowed = eligible && ready;

  // Ask for consent only when ads are about to be used, never for Pro users or during onboarding.
  useEffect(() => {
    if (Platform.OS === 'web' || !eligible || ready) return;
    let alive = true;
    const prepare = async () => {
      if (preparing.current) return;
      preparing.current = true;
      try {
        const allowed = await prepareAds();
        if (allowed) {
          const { units } = await loadAdRemoteConfig();
          interstitialRef.current = InterstitialAd.createForAdRequest(units.interstitial);
          appOpenRef.current = AppOpenAd.createForAdRequest(units.appOpen);
          rewardedRef.current = RewardedAd.createForAdRequest(units.rewarded);
          setReady(true);
        }
        setAdChoices(await adChoicesRequired());
      } catch (error) {
        if (__DEV__) console.warn('Ads not started', error);
      } finally {
        preparing.current = false;
      }
    };
    // Let the closing paywall finish its animation, or iOS may not show the prompt.
    const timer = setTimeout(() => alive && void prepare(), 800);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') setTimeout(() => alive && void prepare(), 800);
    });
    return () => {
      alive = false;
      clearTimeout(timer);
      sub.remove();
    };
  }, [eligible, ready]);

  const showFullscreen = useCallback(
    async (ad: InterstitialAd | AppOpenAd | null, placement: string): Promise<boolean> => {
      if (!adsAllowed || !ad) return false;
      const cfg = peekAdRemoteConfig();
      if (!canShowFullscreenAd(cfg.fullscreenCooldownMs, cfg.fullscreenSessionCap)) return false;
      if (__DEV__) console.log('ad_placement', placement);
      const { shown } = await presentAd(ad);
      if (shown) recordFullscreenShown();
      return shown;
    },
    [adsAllowed],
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

  const showRewardedForUnlock = useCallback(async () => {
    if (!adsAllowed || !rewardedRef.current) return 'unavailable' as const;
    const { shown, earned } = await presentAd(rewardedRef.current);
    if (!shown) return 'unavailable' as const;
    // Without this, the return from the ad would open an app-open ad straight away.
    recordFullscreenShown();
    if (!earned) return 'closed' as const;
    await setRewardedUnlockHours(24);
    await onReward();
    return 'earned' as const;
  }, [adsAllowed, onReward]);

  useEffect(() => {
    if (!adsAllowed) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void showAppOpen(AD_PLACEMENTS.skyResumeAppOpen);
    });
    return () => sub.remove();
  }, [adsAllowed, showAppOpen]);

  const value = useMemo<AdsContextValue>(
    () => ({
      adsAllowed,
      showInterstitial,
      showAppOpen,
      showRewardedForUnlock,
      adChoices,
      unitFor: (format) => peekAdRemoteConfig().units[format],
    }),
    [adsAllowed, showInterstitial, showAppOpen, showRewardedForUnlock, adChoices],
  );

  return <AdsContext.Provider value={value}>{children}</AdsContext.Provider>;
}

export function useAds(): AdsContextValue {
  const ctx = useContext(AdsContext);
  if (!ctx) throw new Error('useAds must be used inside AdsProvider');
  return ctx;
}