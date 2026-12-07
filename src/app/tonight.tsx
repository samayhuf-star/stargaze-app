import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useObserver } from '../lib/location';
import { usePro } from '../lib/purchases';
import { tonightPlanner } from '../sky/engine';
import { planetCard, PLANETS } from '../sky/planets';
import { loadIssTle, makeSatrec, nextIssPass, type IssPass } from '../sky/satellite';
import { upcomingShowers } from '../sky/showers';
import { SCREENSHOT_MODE, SCREENSHOT_NOW } from '../lib/screenshot';
import { NV } from '../sky/theme';

const fmt = (d: Date | null) => (d ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—');

export default function Tonight() {
  const { isPro, openPaywall } = usePro();
  const { observer } = useObserver();
  const now = useMemo(() => (SCREENSHOT_MODE ? SCREENSHOT_NOW : new Date()), []);
  const planets = useMemo(() => PLANETS.map((p) => planetCard(p.id, observer, now)).filter((p): p is NonNullable<typeof p> => !!p), [observer, now]);
  const rows = useMemo(() => tonightPlanner(now, observer), [observer, now]);
  const showers = useMemo(() => upcomingShowers(new Date(), 4), []);
  const [pass, setPass] = useState<IssPass | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    loadIssTle().then(({ tle }) => alive && setPass(nextIssPass(makeSatrec(tle), new Date(), observer)));
    return () => {
      alive = false;
    };
  }, [observer]);

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ padding: 16, gap: 10 }}>
      <Text style={styles.title}>Planets tonight</Text>
      <Text style={styles.muted}>These cards are free. A week of best nights is inside each planet.</Text>
      {planets.map((p) => (
        <Pressable key={p.id} style={styles.row} onPress={() => router.push(`/planet/${p.id}`)} accessibilityRole="button">
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{p.id}</Text>
            <Text style={styles.muted}>{p.rating} · mag {p.mag.toFixed(1)}{p.optics === 'naked-eye' ? '' : ` · ${p.optics}`}</Text>
          </View>
          <Text style={styles.time}>{p.alt >= 0 ? `${p.alt.toFixed(0)}° up` : 'Down'}</Text>
        </Pressable>
      ))}
      <Pressable style={styles.button} onPress={() => router.push('/alignments')} accessibilityRole="button">
        <Text style={styles.buttonText}>Planet alignments</Text>
      </Pressable>
      {!isPro ? (
        <Pressable style={styles.row} onPress={() => openPaywall('tonight')} accessibilityRole="button">
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>ISS and meteor showers</Text>
            <Text style={styles.muted}>Rise and set times for the Moon, plus flyovers, are in Pro.</Text>
          </View>
          <Text style={styles.time}>See Pro</Text>
        </Pressable>
      ) : null}
      {isPro && !SCREENSHOT_MODE ? (
        <>
      <Text style={styles.muted}>Next 24 hours for your location. Times are in your local time zone.</Text>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>ISS next flyover</Text>
          <Text style={styles.muted}>{pass === undefined ? 'Working it out…' : pass ? `Climbs ${pass.maxAlt.toFixed(0)}° high` : 'No good pass in the next 48 hours'}</Text>
        </View>
        {pass ? (
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.time}>{pass.rise.toLocaleDateString([], { weekday: 'short' })} {fmt(pass.rise)}</Text>
            <Text style={styles.time}>to {fmt(pass.set)}</Text>
          </View>
        ) : null}
      </View>
      {rows.map((r) => (
        <View key={r.name} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{r.name}</Text>
            <Text style={styles.muted}>
              {r.alt > 0 ? `Up now, ${r.alt.toFixed(0)}° high` : 'Below the horizon'} · mag {r.mag.toFixed(1)}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.time}>Rises {fmt(r.riseUtc)}</Text>
            <Text style={styles.time}>Sets {fmt(r.setUtc)}</Text>
          </View>
        </View>
      ))}
      <Text style={[styles.title, { textAlign: 'left', fontSize: 17, marginTop: 8 }]}>Meteor showers</Text>
      {showers.map((m) => (
        <View key={m.name} style={styles.row}>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{m.name}</Text>
            <Text style={styles.muted}>Up to {m.zhr}/hour · {m.moonNote}</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={styles.time}>{m.peak.toLocaleDateString([], { month: 'short', day: 'numeric' })}</Text>
            <Text style={styles.time}>{m.daysAway === 0 ? 'Peaks now' : `in ${m.daysAway} days`}</Text>
          </View>
        </View>
      ))}
        </>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NV.bg },
  center: { flex: 1, backgroundColor: NV.bg, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 14 },
  title: { color: NV.text, fontSize: 22, fontWeight: '800', textAlign: 'center' },
  muted: { color: NV.muted, fontSize: 13, textAlign: 'left', lineHeight: 18 },
  row: { flexDirection: 'row', backgroundColor: NV.raised, borderRadius: 16, borderWidth: 1, borderColor: NV.glassBorder, padding: 14, gap: 10 },
  name: { color: NV.text, fontSize: 16, fontWeight: '800' },
  time: { color: NV.accent, fontSize: 13, fontWeight: '700' },
  button: { backgroundColor: NV.accent, borderRadius: 22, paddingHorizontal: 26, paddingVertical: 12, minHeight: 44, justifyContent: 'center' },
  buttonText: { color: NV.ink, fontWeight: '800', fontSize: 15 },
});
