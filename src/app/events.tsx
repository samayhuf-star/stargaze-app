import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { setTonightAlert } from '../lib/tonight-alert';
import { usePersisted } from '../lib/storage';
import { upcomingEvents } from '../sky/events';
import { NV } from '../sky/theme';

const ICON: Record<string, string> = { moon: '◐', shower: '✦', season: '☼', eclipse: '●' };

export default function EventsScreen() {
  const insets = useSafeAreaInsets();
  const [alertOn, setAlertOn] = usePersisted<boolean>('tonight-alert-v1', false);
  const [now] = useState(() => new Date());
  const [events, setEvents] = useState<ReturnType<typeof upcomingEvents>>([]);
  useEffect(() => {
    const t = setTimeout(() => setEvents(upcomingEvents(now, 120)), 0);
    return () => clearTimeout(t);
  }, [now]);
  const rows = useMemo(() => events.slice(0, 40), [events]);

  const toggle = async (v: boolean) => {
    const ok = await setTonightAlert(v);
    if (v && !ok) {
      Alert.alert('Alerts are off', 'Allow notifications for Stargaze in Settings to get a nightly heads-up.');
      return;
    }
    setAlertOn(v);
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 32, paddingHorizontal: 20, gap: 10 }}>
      <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back"><Text style={styles.link}>‹ Back</Text></Pressable>
      <Text style={styles.title}>Sky events</Text>
      <View style={styles.alertCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>Tonight alert, 8 PM</Text>
          <Text style={styles.muted}>A short note about what is worth looking up for that evening.</Text>
        </View>
        <Switch value={alertOn} onValueChange={toggle} trackColor={{ true: NV.accent }} />
      </View>
      {rows.map((e) => (
        <View key={e.id} style={styles.row}>
          <Text style={styles.icon}>{ICON[e.kind]}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{e.title}</Text>
            <Text style={styles.muted}>{e.note}</Text>
          </View>
          <Text style={styles.date}>{e.date.toLocaleDateString([], { month: 'short', day: 'numeric' })}</Text>
        </View>
      ))}
      <Text style={styles.muted}>Dates are shown in your phone’s time zone.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NV.bg },
  link: { color: NV.accent, fontSize: 16, fontWeight: '700' },
  title: { color: NV.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.5 },
  alertCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: NV.accentSoft, borderRadius: 18, borderWidth: 1, borderColor: NV.accent, padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: NV.raised, borderRadius: 16, borderWidth: 1, borderColor: NV.glassBorder, padding: 14 },
  icon: { color: NV.accent, fontSize: 22, width: 28, textAlign: 'center' },
  name: { color: NV.text, fontSize: 16, fontWeight: '800' },
  muted: { color: NV.muted, fontSize: 13, lineHeight: 18 },
  date: { color: NV.accent, fontSize: 14, fontWeight: '800' },
});
