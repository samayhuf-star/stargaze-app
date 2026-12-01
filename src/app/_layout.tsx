import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { initOneSignal, resolveOneSignalAppId } from '../lib/onesignal';
import { ProProvider } from '../lib/purchases';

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
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#03050d' } }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
          <Stack.Screen
            name="privacy"
            options={{ presentation: 'modal', headerShown: true, title: 'Privacy Policy', headerStyle: { backgroundColor: '#080c1a' }, headerTintColor: '#e8efff' }}
          />
          <Stack.Screen
            name="tonight"
            options={{
              presentation: 'modal',
              headerShown: true,
              title: 'Tonight',
              headerStyle: { backgroundColor: '#080c1a' },
              headerTintColor: '#e8efff',
            }}
          />
        </Stack>
      </ProProvider>
    </SafeAreaProvider>
  );
}
