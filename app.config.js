/**
 * iOS builds must carry no Android configuration (App Review Guideline 2.3.10).
 * app.json stays the source of truth; for iOS we drop the Android-only keys before
 * expo-constants embeds the config in the app. Android builds are unchanged.
 */
const isIos =
  process.env.APP_PLATFORM === 'ios' ||
  process.env.EAS_BUILD_PLATFORM === 'ios' ||
  // expo-constants' getAppConfig.js is called with the platform as its third argument.
  (/getAppConfig/.test(process.argv[1] ?? '') && process.argv[4] === 'ios');

function withoutAndroidKeys(value) {
  if (Array.isArray(value)) return value.map(withoutAndroidKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !/android/i.test(key))
        .map(([key, child]) => [key, withoutAndroidKeys(child)]),
    );
  }
  return value;
}

// Runs last: some libraries' plugins add Android permissions back while the config is evaluated.
const storeOnly = (config) => {
  delete config.android;
  return config;
};

module.exports = ({ config }) => {
  if (!isIos) return config;
  const ios = withoutAndroidKeys(config);
  return { ...ios, platforms: ['ios'], plugins: [...(ios.plugins ?? []), storeOnly] };
};
