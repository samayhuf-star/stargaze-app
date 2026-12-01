import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRIVACY_URL, TERMS_URL } from '../lib/config';
import type { PlanId } from '../lib/plans';
import { COLORS } from '../sky/theme';

export type PaywallPlanView = {
  id: PlanId;
  title: string;
  price: string;
  periodLabel: string;
  detail: string;
  badge?: string;
};

type Props = {
  plans: PaywallPlanView[];
  selected: PlanId;
  busy: boolean;
  cta: string;
  ineligibleNote: string | null;
  legal: string;
  onSelect: (id: PlanId) => void;
  onPurchase: () => void;
  onRestore: () => void;
  onClose: () => void;
};

export function Paywall({ plans, selected, busy, cta, ineligibleNote, legal, onSelect, onPurchase, onRestore, onClose }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }} />
        <Pressable onPress={onClose} hitSlop={12} style={styles.close} accessibilityRole="button" accessibilityLabel="Close" disabled={busy}>
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Stargaze Pro</Text>
        <Text style={styles.subtitle}>The full sky map on your phone.</Text>
        <Text style={styles.features}>About 2,850 stars, 110 Messier objects, live ISS tracking, the Tonight planner, and time travel up to 12 hours.</Text>

        <View accessibilityRole="radiogroup" style={styles.plans}>
          {plans.map((plan) => {
            const on = plan.id === selected;
            return (
              <Pressable
                key={plan.id}
                onPress={() => onSelect(plan.id)}
                disabled={busy}
                accessibilityRole="radio"
                accessibilityState={{ selected: on, disabled: busy }}
                accessibilityLabel={`${plan.title}, ${plan.price} ${plan.periodLabel}. ${plan.detail}`}
                style={[styles.plan, on && styles.planOn]}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <View style={styles.planTitleRow}>
                    <Text style={styles.planTitle}>{plan.title}</Text>
                    {plan.badge ? <Text style={styles.badge}>{plan.badge}</Text> : null}
                  </View>
                  <Text style={styles.planDetail}>{plan.detail}</Text>
                </View>
                <View style={styles.priceCol}>
                  <Text style={styles.price}>{plan.price}</Text>
                  <Text style={styles.period}>{plan.periodLabel}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {ineligibleNote ? <Text style={styles.note}>{ineligibleNote}</Text> : null}

        <Pressable
          onPress={onPurchase}
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
          style={({ pressed }) => [styles.button, { opacity: busy ? 0.6 : pressed ? 0.8 : 1 }]}
        >
          <Text style={styles.buttonText}>{busy ? 'Please wait…' : cta}</Text>
        </Pressable>

        <Pressable onPress={onRestore} disabled={busy} hitSlop={8} accessibilityRole="button" style={styles.restore}>
          <Text style={styles.restoreText}>Restore Purchases</Text>
        </Pressable>

        <Text style={styles.legal}>{legal}</Text>

        <View style={styles.links}>
          <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8} accessibilityRole="link">
            <Text style={styles.link}>Privacy Policy</Text>
          </Pressable>
          <Text style={styles.linkDot}>·</Text>
          <Pressable onPress={() => Linking.openURL(TERMS_URL)} hitSlop={8} accessibilityRole="link">
            <Text style={styles.link}>Terms of Use</Text>
          </Pressable>
        </View>

        <Pressable onPress={onClose} disabled={busy} hitSlop={8} accessibilityRole="button" style={styles.notNow}>
          <Text style={styles.notNowText}>Not now</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#070b1e' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18 },
  close: { minWidth: 44, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' },
  closeText: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  content: { paddingHorizontal: 22, paddingBottom: 12, gap: 14 },
  title: { color: COLORS.text, fontSize: 28, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: COLORS.text, fontSize: 16, textAlign: 'center', marginTop: -6 },
  features: { color: COLORS.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  plans: { gap: 10 },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.panel,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.panelBorder,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 72,
  },
  planOn: { borderColor: COLORS.accent, backgroundColor: 'rgba(127,178,255,0.14)' },
  planTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  planTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  badge: { color: '#04101f', backgroundColor: COLORS.accent, overflow: 'hidden', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2, fontSize: 11, fontWeight: '800' },
  planDetail: { color: COLORS.muted, fontSize: 13 },
  priceCol: { alignItems: 'flex-end' },
  price: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  period: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  note: { color: COLORS.text, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  button: { backgroundColor: COLORS.accent, borderRadius: 28, paddingVertical: 16, alignItems: 'center', marginTop: 2 },
  buttonText: { color: '#04101f', fontWeight: '800', fontSize: 17 },
  restore: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  restoreText: { color: COLORS.accent, fontSize: 16, fontWeight: '700' },
  legal: { color: '#c5d0ea', fontSize: 13, lineHeight: 19 },
  links: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 },
  link: { color: COLORS.accent, fontSize: 15, fontWeight: '700', textDecorationLine: 'underline' },
  linkDot: { color: COLORS.muted, fontSize: 15 },
  notNow: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  notNowText: { color: COLORS.muted, fontSize: 15, fontWeight: '700' },
});
