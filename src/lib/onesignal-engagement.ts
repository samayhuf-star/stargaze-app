import type { OnboardingProfile } from './onboarding';
import { resolveOneSignalAppId } from './onesignal';
import Constants from 'expo-constants';

type EngagementInput = OnboardingProfile & { requestPermission?: boolean };

/** Tags and optional push permission for 2–3 helpful daily messages (configured in OneSignal dashboard). */
export async function applyOneSignalEngagement(input: EngagementInput): Promise<void> {
  const extra = Constants.expoConfig?.extra;
  const fromExtra = extra && typeof extra.oneSignalAppId === 'string' ? extra.oneSignalAppId : null;
  const appId = resolveOneSignalAppId(process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID, fromExtra);
  if (!appId) return;
  try {
    const { OneSignal } = await import('react-native-onesignal');
    OneSignal.User.addTags({
      experience: input.experience,
      interest_stars: input.interests.includes('stars') ? '1' : '0',
      interest_planets: input.interests.includes('planets') ? '1' : '0',
      interest_constellations: input.interests.includes('constellations') ? '1' : '0',
      interest_iss: input.interests.includes('iss') ? '1' : '0',
      engagement_bundle: 'stargaze_lite_v1',
    });
    if (input.requestPermission) {
      const granted = await OneSignal.Notifications.requestPermission(true);
      if (__DEV__) console.log('OneSignal permission', granted);
    }
  } catch (error) {
    console.warn('OneSignal engagement skipped', error);
  }
}

export const RECOMMENDED_ONESIGNAL_JOURNEYS = [
  {
    name: 'Tonight highlights',
    suggestion: 'Daily ~7–9pm local: top planets and constellations visible for tagged interests.',
  },
  {
    name: 'ISS pass alert',
    suggestion: 'When interest_iss=1, notify before a bright pass above user region (server-side schedule).',
  },
  {
    name: 'Moon phase',
    suggestion: 'Twice per month at major phase changes with viewing tips.',
  },
] as const;