import { Pressable, StyleSheet, Text, View } from 'react-native';
import { NIGHT_RED, NV } from '../sky/theme';

type Props = {
  name: string;
  /** Arrow angle (0 = up, clockwise) and distance in degrees; null when the target is on screen. */
  guide: { angle: number; dist: number } | null;
  below: boolean;
  night?: boolean;
  onClear: () => void;
};

/** Direction arrow shown while a Find target is active. */
export function GuideOverlay({ name, guide, below, night, onClear }: Props) {
  const accent = night ? NIGHT_RED.accent : NV.accent;
  const text = below ? `${name} is below the horizon right now` : guide ? `${name} · ${Math.round(guide.dist)}° away` : `${name} is on screen`;
  return (
    <View style={styles.wrap} pointerEvents="box-none">
      {guide && !below ? (
        <View style={[styles.arrowBox, { transform: [{ rotate: `${guide.angle}deg` }] }]} pointerEvents="none">
          <Text style={[styles.arrow, { color: accent }]}>▲</Text>
        </View>
      ) : null}
      <Pressable onPress={onClear} style={[styles.chip, { borderColor: accent, backgroundColor: night ? 'rgba(20,0,0,0.82)' : NV.glass }]} accessibilityRole="button" accessibilityLabel={`Stop pointing to ${name}`}>
        <Text style={[styles.chipText, { color: night ? NIGHT_RED.label : NV.text }]}>{text}</Text>
        <Text style={[styles.close, { color: accent }]}>✕</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  arrowBox: { position: 'absolute', width: 210, height: 210, alignItems: 'center' },
  arrow: { fontSize: 36, opacity: 0.95 },
  chip: {
    position: 'absolute',
    top: '22%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 22,
    paddingLeft: 16,
    paddingRight: 12,
    paddingVertical: 10,
    minHeight: 44,
  },
  chipText: { fontSize: 14, fontWeight: '700' },
  close: { fontSize: 14, fontWeight: '800' },
});
