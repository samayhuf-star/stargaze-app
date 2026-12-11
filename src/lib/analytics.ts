import Constants from 'expo-constants';

type AnalyticsParams = Record<string, string | number | boolean | undefined>;

let firebaseReady = false;

function isFirebaseEnabled(): boolean {
  const extra = Constants.expoConfig?.extra;
  if (extra && typeof extra.firebaseEnabled === 'boolean') return extra.firebaseEnabled;
  return false;
}

export async function initAnalytics(): Promise<void> {
  if (!isFirebaseEnabled() || firebaseReady) return;
  try {
    const { getApp } = await import('@react-native-firebase/app');
    const { getAnalytics, setAnalyticsCollectionEnabled } = await import('@react-native-firebase/analytics');
    const analytics = getAnalytics(getApp());
    await setAnalyticsCollectionEnabled(analytics, true);
    firebaseReady = true;
  } catch (error) {
    console.warn('Firebase Analytics init skipped', error);
  }
}

export async function logAnalyticsEvent(name: string, params?: AnalyticsParams): Promise<void> {
  if (!isFirebaseEnabled()) return;
  await initAnalytics();
  if (!firebaseReady) return;
  try {
    const { getApp } = await import('@react-native-firebase/app');
    const { getAnalytics, logEvent } = await import('@react-native-firebase/analytics');
    const analytics = getAnalytics(getApp());
    const cleaned: Record<string, string | number> = {};
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value === undefined) continue;
        cleaned[key] = typeof value === 'boolean' ? (value ? 1 : 0) : value;
      }
    }
    logEvent(analytics, name as never, cleaned as never);
  } catch (error) {
    console.warn(`Analytics event ${name} failed`, error);
  }
}