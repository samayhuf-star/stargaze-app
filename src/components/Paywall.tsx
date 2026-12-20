import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { logPaywallShown } from '../lib/analytics';
import { ActivityIndicator, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PRIVACY_URL, TERMS_URL } from '../lib/config';
import {
  BENEFITS,
  COPY,
  buildPlans,
  ctaLabel,
  legalCopy,
  preferredPlan,
  reassurance,
  type DisplayPlan,
  type Eligibility,
  type OfferStatus,
  type RawPackage,
} from '../lib/paywall';
import { COLORS } from '../sky/theme';
import { storeText } from '../lib/androidBilling';

type Props = {
  packages: readonly RawPackage[];
  status: OfferStatus;
  eligibility: Readonly<Record<string, Eligibility>>;
  busy: boolean;
  onPurchase: (productIdentifier: string) => void;
  onRestore: () => void;
  onRetry: () => void;
  /** Dismiss control for the in-app sheet. The post-onboarding gate passes false. */
  dismissible?: boolean;
  onDismiss?: () => void;
  analyticsSource?: string;
};

const STARS: { top: `${number}%`; left: `${number}%`; size: number; opacity: number }[] = [
  { top: '4%', left: '14%', size: 2, opacity: 0.85 },
  { top: '8%', left: '72%', size: 3, opacity: 0.45 },
  { top: '16%', left: '88%', size: 2, opacity: 0.7 },
  { top: '22%', left: '8%', size: 2, opacity: 0.4 },
  { top: '38%', left: '92%', size: 2, opacity: 0.55 },
  { top: '61%', left: '6%', size: 3, opacity: 0.35 },
];

function openExternal(url: string) {
  Linking.openURL(url).catch(() => {});
}

function tap() {
  Haptics.selectionAsync().catch(() => {});
}

export function PaywallScreen({
  packages,
  status,
  eligibility,
  busy,
  onPurchase,
  onRestore,
  onRetry,
  onDismiss,
  dismissible = true,
  analyticsSource = 'unknown',
}: Props) {
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const compact = height < 740 || width < 360;
  const mountAt = useRef(0);
  const loggedShown = useRef(false);
  useEffect(() => {
    mountAt.current = Date.now();
  }, []);
  const plans = useMemo(() => buildPlans(packages, status, eligibility), [packages, status, eligibility]);
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const selected = plans.find((plan) => plan.key === pickedKey) ?? preferredPlan(plans);
  const label = ctaLabel(selected, status);
  const canBuy = !!selected?.purchasable && !!selected.productIdentifier;
  const enabled = !busy && canBuy;

  useEffect(() => {
    if (loggedShown.current || plans.length === 0) return;
    loggedShown.current = true;
    logPaywallShown(analyticsSource, Date.now() - mountAt.current);
  }, [analyticsSource, plans.length]);

  const onPrimary = () => {
    if (busy) return;
    tap();
    if (!selected?.productIdentifier) {
      onRetry();
      return;
    }
    onPurchase(selected.productIdentifier);
  };

  const showClose = dismissible && !!onDismiss;

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 12) }]} testID="paywall-screen">
      {showClose ? (
        <Pressable
          testID="paywall-close"
          accessibilityRole="button"
          accessibilityLabel="Close"
          hitSlop={8}
          onPress={() => {
            tap();
            onDismiss?.();
          }}
          style={[styles.close, { top: Math.max(insets.top, 8) }]}
        >
          <Text style={styles.closeMark} accessibilityElementsHidden importantForAccessibility="no">
            ×
          </Text>
          <Text style={styles.closeLabel}>Close</Text>
        </Pressable>
      ) : null}
      <StarField />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingTop: 28, paddingBottom: compact ? 8 : 16 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.eyebrow}>{COPY.eyebrow}</Text>
        <Text style={[styles.headline, compact && styles.headlineCompact]} accessibilityRole="header">
          {COPY.headline}
        </Text>
        <Text style={styles.subhead}>{Platform.OS === 'android' ? 'Remove all ads and unlock the full sky.' : COPY.subhead}</Text>

        <View style={styles.benefitCard}>
          {BENEFITS.map((benefit, index) => (
            <View key={benefit.kicker} style={index > 0 ? styles.benefitDivider : undefined}>
              <Text style={styles.kicker}>{benefit.kicker}</Text>
              <Text style={styles.benefitTitle}>{benefit.title}</Text>
              <Text style={styles.benefitBody}>{benefit.body}</Text>
            </View>
          ))}
        </View>

        <View style={styles.plans}>
          {plans.map((plan) => (
            <PlanRow
              key={plan.key}
              plan={plan}
              selected={selected?.key === plan.key}
              onPress={() => {
                if (busy) return;
                tap();
                setPickedKey(plan.key);
              }}
            />
          ))}
        </View>

        <Text style={styles.legal}>{storeText(legalCopy(selected), Platform.OS)}</Text>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 10) + 8 }]}>
        <Text style={styles.reassure}>{storeText(reassurance(selected, status), Platform.OS)}</Text>
        <Pressable
          testID="paywall-cta"
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityState={{ disabled: !enabled }}
          disabled={!enabled}
          onPress={onPrimary}
          style={({ pressed }) => [styles.cta, !enabled && styles.ctaDisabled, pressed && enabled && styles.pressed]}
        >
          {busy ? <ActivityIndicator color="#04101f" /> : <Text style={styles.ctaText}>{label}</Text>}
        </Pressable>
        {dismissible ? (
          <Pressable
            testID="paywall-dismiss"
            accessibilityRole="button"
            accessibilityLabel={COPY.continueFree}
            onPress={() => {
              tap();
              onDismiss?.();
            }}
            style={({ pressed }) => [styles.dismiss, pressed && styles.pressed]}
          >
            <Text style={styles.dismissText}>{COPY.continueFree}</Text>
          </Pressable>
        ) : null}
        <View style={styles.links}>
          <Pressable testID="paywall-restore" accessibilityRole="button" disabled={busy} hitSlop={8} onPress={onRestore} style={styles.linkHit}>
            <Text style={[styles.link, busy && styles.linkDisabled]}>{COPY.restore}</Text>
          </Pressable>
          <Pressable testID="paywall-terms" accessibilityRole="link" accessibilityLabel="Terms of Use" hitSlop={8} onPress={() => openExternal(TERMS_URL)} style={styles.linkHit}>
            <Text style={styles.link}>{COPY.terms}</Text>
          </Pressable>
          <Pressable testID="paywall-privacy" accessibilityRole="link" accessibilityLabel="Privacy Policy" hitSlop={8} onPress={() => openExternal(PRIVACY_URL)} style={styles.linkHit}>
            <Text style={styles.link}>{COPY.privacy}</Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function StarField() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {STARS.map((star) => (
        <View
          key={`${star.top}-${star.left}`}
          style={{
            position: 'absolute',
            top: star.top,
            left: star.left,
            width: star.size,
            height: star.size,
            borderRadius: star.size,
            backgroundColor: '#d6e4ff',
            opacity: star.opacity,
          }}
        />
      ))}
    </View>
  );
}

