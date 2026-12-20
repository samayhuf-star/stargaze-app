import { Fragment } from 'react';
import { Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { SUPPORT_EMAIL } from '../lib/config';
import { NV } from '../sky/theme';

const SECTIONS: [string, string][] = [
  ['What Stargaze does with your data', 'Stargaze does not collect, store or sell personal data. There are no accounts and no ads.'],
  ['Location', 'Your location is read while the app is open to work out which stars, planets and satellites are above you. It is used on your phone only and is never sent to us.'],
  ['Camera', 'The camera feed is shown behind the star map when you turn Camera on. Nothing is recorded, saved or uploaded.'],
  ['Motion and compass', 'Motion sensors and the compass match the map to where you point your phone. Readings stay on the device.'],
  ['Satellite data', 'When you are online, the app downloads the public orbital elements of the International Space Station from CelesTrak. That request contains no personal information.'],
  ['Purchases', 'Subscriptions and lifetime unlocks are handled by Apple or Google Play through the native store. We check purchase status on your device to enable Pro features. Purchase receipts go to the platform, not our servers.'],
  ['Saved items', 'Favourites and settings are stored only on your device.'],
  ['Children', 'Stargaze is suitable for all ages and does not knowingly collect data from anyone.'],
  ['Contact', `Questions: ${SUPPORT_EMAIL}`],
];

// Android is free with ads (AdMob); iOS copy is unchanged.
const ANDROID_COPY: Record<string, string> = {
  'What Stargaze does with your data': 'Stargaze has no accounts and does not sell personal data. The app is free and supported by ads from Google AdMob, which may use your device advertising ID to show and measure ads. You can reset or opt out of ad personalisation in your Android settings.',
  Purchases: 'Stargaze is free on Android and supported by ads. Optional Stargaze Pro plans (weekly, monthly, yearly or lifetime) are bought through Google Play and remove all ads.',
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
