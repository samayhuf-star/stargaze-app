import { Fragment } from 'react';
import { Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { SUPPORT_EMAIL } from '../lib/config';
import { NV } from '../sky/theme';

// Apple rejects iOS builds that name another store (Guideline 2.3.10), so name only the current one.
const STORE_NAME = Platform.OS === 'android' ? 'Google Play' : 'Apple';

const SECTIONS: [string, string][] = [
  ['What Stargaze does with your data', 'There are no accounts, and we do not sell your personal data. Your location, camera and motion readings stay on your phone. The free version shows ads, and the services listed below receive limited device and usage data.'],
  ['Ads', 'The free version shows ads from Google AdMob, which may use device data and an advertising identifier. On iPhone the app asks before allowing tracking. Stargaze Pro removes ads.'],
  ['Analytics and notifications', 'Firebase Analytics records basic app events, such as onboarding steps and paywall views. If you allow notifications, OneSignal receives a device token and the sky interests you picked.'],
  ['Location', 'Your location is read while the app is open to work out which stars, planets and satellites are above you. It is used on your phone only and is never sent to us.'],
  ['Camera', 'The camera feed is shown behind the star map when you turn Camera on. Nothing is recorded, saved or uploaded.'],
  ['Motion and compass', 'Motion sensors and the compass match the map to where you point your phone. Readings stay on the device.'],
  ['Satellite data', 'When you are online, the app downloads the public orbital elements of the International Space Station from CelesTrak. That request contains no personal information.'],
  ['Purchases', `Subscriptions and lifetime unlocks are handled by ${STORE_NAME} through the native store. We check purchase status on your device to enable Pro features. Purchase receipts go to the platform, not our servers.`],
  ['Saved items', 'Favourites and settings are stored only on your device.'],
  ['Children', 'Stargaze is suitable for all ages and does not knowingly collect data from anyone.'],
  ['Contact', `Questions: ${SUPPORT_EMAIL}`],
];

// Android is free with ads (AdMob); iOS copy is unchanged.
const ANDROID_COPY: Record<string, string> = {
  'What Stargaze does with your data': 'Stargaze has no accounts and does not sell personal data. The app is free and supported by ads from Google AdMob, which may use your device advertising ID to show and measure ads. You can reset or opt out of ad personalisation in your Android settings.',
  Purchases: 'Stargaze is free on Android: all features are unlocked and the app is supported by ads. There are no purchases on Android.',
  Ads: 'Stargaze shows ads from Google AdMob, which may use device data and an advertising identifier.',
};
const VISIBLE_SECTIONS: [string, string][] = Platform.OS === 'android' ? SECTIONS.map(([h, b]) => [h, ANDROID_COPY[h] ?? b]) : SECTIONS;

export default function Privacy() {
  return (
    <ScrollView style={styles.root} contentContainerStyle={{ padding: 18, gap: 14 }}>
      {VISIBLE_SECTIONS.map(([h, b]) => (
        <Fragment key={h}>
          <Text style={styles.h}>{h}</Text>
          <Text style={styles.b}>{b}</Text>
        </Fragment>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NV.bg },
  h: { color: NV.text, fontSize: 16, fontWeight: '800' },
  b: { color: NV.muted, fontSize: 14, lineHeight: 21, marginTop: -8 },
});
