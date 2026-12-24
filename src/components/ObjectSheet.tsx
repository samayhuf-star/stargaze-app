import { router } from 'expo-router';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NV } from '../sky/theme';
import type { SkyObject } from '../sky/types';

const KIND: Record<SkyObject['kind'], string> = { star: 'Star', planet: 'Planet', sun: 'Sun', moon: 'Moon', dso: 'Deep-sky object', sat: 'Space station' };
const compass = (az: number) => ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'][Math.round(az / 22.5) % 16];

type Props = { obj: SkyObject | null; favorite: boolean; onToggleFavorite: () => void; onFind: () => void; onClose: () => void };

export function ObjectSheet({ obj, favorite, onToggleFavorite, onFind, onClose }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={!!obj} animationType="slide" transparent onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        {obj ? (
          <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]} onPress={() => {}}>
            <View style={styles.handle} />
            <View style={styles.head}>
              <Text style={styles.title}>{obj.name}</Text>
              {obj.kind !== 'sun' ? (
                <Pressable onPress={onToggleFavorite} hitSlop={12} accessibilityRole="button" accessibilityLabel={favorite ? 'Remove from favourites' : 'Add to favourites'}>
                  <Text style={{ color: NV.accent, fontSize: 24 }}>{favorite ? '★' : '☆'}</Text>
                </Pressable>
              ) : null}
            </View>
            <View style={styles.chipRow}>
              <Text style={[styles.chip, obj.alt >= 0 ? styles.chipOn : styles.chipOff]}>{obj.alt >= 0 ? 'Above horizon' : 'Below horizon'}</Text>
              <Text style={styles.chip}>{KIND[obj.kind]}</Text>
            </View>
            <View style={styles.rows}>
              <Row k="Altitude" v={`${obj.alt.toFixed(0)}°`} />
              <Row k="Direction" v={`${compass(obj.az)} (${obj.az.toFixed(0)}°)`} />
              {obj.kind !== 'sun' ? <Row k="Magnitude" v={obj.mag.toFixed(1)} /> : null}
            </View>
            {obj.detail ? <Text style={styles.detail}>{obj.detail}</Text> : null}
            <View style={styles.btns}>
              <Pressable style={styles.cta} onPress={() => { onFind(); onClose(); }} accessibilityRole="button"><Text style={styles.ctaText}>Find in sky</Text></Pressable>
              {obj.kind === 'planet' ? (
                <Pressable style={styles.ghost} onPress={() => { onClose(); router.push(`/planet/${obj.id}`); }} accessibilityRole="button"><Text style={styles.ghostText}>Planet details</Text></Pressable>
              ) : null}
            </View>
          </Pressable>
        ) : null}
      </Pressable>
    </Modal>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.k}>{k}</Text>
      <Text style={styles.v}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { backgroundColor: NV.raised, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderWidth: 1, borderColor: NV.glassBorder, paddingHorizontal: 22, paddingTop: 10, gap: 14 },
  handle: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: 'rgba(245,248,255,0.28)' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: NV.text, fontSize: 30, fontWeight: '800', letterSpacing: -0.5, flexShrink: 1 },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: { color: NV.muted, fontSize: 12, fontWeight: '800', borderWidth: 1, borderColor: NV.glassBorder, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden' },
  chipOn: { color: NV.ink, backgroundColor: NV.accent, borderColor: NV.accent },
  chipOff: { color: NV.muted },
  rows: { backgroundColor: NV.glass, borderRadius: 16, borderWidth: 1, borderColor: NV.glassBorder },
  row: { flexDirection: 'row', justifyContent: 'space-between', padding: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: NV.glassBorder },
  k: { color: NV.muted, fontSize: 15 },
  v: { color: NV.text, fontSize: 15, fontWeight: '700' },
  detail: { color: NV.muted, fontSize: 14, lineHeight: 20 },
  btns: { gap: 10 },
  cta: { backgroundColor: NV.accent, borderRadius: 16, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: NV.ink, fontSize: 17, fontWeight: '800' },
  ghost: { borderWidth: 1, borderColor: NV.accent, borderRadius: 16, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  ghostText: { color: NV.accent, fontSize: 16, fontWeight: '700' },
});
