/** Stops a release build when a config file or ID is missing or still a test value. Prints names only, never values. */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
/** Highest iOS build number already assigned in this repo. Raise it after every upload. */
const LAST_BUILD_NUMBER = 20;
const GOOGLE_TEST_PUBLISHER = '3940256099942544';

const problems = [];
const need = (ok, message) => {
  if (!ok) problems.push(message);
};

const { expo } = JSON.parse(read('app.json'));
const android = process.env.EAS_BUILD_PLATFORM === 'android';
const plugin = (name) => (expo.plugins.find((p) => Array.isArray(p) && p[0] === name) ?? [])[1] ?? {};
const ads = plugin('react-native-google-mobile-ads');
const adId = (id, separator) => new RegExp(`^ca-app-pub-\\d{16}${separator}\\d{10}$`).test(id ?? '') && !id.includes(GOOGLE_TEST_PUBLISHER);

need(/^[0-9a-f-]{36}$/.test(expo.extra?.oneSignalAppId ?? ''), 'OneSignal App ID (app.json, extra.oneSignalAppId)');

const unitsFile = android ? 'src/lib/admob-units.android.ts' : 'src/lib/admob-units.ts';
const units = [...read(unitsFile).matchAll(/(\w+): '([^']*)'/g)];
need(units.length === 5, `five AdMob ad unit IDs (${unitsFile})`);
for (const [, name, id] of units) need(adId(id, '/'), `real AdMob ${name} unit ID (${unitsFile})`);

if (android) {
  need(existsSync(join(root, 'google-services.json')), 'google-services.json (Firebase, Android)');
  need(adId(ads.androidAppId, '~'), 'AdMob Android app ID (app.json)');
} else {
  need(expo.ios.bundleIdentifier === 'com.samay.stargaze', 'bundle ID com.samay.stargaze (app.json)');
  need(adId(ads.iosAppId, '~'), 'AdMob iOS app ID (app.json)');
  const plist = existsSync(join(root, 'GoogleService-Info.plist')) ? read('GoogleService-Info.plist') : '';
  need(plist, 'GoogleService-Info.plist (Firebase, iOS)');
  need(!plist || plist.includes(`<string>${expo.ios.bundleIdentifier}</string>`), 'GoogleService-Info.plist for this bundle ID');
  need(!plist || /<key>GOOGLE_APP_ID<\/key>\s*<string>1:\d+:ios:/.test(plist), 'GOOGLE_APP_ID in GoogleService-Info.plist');
  if (process.env.BUILD_NUMBER !== undefined) {
    need(Number(process.env.BUILD_NUMBER) > LAST_BUILD_NUMBER, `BUILD_NUMBER above ${LAST_BUILD_NUMBER}`);
  }
}

if (problems.length) {
  console.error(`Release build stopped. Missing or wrong:\n${problems.map((p) => `- ${p}`).join('\n')}`);
  process.exit(1);
}
console.log(`Release config OK (${android ? 'Android' : 'iOS'})`);
