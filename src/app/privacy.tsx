import { Fragment } from 'react';
import { Platform, ScrollView, StyleSheet, Text } from 'react-native';
import { SUPPORT_EMAIL } from '../lib/config';
import { NV } from '../sky/theme';

// Apple rejects iOS builds that name another store (Guideline 2.3.10), so name only the current one.
const STORE_NAME = Platform.OS === 'android' ? 'Google Play' : 'Apple';

const SECTIONS: [string, string][] = [
  ['What Stargaze does with your data', 'There are no accounts, and we do not sell your personal data. Your location, camera and motion readings stay on your phone. The free version shows ads, and the services listed below receive limited device and usage data.'],
  ['Ads', 'The free version shows ads from Google AdMob, which may use device data, an approximate location taken from your internet address, and an advertising identifier. On iPhone the app asks before allowing tracking. Stargaze Pro removes ads.'],
  ['Analytics and notifications', 'Firebase Analytics records basic app events, such as onboarding steps, paywall views and purchases. OneSignal handles notifications. It receives an anonymous ID, basic device and app-use information, and the sky interests you picked. It receives a push token only if you allow notifications.'],
  ['Location', 'Your location is read while the app is open to work out which stars, planets and satellites are above you. It is used on your phone only and is never sent to us.'],
  ['Camera', 'The camera feed is shown behind the star map when you turn Camera on. Nothing is recorded, saved or uploaded.'],
  ['Motion and compass', 'Motion sensors and the compass match the map to where you point your phone. Readings stay on the device.'],
  ['Satellite data', 'When you are online, the app downloads the public orbital elements of the International Space Station from CelesTrak. That request contains no personal information.'],
  ['Purchases', `Subscriptions and lifetime unlocks are handled by ${STORE_NAME} through the native store. We check purchase status on your device to enable Pro features. Purchase receipts go to the platform, not our servers.`],
  ['Saved items', 'Favourites and settings are stored only on your device.'],
  ['Children', 'Stargaze is not directed to children under 13, and we do not knowingly collect personal information from them.'],
  ['Contact', `Questions: ${SUPPORT_EMAIL}`],
];

export default function Privacy() {
  return (
    <ScrollView style={styles.root} contentContainerStyle={{ padding: 18, gap: 14 }}>
      {SECTIONS.map(([h, b]) => (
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
