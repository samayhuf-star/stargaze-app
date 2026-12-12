import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { Platform, View } from 'react-native';
import { useAds } from '../../lib/ads/AdsProvider';

export function SkyBannerAd() {
  const { adsAllowed, unitFor } = useAds();
  if (!adsAllowed || Platform.OS === 'web') return null;
  return (
    <View style={{ alignItems: 'center', paddingVertical: 6 }}>
      <BannerAd unitId={unitFor('banner')} size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER} />
    </View>
  );
}