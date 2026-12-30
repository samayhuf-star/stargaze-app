import { AppState, Platform } from 'react-native';

/**
 * Consent before ads: Google's consent form (UMP), then Apple's tracking prompt, then start the ads SDK.
 * Returns true only when ads may be requested. A false result is safe to retry later.
 */
export async function prepareAds(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const { default: mobileAds, AdsConsent } = await import('react-native-google-mobile-ads');
  let info;
  try {
    info = await AdsConsent.gatherConsent();
  } catch (error) {
    // Offline or no form set up. Google keeps the answer from an earlier session.
    if (__DEV__) console.warn('Ad consent update failed', error);
    info = await AdsConsent.getConsentInfo();
  }
  if (!info.canRequestAds) return false;

  if (Platform.OS === 'ios') {
    const { getTrackingPermissionsAsync, requestTrackingPermissionsAsync } = await import('expo-tracking-transparency');
    if ((await getTrackingPermissionsAsync()).status === 'undetermined') {
      // iOS drops the prompt silently unless the app is active, for example behind another system prompt.
      if (AppState.currentState !== 'active') return false;
      if ((await requestTrackingPermissionsAsync()).status === 'undetermined') return false;
    }
  }
  await mobileAds().initialize();
  return true;
}

/** True when the law where the user is requires a way to change the ad consent choice. */
export async function adChoicesRequired(): Promise<boolean> {
  const { AdsConsent, AdsConsentPrivacyOptionsRequirementStatus } = await import('react-native-google-mobile-ads');
  const info = await AdsConsent.getConsentInfo();
  return info.privacyOptionsRequirementStatus === AdsConsentPrivacyOptionsRequirementStatus.REQUIRED;
}

export async function showAdChoices(): Promise<void> {
  const { AdsConsent } = await import('react-native-google-mobile-ads');
  await AdsConsent.showPrivacyOptionsForm();
}
