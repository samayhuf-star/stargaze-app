import Constants from 'expo-constants';
import { Redirect, Stack, useGlobalSearchParams, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { appGate, usePaywallSession } from '../lib/gate';
import { useOnboarded } from '../lib/onboarding';
import { initOneSignal, resolveOneSignalAppId } from '../lib/onesignal';
import { ProProvider, usePro } from '../lib/purchases';
import { pathForShot, SCREENSHOT_MODE } from '../lib/screenshot';
import { useScreenshotShot } from '../lib/useScreenshotShot';

function ScreenshotNav() {
  const shot = useScreenshotShot();
  const pathname = usePathname();
  const params = useGlobalSearchParams<{ focus?: string }>();
  if (!SCREENSHOT_MODE) return null;
  const target = pathForShot(shot);
  const pathOnly = target.split('?')[0];
  const wantWeek = target.includes('focus=week');
  if (pathname !== pathOnly || (wantWeek && params.focus !== 'week')) return <Redirect href={target} />;
  return null;
}

function EntitlementGuard() {
  const pathname = usePathname();
  const { isPro, ready, unconfigured } = usePro();
  const { loaded, onboarded } = useOnboarded();
  const { dismissed } = usePaywallSession();
  const gate = appGate({
    onboardedLoaded: loaded,
    purchasesReady: ready,
    onboarded,
    isPro,
    purchasesConfigured: !unconfigured,
    paywallDismissed: dismissed,
  });
  if (gate === 'onboarding' && pathname !== '/onboarding') return <Redirect href="/onboarding" />;
  if (gate === 'paywall' && pathname !== '/paywall') return <Redirect href="/paywall" />;
  if (gate === 'sky' && (pathname === '/onboarding' || pathname === '/paywall')) return <Redirect href="/" />;
  return null;
}

export default function RootLayout() {
  useEffect(() => {
    if (SCREENSHOT_MODE) {
      SplashScreen.hideAsync().catch(() => {});
      return;
    }
    const extra = Constants.expoConfig?.extra;
    const fromExtra = extra && typeof extra.oneSignalAppId === 'string' ? extra.oneSignalAppId : null;
    void initOneSignal(resolveOneSignalAppId(process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID, fromExtra));
  }, []);

  return (
    <SafeAreaProvider>
      <ProProvider>
        <StatusBar style="light" />
        <EntitlementGuard />
        <ScreenshotNav />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#05070E' } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
          <Stack.Screen name="paywall" options={{ gestureEnabled: false, fullScreenGestureEnabled: false }} />
          <Stack.Screen
            name="privacy"
            options={{ presentation: 'modal', headerShown: true, title: 'Privacy Policy', headerStyle: { backgroundColor: '#0A0F1F' }, headerTintColor: '#F5F8FF' }}
          />
          <Stack.Screen
            name="planet/[name]"
            options={{
              presentation: 'modal',
              headerShown: true,
              title: 'Planet',
              headerStyle: { backgroundColor: '#0A0F1F' },
              headerTintColor: '#F5F8FF',
            }}
          />
          <Stack.Screen
            name="alignments"
            options={{
              presentation: 'modal',
              headerShown: true,
              title: 'Alignments',
              headerStyle: { backgroundColor: '#0A0F1F' },
              headerTintColor: '#F5F8FF',
            }}
          />
          <Stack.Screen
            name="tonight"
            options={{
              presentation: 'modal',
              headerShown: true,
              title: 'Tonight',
              headerStyle: { backgroundColor: '#0A0F1F' },
              headerTintColor: '#F5F8FF',
            }}
          />
        </Stack>
      </ProProvider>
    </SafeAreaProvider>
  );
}
