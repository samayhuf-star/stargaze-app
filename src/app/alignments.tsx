import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { HorizonArc, OrbitSketch } from '../components/SkyDiagrams';
import { useObserver } from '../lib/location';
import { usePro } from '../lib/purchases';
import { SCREENSHOT_MODE, SCREENSHOT_NOW } from '../lib/screenshot';
import { alignmentNight, nightSearchStart } from '../sky/planets';
import { NV } from '../sky/theme';

const fmt = (d: Date | null) => (d ? d.toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }) : '—');

export default function Alignments() {
  const { width } = useWindowDimensions();
  const { observer } = useObserver();
  const { isPro, openPaywall } = usePro();
  const [offset, setOffset] = useState(0);
  const night = useMemo(() => {
    const start = nightSearchStart(SCREENSHOT_MODE ? SCREENSHOT_NOW : new Date());
    start.setDate(start.getDate() + offset);
    return alignmentNight(observer, start);
  }, [observer, offset]);

  const step = (dir: number) => {
    const next = offset + dir;
    if (!isPro && next !== 0) {
      void openPaywall('alignments');
      return;
    }
    setOffset(Math.max(0, Math.min(27, next)));
  };

  const label = offset === 0 ? 'Tonight' : night.start.toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.kicker}>Naked-eye planets</Text>
      <Text style={styles.title}>{night.count === 0 ? 'None together tonight' : `${night.count} planet${night.count === 1 ? '' : 's'} visible at once`}</Text>
      <Text style={styles.muted}>{night.names.length ? night.names.join(', ') : 'None of Mercury through Saturn are up together after dusk.'}</Text>

      <View style={styles.stepper}>
        <Pressable onPress={() => step(-1)} disabled={offset === 0} style={styles.step} accessibilityRole="button" accessibilityLabel="Previous night">
          <Text style={styles.stepText}>‹</Text>
        </Pressable>
        <Text style={styles.day}>{label}</Text>
        <Pressable onPress={() => step(1)} style={styles.step} accessibilityRole="button" accessibilityLabel="Next night">
          <Text style={styles.stepText}>›</Text>
        </Pressable>
      </View>
      {!isPro ? <Text style={styles.muted}>Tonight is free. Stepping through the coming weeks is part of Pro.</Text> : null}

      <View style={styles.card}>
        <Text style={styles.name}>Best time</Text>
        <Text style={styles.muted}>{fmt(night.bestTime)} · look {night.direction}</Text>
      </View>

      <Text style={styles.section}>Above the horizon</Text>
      <View style={styles.card}>
        <HorizonArc marks={night.marks} width={Math.min(width - 64, 520)} />
      </View>

      <Text style={styles.section}>From above the Sun</Text>
      <View style={[styles.card, styles.center]}>
        <OrbitSketch orbits={night.orbits} size={SCREENSHOT_MODE ? 176 : 220} />
        <Text style={styles.muted}>Rings run from Mercury out to Neptune. Each dot sits where that planet is in its orbit.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NV.bg },
  content: { padding: 18, gap: 10, paddingBottom: 36 },
  kicker: { color: NV.accent, fontSize: 12, fontWeight: '800', letterSpacing: 1.1, textTransform: 'uppercase' },
  title: { color: NV.text, fontSize: 28, fontWeight: '800', lineHeight: 34 },
  muted: { color: NV.muted, fontSize: 13, lineHeight: 18 },
  section: { color: NV.text, fontSize: 18, fontWeight: '800', marginTop: 8 },
  card: { backgroundColor: NV.raised, borderRadius: 16, borderWidth: 1, borderColor: NV.glassBorder, padding: 14, gap: 6 },
  center: { alignItems: 'center' },
  name: { color: NV.text, fontSize: 16, fontWeight: '800' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  step: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: NV.glassBorder, alignItems: 'center', justifyContent: 'center', backgroundColor: NV.glass },
  stepText: { color: NV.text, fontSize: 26, lineHeight: 30 },
  day: { color: NV.text, fontSize: 16, fontWeight: '800' },
});
