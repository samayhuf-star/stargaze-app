import { Platform } from 'react-native';

let consentDone = false;

/** ATT on iOS and UMP consent via Google Mobile Ads when native modules are available. */
export async function ensureAdConsent(): Promise<void> {
  if (consentDone || Platform.OS === 'web') return;
  consentDone = true;
  try {
    if (Platform.OS === 'ios') {
      const { requestTrackingPermissionsAsync } = await import('expo-tracking-transparency');
      await requestTrackingPermissionsAsync();
    }
    const mobileAds = (await import('react-native-google-mobile-ads')).default;
    const { AdsConsent, AdsConsentStatus } = await import('react-native-google-mobile-ads');
    await mobileAds().initialize();
    const info = await AdsConsent.requestInfoUpdate();
    if (info.isConsentFormAvailable && info.status === AdsConsentStatus.REQUIRED) {
      await AdsConsent.showForm();
    }
  } catch (error) {
    if (__DEV__) console.warn('Ad consent skipped', error);
  }
}