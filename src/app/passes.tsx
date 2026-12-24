import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useObserver } from '../lib/location';
import { requestIssTrack } from '../lib/pendingFind';
import { issPasses, loadIssTle, makeSatrec, type IssPass } from '../sky/satellite';
import { NV } from '../sky/theme';

const t = (d: Date) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export default function PassesScreen() {
  const insets = useSafeAreaInsets();
  const { observer } = useObserver();
  const [passes, setPasses] = useState<IssPass[] | null>(null);
  useEffect(() => {
    let alive = true;
    loadIssTle().then(({ tle }) => {
      if (!alive) return;
      setPasses(issPasses(makeSatrec(tle), new Date(), observer, 6));
    });
    return () => { alive = false; };
  }, [observer]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32, paddingHorizontal: 20, gap: 10 }}>
      <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back"><Text style={styles.link}>‹ Back</Text></Pressable>
      <Text style={styles.title}>ISS passes</Text>
      <Text style={styles.muted}>Passes that climb at least 10° above your horizon, next 5 days.</Text>
      {passes === null ? <Text style={styles.muted}>Calculating…</Text> : null}
      {passes?.length === 0 ? <Text style={styles.muted}>No good passes in the next 5 days.</Text> : null}
      {passes?.map((p) => (
        <View key={p.rise.getTime()} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{p.rise.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}</Text>
            <Text style={styles.muted}>{t(p.rise)} to {t(p.set)} · peaks at {Math.round(p.maxAlt)}° at {t(p.peak)}</Text>
          </View>
        </View>
      ))}
      <Pressable style={styles.cta} accessibilityRole="button" onPress={() => { requestIssTrack(); router.dismissTo('/'); }}>
        <Text style={styles.ctaText}>Track live</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NV.bg },
  link: { color: NV.accent, fontSize: 16, fontWeight: '700' },
  title: { color: NV.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  row: { flexDirection: 'row', backgroundColor: NV.raised, borderRadius: 16, borderWidth: 1, borderColor: NV.glassBorder, padding: 14 },
  name: { color: NV.text, fontSize: 16, fontWeight: '800' },
  muted: { color: NV.muted, fontSize: 13, lineHeight: 18 },
  cta: { backgroundColor: NV.accent, borderRadius: 16, minHeight: 52, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  ctaText: { color: NV.ink, fontSize: 17, fontWeight: '800' },
});
