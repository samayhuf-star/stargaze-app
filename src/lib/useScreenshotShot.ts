import * as Linking from 'expo-linking';
import { useEffect, useState } from 'react';
import { getShot, SCREENSHOT_MODE, setShot, shotFromUrl, subscribeShot, type Shot } from './screenshot';

/** Follows `stargaze://shot?shot=sky` while screenshot mode is compiled in. */
export function useScreenshotShot(): Shot {
  const [current, setCurrent] = useState(getShot());
  useEffect(() => {
    if (!SCREENSHOT_MODE) return;
    const unsubscribe = subscribeShot(() => setCurrent(getShot()));
    const apply = (url: string | null) => setShot(shotFromUrl(url));
    Linking.getInitialURL().then(apply).catch(() => {});
    const sub = Linking.addEventListener('url', ({ url }) => apply(url));
    return () => {
      unsubscribe();
      sub.remove();
    };
  }, []);
  return SCREENSHOT_MODE ? current : 'sky';
}
