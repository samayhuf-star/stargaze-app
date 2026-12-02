import Constants from 'expo-constants';
import { Redirect, Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initOneSignal, resolveOneSignalAppId } from '../lib/onesignal';
import { ProProvider } from '../lib/purchases';
import { useAppGate } from '../lib/useAppGate';

function EntitlementGuard() {
  const pathname = usePathname();
  const { gate } = useAppGate();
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
