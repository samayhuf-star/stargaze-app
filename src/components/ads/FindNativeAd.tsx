import { NativeAdView, NativeMediaView, useNativeAd } from 'react-native-google-mobile-ads';
import { Platform, Text, View } from 'react-native';
import { useAds } from '../../lib/ads/AdsProvider';
import { NV } from '../../sky/theme';

export function FindNativeAd() {
  const { adsAllowed, unitFor } = useAds();
  const unit = adsAllowed && Platform.OS !== 'web' ? unitFor('native') : null;
  const { nativeAd, status } = useNativeAd({ adUnitId: unit });
  if (!adsAllowed || Platform.OS === 'web' || status !== 'loaded' || !nativeAd) return null;
  return (
    <View style={{ marginTop: 10, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: NV.glassBorder }}>
      <NativeAdView nativeAd={nativeAd}>
        <View style={{ padding: 10, gap: 6, backgroundColor: NV.raised }}>
          <NativeMediaView style={{ width: '100%', height: 120, borderRadius: 10 }} />
          <Text style={{ color: NV.muted, fontSize: 11, fontWeight: '700' }}>Sponsored</Text>
        </View>
      </NativeAdView>
    </View>
  );
}