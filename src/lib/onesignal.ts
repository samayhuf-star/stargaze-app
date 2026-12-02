const PENDING = 'PENDING';

function cleanId(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  if (!trimmed || trimmed.toUpperCase() === PENDING) return null;
  return trimmed;
}

/**
 * Resolves the OneSignal App ID. An explicit PENDING value, or a missing value, means
 * the app is not configured yet and initialization should be skipped.
 * The environment variable wins when it contains a real id.
 */
export function resolveOneSignalAppId(envValue?: string | null, extraValue?: string | null): string | null {
  const fromEnv = envValue?.trim() ?? '';
  if (fromEnv.toUpperCase() === PENDING) return null;
  if (fromEnv) return fromEnv;
  return cleanId(extraValue);
}

/** Initializes OneSignal when an App ID is present. Missing, blank, and PENDING ids no-op. */
export async function initOneSignal(appId: string | null): Promise<void> {
  const id = cleanId(appId);
  if (!id) return;
  try {
    const { OneSignal, LogLevel } = await import('react-native-onesignal');
    if (__DEV__) OneSignal.Debug.setLogLevel(LogLevel.Verbose);
    OneSignal.initialize(id);
  } catch (error) {
    console.warn('OneSignal init skipped', error);
  }
}
