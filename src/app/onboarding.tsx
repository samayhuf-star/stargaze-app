import * as Haptics from 'expo-haptics';
import { Camera } from 'expo-camera';
import * as Location from 'expo-location';
import { DeviceMotion } from 'expo-sensors';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtFind, ArtNight, ArtSky } from '../components/OnboardArt';
import { enableAppOpenAds } from '../lib/ads/caps';
import { logOnboardingComplete, logOnboardingStep } from '../lib/analytics';
import { appGate } from '../lib/gate';
import {
  EXPERIENCE_OPTIONS,
  INTEREST_OPTIONS,
  ONBOARDING_PERMISSIONS,
  ONBOARDING_STEPS,
  type ExperienceLevel,
  type InterestId,
  readOnboardingProfile,
  saveOnboardingProfile,
  useOnboarded,
} from '../lib/onboarding';
import { applyOneSignalEngagement } from '../lib/onesignal-engagement';
import { usePro } from '../lib/purchases';
import { NV } from '../sky/theme';

const ARTS = [ArtSky, ArtFind, ArtNight, ArtSky, ArtFind, ArtNight, ArtSky, ArtFind, ArtNight] as const;

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = height < 740;
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [interests, setInterests] = useState<InterestId[]>(['stars', 'constellations']);
  const [experience, setExperience] = useState<ExperienceLevel>('casual');
  const list = useRef<FlatList<(typeof ONBOARDING_STEPS)[number]>>(null);
  const last = index === ONBOARDING_STEPS.length - 1;
  const { hasAllFeatures, ready, unconfigured } = usePro();
  const { complete } = useOnboarded();
  const stepNumber = index + 1;

  useEffect(() => {
    logOnboardingStep(stepNumber);
  }, [stepNumber]);

  useEffect(() => {
    void readOnboardingProfile().then((profile) => {
      if (!profile) return;
      if (profile.interests.length > 0) setInterests(profile.interests);
      setExperience(profile.experience);
    });
  }, []);

  const finish = async () => {
    await saveOnboardingProfile({ interests, experience });
    await applyOneSignalEngagement({ interests, experience });
    await enableAppOpenAds();
    logOnboardingComplete();
    await complete();
    const next = appGate({
      onboardedLoaded: true,
      purchasesReady: ready,
      onboarded: true,
      isPro: hasAllFeatures,
      purchasesConfigured: !unconfigured,
      paywallDismissed: false,
    });
    router.replace(next === 'paywall' ? '/paywall' : '/');
  };

  const go = (next: number) => {
    Haptics.selectionAsync().catch(() => {});
    list.current?.scrollToIndex({ index: next, animated: true });
  };

  const toggleInterest = (id: InterestId) => {
    Haptics.selectionAsync().catch(() => {});
    setInterests((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const requestLocation = async () => {
    try {
      await Location.requestForegroundPermissionsAsync();
    } catch {
      /* sky screen explains denied permission */
    }
    go(index + 1);
  };

  const requestSensors = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await Camera.requestCameraPermissionsAsync();
      await DeviceMotion.requestPermissionsAsync();
    } catch {
      /* optional permissions */
    }
    setBusy(false);
    go(index + 1);
  };

  const requestNotifications = async () => {
    await applyOneSignalEngagement({ interests, experience, requestPermission: true });
    await finish();
  };

  const onViewable = useCallback(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    if (viewableItems[0]?.index != null) setIndex(viewableItems[0].index);
  }, []);

  const step = ONBOARDING_STEPS[index];

  const primaryLabel = (() => {
    if (step?.id === 'location') return 'Enable location';
    if (step?.id === 'sensors') return busy ? 'Continuing…' : 'Enable camera & motion';
    if (step?.id === 'notifications') return 'Turn on sky alerts';
    if (last) return 'Continue';
    return 'Next';
  })();

  const onPrimary = () => {
    if (step?.id === 'location') {
      void requestLocation();
      return;
    }
    if (step?.id === 'sensors') {
      void requestSensors();
      return;
    }
    if (step?.id === 'notifications') {
      void requestNotifications();
      return;
    }
    if (last) void finish();
    else go(index + 1);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
      <View style={styles.topRow}>
        <Text style={styles.brand}>Stargaze Lite</Text>
        <Text style={styles.stepCount}>
          {stepNumber}/{ONBOARDING_STEPS.length}
        </Text>
      </View>

      <FlatList
        ref={list}
        data={[...ONBOARDING_STEPS]}
        horizontal
        pagingEnabled
        scrollEnabled={false}
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item, index: i }) => {
          const Art = ARTS[i] ?? ArtSky;
          return (
            <View style={[styles.page, { width }]}>
              <Art size={compact ? 150 : 210} />
              <Text style={styles.kicker}>{item.id.replace(/_/g, ' ')}</Text>
              <Text style={[styles.title, compact && styles.titleCompact]}>{item.title}</Text>
              <Text style={styles.body}>{item.body}</Text>

              {item.id === 'interests' ? (
                <View style={styles.card}>
                  {INTEREST_OPTIONS.map((option) => {
                    const on = interests.includes(option.id);
                    return (
                      <Pressable
                        key={option.id}
                        onPress={() => toggleInterest(option.id)}
                        style={[styles.chip, on && styles.chipOn]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                      >
                        <Text style={[styles.chipTitle, on && styles.chipTitleOn]}>{option.label}</Text>
                        <Text style={styles.chipHint}>{option.hint}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              {item.id === 'experience' ? (
                <View style={styles.card}>
                  {EXPERIENCE_OPTIONS.map((option) => {
                    const on = experience === option.id;
                    return (
                      <Pressable
                        key={option.id}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setExperience(option.id);
                        }}
                        style={[styles.row, on && styles.rowOn]}
                        accessibilityRole="button"
                      >
                        <Text style={[styles.rowTitle, on && styles.rowTitleOn]}>{option.label}</Text>
                        <Text style={styles.rowDetail}>{option.detail}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}

              {item.id === 'location' || item.id === 'sensors' ? (
                <View style={styles.card}>
                  {ONBOARDING_PERMISSIONS.map((perm) => (
                    <View key={perm.name} style={styles.perm}>
                      <Text style={styles.permName}>{perm.name}</Text>
                      <Text style={styles.permWhy}>{perm.why}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          );
        }}
      />

      <View style={styles.dots}>
        {ONBOARDING_STEPS.map((slide, i) => (
          <View key={slide.id} style={[styles.dot, i === index && styles.dotOn]} />
        ))}
      </View>

      <View style={styles.footer}>
        <Pressable onPress={onPrimary} disabled={busy} style={({ pressed }) => [styles.button, (pressed || busy) && styles.pressed]} accessibilityRole="button">
          <Text style={styles.buttonText}>{primaryLabel}</Text>
        </Pressable>
        {step?.id === 'notifications' || step?.id === 'location' || step?.id === 'sensors' ? (
          <Pressable onPress={finish} hitSlop={10} accessibilityRole="button" style={styles.linkHit}>
            <Text style={styles.link}>Not now</Text>
          </Pressable>
        ) : index > 0 ? (
          <Pressable onPress={() => go(index - 1)} hitSlop={10} style={styles.linkHit}>
            <Text style={styles.link}>Back</Text>
          </Pressable>
        ) : (
          <Pressable onPress={() => go(ONBOARDING_STEPS.length - 1)} hitSlop={10} style={styles.linkHit}>
            <Text style={styles.link}>Skip</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: NV.bg },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, height: 36 },
  brand: { color: NV.accent, fontSize: 13, fontWeight: '800', letterSpacing: 1.4, textTransform: 'uppercase' },
  stepCount: { color: NV.muted, fontSize: 13, fontWeight: '700' },
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, gap: 10 },
  kicker: { color: NV.accent, fontSize: 11, fontWeight: '800', letterSpacing: 1.1, textTransform: 'uppercase', marginTop: 2 },
  title: { color: NV.text, fontSize: 28, fontWeight: '800', textAlign: 'center', letterSpacing: -0.4, lineHeight: 34 },
  titleCompact: { fontSize: 24, lineHeight: 30 },
  body: { color: NV.muted, fontSize: 16, textAlign: 'center', lineHeight: 23 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 10, flexWrap: 'wrap', maxWidth: '92%' },
  dot: { width: 6, height: 6, borderRadius: 4, backgroundColor: 'rgba(245,248,255,0.22)' },
  dotOn: { width: 16, backgroundColor: NV.accent },
  footer: { paddingHorizontal: 24, gap: 8, alignItems: 'center' },
  button: { backgroundColor: NV.accent, borderRadius: 28, minHeight: 54, paddingVertical: 16, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: NV.ink, fontWeight: '800', fontSize: 17 },
  linkHit: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  link: { color: NV.text, fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.8 },
  card: { alignSelf: 'stretch', backgroundColor: NV.raised, borderRadius: 18, borderWidth: 1, borderColor: NV.glassBorder, padding: 8, marginTop: 4 },
  chip: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 6, borderWidth: 1, borderColor: 'transparent' },
  chipOn: { backgroundColor: 'rgba(124, 196, 255, 0.14)', borderColor: NV.accent },
  chipTitle: { color: NV.text, fontSize: 16, fontWeight: '800' },
  chipTitleOn: { color: NV.accent },
  chipHint: { color: NV.muted, fontSize: 13, marginTop: 2 },
  row: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 6 },
  rowOn: { backgroundColor: 'rgba(124, 196, 255, 0.14)' },
  rowTitle: { color: NV.text, fontSize: 16, fontWeight: '800' },
  rowTitleOn: { color: NV.accent },
  rowDetail: { color: NV.muted, fontSize: 13, marginTop: 2 },
  perm: { paddingHorizontal: 8, paddingVertical: 6 },
  permName: { color: NV.text, fontSize: 15, fontWeight: '800' },
  permWhy: { color: NV.muted, fontSize: 13, marginTop: 1 },
});