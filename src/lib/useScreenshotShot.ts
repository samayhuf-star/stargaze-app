import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { Settings } from 'react-native';
import { getShot, SCREENSHOT_MODE, setShot, shotFromName, shotFromUrl, subscribeShot, type Shot } from './screenshot';

/** The capture script launches with SIMCTL_CHILD_STARGAZE_SHOT, which AppDelegate stores here. */
function readNativeShot(): Shot | null {
  if (!SCREENSHOT_MODE) return null;
  const value = Settings.get('screenshotShot');
  return typeof value === 'string' ? shotFromName(value) : null;
}

/** Follows the launch shot, then `stargaze://shot?shot=sky`, while screenshot mode is compiled in. */
export function useScreenshotShot(): Shot {
  const [current, setCurrent] = useState(() => {
    const native = readNativeShot();
    if (native) setShot(native);
    return getShot();
  });
  useEffect(() => {
    if (!SCREENSHOT_MODE) return;
    const unsubscribe = subscribeShot(() => setCurrent(getShot()));
    const apply = (url: string | null) => {
      if (!url || !url.includes('shot=')) return;
      setShot(shotFromUrl(url));
    };
    Linking.getInitialURL().then(apply).catch(() => {});
    const sub = Linking.addEventListener('url', ({ url }) => apply(url));
    return () => {
      unsubscribe();
      sub.remove();
    };
  }, []);
  return SCREENSHOT_MODE ? current : 'sky';
}
