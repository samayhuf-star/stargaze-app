import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NIGHT_RED, NV } from '../sky/theme';
import type { SkyObject } from '../sky/types';

const KIND: Record<SkyObject['kind'], string> = { star: 'Star', planet: 'Planet', sun: 'Sun', moon: 'Moon', dso: 'Deep-sky object', sat: 'Space station' };

const compass = (az: number) => ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'][Math.round(az / 22.5) % 16];

export function InfoCard({ obj, night, favorite, onToggleFavorite }: { obj: SkyObject; night?: boolean; favorite?: boolean; onToggleFavorite?: () => void }) {
  const accent = night ? NIGHT_RED.accent : NV.accent;
  const above = obj.alt >= 0;
  return (
    <View style={[styles.card, { borderColor: night ? 'rgba(255,90,76,0.45)' : NV.glassBorder }]}>
      <View style={styles.row}>
        <Text style={[styles.title, { color: night ? NIGHT_RED.label : NV.text }]}>{obj.name}</Text>
        <View style={styles.actions}>
          <Text style={[styles.kind, { color: accent, borderColor: accent }]}>{KIND[obj.kind]}</Text>
          {onToggleFavorite && obj.kind !== 'sun' ? (
            <Pressable onPress={onToggleFavorite} hitSlop={12} accessibilityRole="button" accessibilityLabel={favorite ? `Remove ${obj.name} from favourites` : `Add ${obj.name} to favourites`}>
              <Text style={{ color: accent, fontSize: 20 }}>{favorite ? '★' : '☆'}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
      <Text style={[styles.line, night && { color: NIGHT_RED.label }]}>
        {above ? `${obj.alt.toFixed(0)}° above the horizon, toward ${compass(obj.az)} (${obj.az.toFixed(0)}°)` : 'Below the horizon right now'}
        {obj.kind !== 'sun' ? ` · mag ${obj.mag.toFixed(1)}` : ''}
      </Text>
      {obj.detail ? <Text style={[styles.line, night && { color: NIGHT_RED.label }]}>{obj.detail}</Text> : null}
      {obj.kind === 'planet' ? (
        <Pressable onPress={() => router.push(`/planet/${obj.id}`)} accessibilityRole="button" accessibilityLabel={`Planet details for ${obj.name}`}>
          <Text style={{ color: accent, fontWeight: '800', fontSize: 14 }}>Details</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: NV.glass, borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 12, gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 18, fontWeight: '800', flexShrink: 1, letterSpacing: -0.2 },
  kind: { fontSize: 11, fontWeight: '800', letterSpacing: 0.4, borderWidth: 1, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, overflow: 'hidden' },
  line: { color: NV.muted, fontSize: 13, lineHeight: 18 },
});
