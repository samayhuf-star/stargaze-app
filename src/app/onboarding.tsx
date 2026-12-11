import * as Haptics from 'expo-haptics';
import { Camera } from 'expo-camera';
import * as Location from 'expo-location';
import { DeviceMotion } from 'expo-sensors';
import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtFind, ArtNight, ArtSky } from '../components/OnboardArt';
import { logAnalyticsEvent } from '../lib/analytics';
import { appGate } from '../lib/gate';
import { ONBOARDING_PERMISSIONS, ONBOARDING_SLIDES, useOnboarded } from '../lib/onboarding';
import { usePro } from '../lib/purchases';
import { NV } from '../sky/theme';

const ARTS = [ArtSky, ArtFind, ArtNight] as const;

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = height < 740;
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const list = useRef<FlatList<(typeof ONBOARDING_SLIDES)[number]>>(null);
  const last = index === ONBOARDING_SLIDES.length - 1;
  const { isPro, ready, unconfigured } = usePro();
  const { complete } = useOnboarded();

  const finish = async () => {
    await complete();
    void logAnalyticsEvent('onboarding_complete');
    const next = appGate({
      onboardedLoaded: true,
      purchasesReady: ready,
      onboarded: true,
      isPro,
      purchasesConfigured: !unconfigured,
      paywallDismissed: false,
    });
    router.replace(next === 'paywall' ? { pathname: '/paywall', params: { placement: 'post_onboarding' } } : '/');
  };
  const go = (next: number) => {
    Haptics.selectionAsync().catch(() => {});
    list.current?.scrollToIndex({ index: next, animated: true });
  };
  const allow = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await Location.requestForegroundPermissionsAsync();
      await Camera.requestCameraPermissionsAsync();
      await DeviceMotion.requestPermissionsAsync();
    } catch {
      /* the sky screen explains any denied permission */
    }
    await finish();
  };

  const onViewable = useCallback(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    if (viewableItems[0]?.index != null) setIndex(viewableItems[0].index);
  }, []);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
      <View style={styles.topRow}>
        <Text style={styles.brand}>Stargaze</Text>
        {!last ? (
          <Pressable onPress={() => go(ONBOARDING_SLIDES.length - 1)} hitSlop={12} accessibilityRole="button">
            <Text style={styles.skip}>Skip</Text>
          </Pressable>
        ) : (
          <View />
        )}
      </View>

      <FlatList
        ref={list}
        data={[...ONBOARDING_SLIDES]}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(item) => item.id}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item, index: i }) => {
          const Art = ARTS[i] ?? ArtSky;
          return (
            <View style={[styles.page, { width }]}>
              <Art size={compact ? 168 : 230} />
              <Text style={[styles.kicker, i === 2 && styles.kickerNight]}>{i === 0 ? 'Live sky' : i === 1 ? 'Guide' : 'Outdoors'}</Text>
              <Text style={[styles.title, compact && styles.titleCompact]}>{item.title}</Text>
              <Text style={styles.body}>{item.body}</Text>
              {item.id === 'night' ? (
                <View style={styles.permCard}>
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
        {ONBOARDING_SLIDES.map((slide, i) => (
          <View key={slide.id} style={[styles.dot, i === index && styles.dotOn]} />
        ))}
      </View>

      <View style={styles.footer}>
        {last ? (
          <>
            <Pressable onPress={allow} disabled={busy} style={({ pressed }) => [styles.button, (pressed || busy) && styles.pressed]} accessibilityRole="button">
              <Text style={styles.buttonText}>{busy ? 'Starting…' : 'Allow and start'}</Text>
            </Pressable>
            <Pressable onPress={finish} hitSlop={10} accessibilityRole="button" style={styles.linkHit}>
              <Text style={styles.link}>Not now</Text>
            </Pressable>
          </>
        ) : (
          <Pressable onPress={() => go(index + 1)} style={({ pressed }) => [styles.button, pressed && styles.pressed]} accessibilityRole="button">
            <Text style={styles.buttonText}>Next</Text>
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
  skip: { color: NV.text, fontSize: 15, fontWeight: '700' },
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 10 },
  kicker: { color: NV.accent, fontSize: 12, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 4 },
  kickerNight: { color: '#ff8a7c' },
  title: { color: NV.text, fontSize: 30, fontWeight: '800', textAlign: 'center', letterSpacing: -0.4, lineHeight: 36 },
  titleCompact: { fontSize: 26, lineHeight: 31 },
  body: { color: NV.muted, fontSize: 16, textAlign: 'center', lineHeight: 23 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7, paddingVertical: 12 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(245,248,255,0.22)' },
  dotOn: { width: 22, backgroundColor: NV.accent },
  footer: { paddingHorizontal: 24, gap: 8, alignItems: 'center' },
  button: { backgroundColor: NV.accent, borderRadius: 28, minHeight: 54, paddingVertical: 16, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: NV.ink, fontWeight: '800', fontSize: 17 },
  linkHit: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  link: { color: NV.text, fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.8 },
  permCard: { alignSelf: 'stretch', backgroundColor: NV.raised, borderRadius: 18, borderWidth: 1, borderColor: NV.glassBorder, paddingVertical: 4, marginTop: 4 },
  perm: { paddingHorizontal: 14, paddingVertical: 8 },
  permName: { color: NV.text, fontSize: 15, fontWeight: '800' },
  permWhy: { color: NV.muted, fontSize: 13, marginTop: 1 },
});
