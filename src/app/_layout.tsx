import Constants from 'expo-constants';
import { Redirect, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { appGate, usePostOnboardingPaywallPending } from '../lib/gate';
import { useOnboarded } from '../lib/onboarding';
import { initOneSignal, resolveOneSignalAppId } from '../lib/onesignal';
import { initAnalytics, logAnalyticsEvent } from '../lib/analytics';
import { ProProvider, usePro } from '../lib/purchases';

function EntitlementGuard() {
  const pathname = usePathname();
  const { isPro, ready, unconfigured } = usePro();
  const { loaded, onboarded } = useOnboarded();
  const postOnboardingPending = usePostOnboardingPaywallPending();
  const gate = appGate({
    onboardedLoaded: loaded,
    purchasesReady: ready,
    onboarded,
    isPro,
    purchasesConfigured: !unconfigured,
    postOnboardingPaywallPending: postOnboardingPending,
  });
  if (gate === 'onboarding' && pathname !== '/onboarding') return <Redirect href="/onboarding" />;
  if (gate === 'paywall' && pathname !== '/paywall') return <Redirect href="/paywall" />;
  if (gate === 'sky' && (pathname === '/onboarding' || pathname === '/paywall')) return <Redirect href="/" />;
  return null;
}

export default function RootLayout() {
  useEffect(() => {
    const extra = Constants.expoConfig?.extra;
    const fromExtra = extra && typeof extra.oneSignalAppId === 'string' ? extra.oneSignalAppId : null;
    void initOneSignal(resolveOneSignalAppId(process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID, fromExtra));
    void initAnalytics();
    void logAnalyticsEvent('app_open');
  }, []);

  return (
    <SafeAreaProvider>
      <ProProvider>
        <StatusBar style="light" />
        <EntitlementGuard />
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
