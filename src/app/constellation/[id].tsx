import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import rawSky from '../../data/sky-data.json';
import { CREATURE_ART } from '../../data/creatures';
import { LORE } from '../../data/lore';
import { usePersisted } from '../../lib/storage';
import { requestView } from '../../lib/pendingFind';
import { NV } from '../../sky/theme';
import type { SkyData } from '../../sky/types';

const sky = rawSky as unknown as SkyData;
const BOX = 300;

export default function ConstellationScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [artOn, setArtOn] = usePersisted<boolean>('const-art-v1', true);
  const [, force] = useState(0);
  const c = sky.constellations.find((x) => x.id === id);
  const lore = id ? LORE[id] : undefined;
  const art = id ? CREATURE_ART[id] : undefined;

  const drawing = useMemo(() => {
    if (!c) return null;
    const dec0 = c.center[1];
    const k = Math.cos((dec0 * Math.PI) / 180);
    const unwrap = (ra: number) => {
      let d = ra - c.center[0];
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      return d;
    };
    const pts = c.segs.map((seg) => seg.map(([ra, dec]) => [-unwrap(ra) * k, -dec] as [number, number]));
    const all = pts.flat();
    if (!all.length) return null;
    const xs = all.map((p) => p[0]);
    const ys = all.map((p) => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const size = Math.max(maxX - minX, maxY - minY) || 1;
    const pad = 40;
    const scale = (BOX - pad * 2) / size;
    const ox = (BOX - (maxX - minX) * scale) / 2 - minX * scale;
    const oy = (BOX - (maxY - minY) * scale) / 2 - minY * scale;
    const map = ([x, y]: [number, number]) => [x * scale + ox, y * scale + oy] as [number, number];
    const paths = pts.map((seg) => seg.map(map).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(''));
    const dots = new Map<string, [number, number]>();
    for (const seg of pts) for (const p of seg) { const m = map(p); dots.set(m.map((v) => v.toFixed(0)).join(','), m); }
    return { paths, dots: [...dots.values()], left: ox + minX * scale, top: oy + minY * scale, w: (maxX - minX) * scale, h: (maxY - minY) * scale };
  }, [c]);

  if (!c || !drawing) {
    return (
      <View style={styles.center}>
        <Text style={styles.name}>Constellation not found</Text>
        <Pressable onPress={() => router.back()}><Text style={styles.link}>Back</Text></Pressable>
      </View>
    );
  }

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32, paddingHorizontal: 20, gap: 14 }}>
      <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back"><Text style={styles.link}>‹ Back</Text></Pressable>
      <Text style={styles.kicker}>Constellation</Text>
      <Text style={styles.name}>{c.name}</Text>
      {lore ? <Text style={styles.sub}>{lore.creature} · Best seen {lore.best}</Text> : null}

      <View style={styles.card}>
        <Svg width="100%" height={BOX} viewBox={`0 0 ${BOX} ${BOX}`}>
          {artOn && art ? (
            <Path d={art} fill="rgba(94,230,160,0.10)" stroke="rgba(94,230,160,0.55)" strokeWidth={1.2} strokeDasharray="4 3" transform={`translate(${drawing.left} ${drawing.top}) scale(${Math.max(drawing.w, 40) / 100} ${Math.max(drawing.h, 40) / 100})`} />
          ) : null}
          {drawing.paths.map((d, i) => <Path key={i} d={d} stroke={NV.line} strokeWidth={1.5} fill="none" />)}
          {drawing.dots.map(([x, y], i) => <Circle key={i} cx={x} cy={y} r={3.2} fill="#fff" />)}
        </Svg>
        {art ? (
          <View style={styles.toggleRow}>
            <Text style={styles.body}>Creature art</Text>
            <Switch value={artOn} onValueChange={(v) => { setArtOn(v); force((n) => n + 1); }} trackColor={{ true: NV.accent }} />
          </View>
        ) : (
          <Text style={styles.muted}>Creature art for this one is coming. The star lines are real.</Text>
        )}
      </View>

      {lore ? <Text style={styles.body}>{lore.story}</Text> : null}

      <Pressable
        style={styles.cta}
        accessibilityRole="button"
        accessibilityLabel={`Show ${c.name} on the sky`}
        onPress={() => { requestView(c.center[0], c.center[1], 55); router.dismissTo('/'); }}
      >
        <Text style={styles.ctaText}>Show on sky</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NV.bg },
  center: { flex: 1, backgroundColor: NV.bg, alignItems: 'center', justifyContent: 'center', gap: 12 },
  link: { color: NV.accent, fontSize: 16, fontWeight: '700' },
  kicker: { color: NV.accent, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
  name: { color: NV.text, fontSize: 32, fontWeight: '800', letterSpacing: -0.5 },
  sub: { color: NV.muted, fontSize: 15 },
  card: { backgroundColor: NV.glass, borderRadius: 22, borderWidth: 1, borderColor: NV.glassBorder, padding: 12, gap: 8 },
  toggleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 6 },
  body: { color: NV.text, fontSize: 16, lineHeight: 24 },
  muted: { color: NV.muted, fontSize: 13, paddingHorizontal: 6 },
  cta: { backgroundColor: NV.accent, borderRadius: 16, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: NV.ink, fontSize: 17, fontWeight: '800' },
});
