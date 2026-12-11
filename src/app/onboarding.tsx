import * as Haptics from 'expo-haptics';
import { Camera } from 'expo-camera';
import * as Location from 'expo-location';
import { DeviceMotion } from 'expo-sensors';
import { router } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtAlign, ArtFind, ArtNight, ArtPlan, ArtSky } from '../components/OnboardArt';
import { logAnalyticsEvent } from '../lib/analytics';
import { appGate } from '../lib/gate';
import {
  ONBOARDING_PERMISSIONS,
  ONBOARDING_SLIDES,
  type OnboardingArt,
  useOnboarded,
} from '../lib/onboarding';
import { usePro } from '../lib/purchases';

const ART: Record<OnboardingArt, typeof ArtSky> = {
  sky: ArtSky,
  find: ArtFind,
  align: ArtAlign,
  plan: ArtPlan,
  night: ArtNight,
};

export default function Onboarding() {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const compact = height < 740;
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const list = useRef<FlatList<(typeof ONBOARDING_SLIDES)[number]>>(null);
  const last = index === ONBOARDING_SLIDES.length - 1;
  const { isPro, ready, unconfigured, openPaywall } = usePro();
  const { complete } = useOnboarded();

  const showSlidePaywall = useCallback(
    async (slideIndex: number) => {
      if (isPro || unconfigured) return false;
      return openPaywall({ placement: 'onboarding_interstitial', screenIndex: slideIndex });
    },
    [isPro, unconfigured, openPaywall],
  );

  const enterSky = useCallback(() => {
    const next = appGate({
      onboardedLoaded: true,
      purchasesReady: ready,
      onboarded: true,
      isPro,
      purchasesConfigured: !unconfigured,
      paywallDismissed: false,
    });
    router.replace(next === 'paywall' ? { pathname: '/paywall', params: { placement: 'post_onboarding', screen_index: 'end' } } : '/');
  }, [isPro, ready, unconfigured]);

  const finish = async () => {
    await complete();
    void logAnalyticsEvent('onboarding_complete');
    if (!isPro && !unconfigured) {
      await openPaywall({ placement: 'post_onboarding', screenIndex: ONBOARDING_SLIDES.length });
    }
    enterSky();
  };

  const go = (next: number) => {
    Haptics.selectionAsync().catch(() => {});
    list.current?.scrollToIndex({ index: next, animated: true });
  };

  const advanceFrom = async (slideIndex: number, nextIndex: number) => {
    const bought = await showSlidePaywall(slideIndex);
    if (bought) {
      await finish();
      return;
    }
    go(nextIndex);
  };

  const allow = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await showSlidePaywall(index);
      await Location.requestForegroundPermissionsAsync();
      await Camera.requestCameraPermissionsAsync();
      await DeviceMotion.requestPermissionsAsync();
      await finish();
    } catch {
      /* the sky screen explains any denied permission */
    } finally {
      setBusy(false);
    }
  };

  const skipToEnd = async () => {
    const end = ONBOARDING_SLIDES.length - 1;
    if (index < end) await showSlidePaywall(index);
    go(end);
  };

  const onViewable = useCallback(({ viewableItems }: { viewableItems: { index?: number | null }[] }) => {
    if (viewableItems[0]?.index != null) setIndex(viewableItems[0].index);
  }, []);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
      <View style={styles.topRow}>
        <Text style={styles.brand}>Stargaze</Text>
        {!last ? (
          <Pressable onPress={skipToEnd} hitSlop={12} accessibilityRole="button">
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
        renderItem={({ item }) => {
          const Art = ART[item.art] ?? ArtSky;
          return (
            <View style={[styles.page, { width }]}>
              <Art size={compact ? 168 : 210} />
              <Text style={[styles.kicker, item.art === 'night' && styles.kickerNight]}>{item.kicker}</Text>
              <Text style={[styles.title, compact && styles.titleCompact]}>{item.title}</Text>
              <Text style={styles.body}>{item.body}</Text>
              {'permissions' in item && item.permissions ? (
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
          <Pressable
            onPress={() => void advanceFrom(index, index + 1)}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>Next</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#05070E' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 22, height: 36 },
  brand: { color: '#7FB2FF', fontSize: 13, fontWeight: '800', letterSpacing: 1.4, textTransform: 'uppercase' },
  skip: { color: '#F5F8FF', fontSize: 15, fontWeight: '700' },
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 10 },
  kicker: { color: '#7FB2FF', fontSize: 12, fontWeight: '800', letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 4 },
  kickerNight: { color: '#ff8a7c' },
  title: { color: '#F5F8FF', fontSize: 28, fontWeight: '800', textAlign: 'center', letterSpacing: -0.4, lineHeight: 34 },
  titleCompact: { fontSize: 24, lineHeight: 29 },
  body: { color: '#A0BEFF', fontSize: 15, textAlign: 'center', lineHeight: 22 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingVertical: 10, flexWrap: 'wrap', maxWidth: '100%' },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(245,248,255,0.22)' },
  dotOn: { width: 18, backgroundColor: '#7FB2FF' },
  footer: { paddingHorizontal: 24, gap: 8, alignItems: 'center' },
  button: { backgroundColor: '#7FB2FF', borderRadius: 28, minHeight: 54, paddingVertical: 16, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#04101f', fontWeight: '800', fontSize: 17 },
  linkHit: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  link: { color: '#F5F8FF', fontSize: 16, fontWeight: '700' },
  pressed: { opacity: 0.8 },
  permCard: { alignSelf: 'stretch', backgroundColor: '#0A0F1F', borderRadius: 18, borderWidth: 1, borderColor: 'rgba(160,190,255,0.18)', paddingVertical: 4, marginTop: 4 },
  perm: { paddingHorizontal: 14, paddingVertical: 8 },
  permName: { color: '#F5F8FF', fontSize: 15, fontWeight: '800' },
  permWhy: { color: '#A0BEFF', fontSize: 13, marginTop: 1 },
});