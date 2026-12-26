import Constants from 'expo-constants';
import { resolveOneSignalAppId } from './onesignal';

/**
 * Saves the "tonight alert" choice as OneSignal tags. The 8 PM push itself is sent by a OneSignal
 * journey that targets tonight_alert=1 and the user's local time zone.
 */
export async function setTonightAlert(on: boolean, hour = 20): Promise<boolean> {
  const extra = Constants.expoConfig?.extra;
  const fromExtra = extra && typeof extra.oneSignalAppId === 'string' ? extra.oneSignalAppId : null;
  const appId = resolveOneSignalAppId(process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID, fromExtra);
  if (!appId) return false;
  try {
    const { OneSignal } = await import('react-native-onesignal');
    if (on) {
      const granted = await OneSignal.Notifications.requestPermission(true);
      if (!granted) return false;
      OneSignal.User.addTags({ tonight_alert: '1', tonight_alert_hour: String(hour) });
    } else {
      OneSignal.User.removeTags(['tonight_alert', 'tonight_alert_hour']);
    }
    return true;
  } catch {
    return false;
  }
}
