/**
 * Ad surface map (non-subscribers who dismissed the paywall only).
 * - sky_home_banner: bottom banner on main sky screen
 * - sky_resume_app_open: app open when returning (not first cold launch)
 * - feature_gate_interstitial: after opening gated Tonight / time travel without buying
 * - find_sheet_native: native card in Find sheet footer
 * - rewarded_24h_unlock: opt-in rewarded on settings / PRO pill path
 */
export const AD_PLACEMENTS = {
  skyHomeBanner: 'sky_home_banner',
  skyResumeAppOpen: 'sky_resume_app_open',
  featureGateInterstitial: 'feature_gate_interstitial',
  findSheetNative: 'find_sheet_native',
  rewarded24hUnlock: 'rewarded_24h_unlock',
} as const;

export type AdPlacement = (typeof AD_PLACEMENTS)[keyof typeof AD_PLACEMENTS];