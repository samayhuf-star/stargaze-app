import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useObserver } from '../../lib/location';
import { SCREENSHOT_MODE, SCREENSHOT_NOW } from '../../lib/screenshot';
import { requestFind } from '../../lib/pendingFind';
import { usePro } from '../../lib/purchases';
import { bestNights, compass, planetCard, type Visibility } from '../../sky/planets';
import { NV } from '../../sky/theme';

const fmt = (d: Date | null) => (d ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—');
const nightLabel = (d: Date) => d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });

const RATING_COLOR: Record<Visibility, string> = {
  Excellent: '#d7f5c8',
  Good: NV.accent,
  Poor: '#e7a08a',
  'Not visible tonight': NV.muted,
};

export default function PlanetScreen() {
  const { name, focus } = useLocalSearchParams<{ name: string; focus?: string }>();
  const { observer } = useObserver();
  const { isPro, openPaywall } = usePro();
  const now = useMemo(() => (SCREENSHOT_MODE ? SCREENSHOT_NOW : new Date()), []);
  const card = useMemo(() => (name ? planetCard(name, observer, now) : null), [name, observer, now]);
  const week = useMemo(() => (name && isPro ? bestNights(name, observer, now, 7) : []), [name, observer, now, isPro]);

  if (!card) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>That planet is not in the list.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>{card.optics === 'naked-eye' ? 'Naked-eye planet' : card.optics === 'binoculars' ? 'Binocular object' : 'Telescope object'}</Text>
      <Text style={styles.title}>{card.id}</Text>
      <Text style={[styles.rating, { color: RATING_COLOR[card.rating] }]}>{card.rating}</Text>
      {focus === 'week' ? <WeekBlock week={week} isPro={isPro} onPro={() => openPaywall('planet_week')} /> : null}
      {SCREENSHOT_MODE && focus === 'week' ? null : (
      <>
      <Text style={styles.muted}>
        {card.alt >= 0 ? `${card.alt.toFixed(0)}° up, toward ${compass(card.az)}` : 'Below the horizon right now'} · in {card.constellation}
      </Text>

      <View style={styles.grid}>
        <Stat label="Magnitude" value={card.mag.toFixed(1)} />
        <Stat label="Altitude" value={`${card.alt.toFixed(0)}°`} />
        <Stat label="Azimuth" value={`${card.az.toFixed(0)}° ${compass(card.az)}`} />
        <Stat label="Constellation" value={card.constellation} />
        <Stat label="Rises" value={fmt(card.rise)} />
        <Stat label="Transits" value={fmt(card.transit)} />
        <Stat label="Sets" value={fmt(card.set)} />
        <Stat label="From the Sun" value={`${card.elongation.toFixed(0)}°`} />
      </View>

      <Pressable
        style={styles.button}
        accessibilityRole="button"
        accessibilityLabel={`Find ${card.id}`}
        onPress={() => {
          requestFind(card.id);
          router.replace('/');
        }}
      >
        <Text style={styles.buttonText}>Find it</Text>
      </Pressable>

      {focus === 'week' || SCREENSHOT_MODE ? null : <WeekBlock week={week} isPro={isPro} onPro={() => openPaywall('planet_week')} />}
      </>
      )}
    </ScrollView>
  );
}

function WeekBlock({ week, isPro, onPro }: { week: ReturnType<typeof bestNights>; isPro: boolean; onPro: () => void }) {
  return (
    <>
      <Text style={styles.section}>Best nights this week</Text>
      {isPro ? (
        week.map((night) => (
          <View key={night.start.toISOString()} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{nightLabel(night.start)}</Text>
              <Text style={styles.muted}>{night.rating} · {night.bestTime ? `best ${fmt(night.bestTime)}` : 'no dark window'} · {night.direction}</Text>
            </View>
            <Text style={styles.time}>{night.maxAlt > 0 ? `${night.maxAlt.toFixed(0)}°` : '—'}</Text>
          </View>
        ))
      ) : (
        <Pressable style={styles.lock} onPress={onPro} accessibilityRole="button">
          <Text style={styles.name}>Seven nights, with the best time and direction</Text>
          <Text style={styles.muted}>Included with Pro. The card above stays free.</Text>
          <Text style={styles.time}>See Pro</Text>
        </Pressable>
      )}
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.muted}>{label}</Text>
      <Text style={styles.name}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NV.bg },
  content: { padding: 18, gap: 10, paddingBottom: 32 },
  center: { flex: 1, backgroundColor: NV.bg, alignItems: 'center', justifyContent: 'center', padding: 24 },
  kicker: { color: NV.accent, fontSize: 12, fontWeight: '800', letterSpacing: 1.1, textTransform: 'uppercase' },
  title: { color: NV.text, fontSize: 32, fontWeight: '800' },
  rating: { fontSize: 16, fontWeight: '800' },
  muted: { color: NV.muted, fontSize: 13, lineHeight: 18 },
  section: { color: NV.text, fontSize: 18, fontWeight: '800', marginTop: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: { width: '47%', backgroundColor: NV.raised, borderRadius: 14, borderWidth: 1, borderColor: NV.glassBorder, padding: 12, gap: 4 },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: NV.raised, borderRadius: 14, borderWidth: 1, borderColor: NV.glassBorder, padding: 12, gap: 8 },
  lock: { backgroundColor: NV.raised, borderRadius: 14, borderWidth: 1, borderColor: NV.glassBorder, padding: 14, gap: 6 },
  name: { color: NV.text, fontSize: 15, fontWeight: '800' },
  time: { color: NV.accent, fontSize: 14, fontWeight: '800' },
  button: { backgroundColor: NV.accent, borderRadius: 24, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: NV.ink, fontWeight: '800', fontSize: 16 },
});
