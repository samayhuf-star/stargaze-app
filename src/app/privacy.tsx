import { Fragment } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SUPPORT_EMAIL } from '../lib/config';
import { NV } from '../sky/theme';

const SECTIONS: [string, string][] = [
  ['What Stargaze does with your data', 'Stargaze does not collect, store or sell personal data. There are no accounts and no ads.'],
  ['Location', 'Your location is read while the app is open to work out which stars, planets and satellites are above you. It is used on your phone only and is never sent to us.'],
  ['Camera', 'The camera feed is shown behind the star map when you turn Camera on. Nothing is recorded, saved or uploaded.'],
  ['Motion and compass', 'Motion sensors and the compass match the map to where you point your phone. Readings stay on the device.'],
  ['Satellite data', 'When you are online, the app downloads the public orbital elements of the International Space Station from CelesTrak. That request contains no personal information.'],
  ['Purchases', 'Subscriptions are handled by Apple through StoreKit. We check your Apple ID purchase status on your device to confirm whether you have Pro. We do not receive your payment card details.'],
  ['Analytics', 'When Firebase is configured, we log basic app events (such as opening the app or viewing the paywall) to improve Stargaze. Firebase may receive device and usage data according to Google’s policies.'],
  ['Saved items', 'Favourites and settings are stored only on your device.'],
  ['Children', 'Stargaze is suitable for all ages and does not knowingly collect data from anyone.'],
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
