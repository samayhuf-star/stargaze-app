import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NIGHT_RED, NV } from '../sky/theme';

type Props = { targetName: string | null; night?: boolean; onConfirm: () => void; onCancel: () => void };

/** Sky Align banner plus a centre crosshair. The user lines the crosshair up with the named object and taps Align. */
export function AlignBar({ targetName, night, onConfirm, onCancel }: Props) {
  const accent = night ? NIGHT_RED.accent : NV.accent;
  const ink = night ? '#1A0504' : NV.ink;
  return (
    <>
      <View style={styles.crossWrap} pointerEvents="none">
        <View style={[styles.cross, { borderColor: accent }]} />
        <View style={[styles.dot, { backgroundColor: accent }]} />
      </View>
      <View style={[styles.bar, { borderColor: accent, backgroundColor: night ? 'rgba(20,0,0,0.88)' : NV.glass }]}>
        {targetName ? (
          <>
            <Text style={[styles.kicker, { color: accent }]}>Guide</Text>
            <Text style={[styles.title, night && { color: NIGHT_RED.label }]}>Sky Align</Text>
            <Text style={[styles.body, night && { color: NIGHT_RED.label }]}>Point the circle at {targetName} (ringed on the map), then tap Align.</Text>
            <View style={styles.row}>
              <Pressable onPress={onConfirm} style={[styles.btn, { backgroundColor: accent }]} accessibilityRole="button">
                <Text style={[styles.btnText, { color: ink }]}>Align</Text>
              </Pressable>
              <Pressable onPress={onCancel} style={[styles.btnGhost, { borderColor: accent }]} accessibilityRole="button">
                <Text style={[styles.btnText, { color: night ? NIGHT_RED.label : NV.text }]}>Cancel</Text>
              </Pressable>
            </View>
          </>
        ) : (
          <>
            <Text style={[styles.title, night && { color: NIGHT_RED.label }]}>Nothing bright to align with</Text>
            <Text style={[styles.body, night && { color: NIGHT_RED.label }]}>Sky Align needs the Moon, a bright planet or a bright star above the horizon. Try again after dusk.</Text>
            <Pressable onPress={onCancel} style={[styles.btnGhost, { borderColor: accent }]} accessibilityRole="button">
              <Text style={[styles.btnText, { color: night ? NIGHT_RED.label : NV.text }]}>OK</Text>
            </Pressable>
          </>
        )}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  crossWrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  cross: { width: 64, height: 64, borderRadius: 32, borderWidth: 1.5 },
  dot: { position: 'absolute', width: 5, height: 5, borderRadius: 3 },
  bar: { position: 'absolute', left: 16, right: 16, top: '28%', borderWidth: 1, borderRadius: 20, padding: 16, gap: 8 },
  kicker: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase' },
  title: { color: NV.text, fontSize: 18, fontWeight: '800' },
  body: { color: NV.muted, fontSize: 13, lineHeight: 18 },
  row: { flexDirection: 'row', gap: 10, marginTop: 4 },
  btn: { borderRadius: 18, paddingHorizontal: 22, paddingVertical: 12, minHeight: 44, justifyContent: 'center' },
  btnGhost: { borderRadius: 18, paddingHorizontal: 18, paddingVertical: 12, borderWidth: 1, alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  btnText: { fontWeight: '800', fontSize: 15 },
});