function PlanRow({ plan, selected, onPress }: { plan: DisplayPlan; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      testID={`paywall-plan-${plan.kind}`}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${plan.title}. ${plan.price}. ${plan.detail}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.plan,
        plan.kind === 'yearly' && styles.planFeatured,
        selected && styles.planOn,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.radio, selected && styles.radioOn]}>{selected ? <View style={styles.radioDot} /> : null}</View>
      <View style={styles.planCopy}>
        <View style={styles.planTop}>
          <Text style={styles.planTitle}>{plan.title}</Text>
          {plan.badge ? <Text style={styles.badge}>{plan.badge}</Text> : null}
        </View>
        <Text style={styles.planDetail}>{plan.detail}</Text>
      </View>
      <Text style={styles.planPrice}>{plan.price}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#03050d' },
  close: {
    position: 'absolute',
    right: 12,
    zIndex: 10,
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: 'rgba(245,248,255,0.35)',
    backgroundColor: 'rgba(10,15,31,0.92)',
  },
  closeMark: { color: COLORS.text, fontSize: 22, lineHeight: 24, fontWeight: '600' },
  closeLabel: { color: COLORS.text, fontSize: 15, fontWeight: '800', letterSpacing: 0.2 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, gap: 12 },
  eyebrow: { color: COLORS.accent, fontSize: 12, fontWeight: '800', letterSpacing: 1.4, textTransform: 'uppercase', marginTop: 6 },
  headline: { color: COLORS.text, fontSize: 32, fontWeight: '800', letterSpacing: -0.4, lineHeight: 38 },
  headlineCompact: { fontSize: 26, lineHeight: 31 },
  subhead: { color: COLORS.muted, fontSize: 16, lineHeight: 22, marginTop: -4 },
  benefitCard: {
    backgroundColor: COLORS.panel,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.panelBorder,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  benefitDivider: { borderTopWidth: 1, borderTopColor: COLORS.panelBorder },
  kicker: { color: COLORS.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.1, textTransform: 'uppercase', marginTop: 10 },
  benefitTitle: { color: COLORS.text, fontSize: 15, fontWeight: '700', marginTop: 2 },
  benefitBody: { color: COLORS.muted, fontSize: 13, lineHeight: 18, marginTop: 2, marginBottom: 10 },
  plans: { gap: 8 },
  plan: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.panel,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: COLORS.panelBorder,
    paddingHorizontal: 12,
    paddingVertical: 12,
    minHeight: 64,
  },
  planFeatured: { borderWidth: 2, borderColor: COLORS.accent },
  planOn: { borderColor: COLORS.accent, backgroundColor: 'rgba(127,178,255,0.12)' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: COLORS.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: COLORS.accent },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.accent },
  planCopy: { flex: 1, gap: 2 },
  planTop: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  planTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800' },
  badge: {
    color: '#04101f',
    backgroundColor: COLORS.accent,
    overflow: 'hidden',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.3,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 8,
  },
  planDetail: { color: COLORS.muted, fontSize: 12, lineHeight: 16 },
  planPrice: { color: COLORS.text, fontSize: 15, fontWeight: '800', flexShrink: 0, maxWidth: '42%', textAlign: 'right' },
  note: { color: COLORS.muted, fontSize: 12, lineHeight: 17, textAlign: 'center' },
  legal: { color: COLORS.muted, fontSize: 11, lineHeight: 16 },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(160,190,255,0.12)',
    backgroundColor: '#070b16',
  },
  reassure: { color: COLORS.text, fontSize: 13, lineHeight: 18, textAlign: 'center', fontWeight: '600' },
  cta: {
    backgroundColor: COLORS.accent,
    borderRadius: 28,
    minHeight: 54,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  ctaDisabled: { opacity: 0.45 },
  ctaText: { color: '#04101f', fontSize: 17, fontWeight: '800' },
  dismiss: {
    minHeight: 48,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: COLORS.panelBorder,
    backgroundColor: 'rgba(255,255,255,0.04)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  dismissText: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 6 },
  linkHit: { minHeight: 44, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  link: { color: COLORS.accent, fontSize: 13, fontWeight: '700' },
  linkDisabled: { opacity: 0.4 },
  pressed: { opacity: 0.8 },
});
