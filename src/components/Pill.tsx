import { Pressable, StyleSheet, Text } from 'react-native';
import { NIGHT_RED, NV } from '../sky/theme';

type Props = { label: string; active?: boolean; night?: boolean; onPress: () => void; badge?: string };

export function Pill({ label, active, night, onPress, badge }: Props) {
  const accent = night ? NIGHT_RED.accent : NV.accent;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [
        styles.pill,
        {
          borderColor: active ? accent : NV.glassBorder,
          backgroundColor: active ? (night ? 'rgba(255,90,76,0.16)' : NV.accentSoft) : NV.glass,
          opacity: pressed ? 0.75 : 1,
        },
      ]}
    >
      <Text style={[styles.text, { color: active ? accent : NV.text }]}>{label}</Text>
      {badge ? <Text style={[styles.badge, { color: accent }]}>{badge}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 40,
    borderRadius: 20,
    borderWidth: 1,
  },
  text: { fontSize: 13, fontWeight: '700', letterSpacing: 0.2 },
  badge: { fontSize: 9, fontWeight: '800', letterSpacing: 0.6 },
});
