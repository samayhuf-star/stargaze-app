const fs = require('fs');
const path = require('path');

const GOOGLE_SERVICES_PLIST = './GoogleService-Info.plist';
const hasFirebase = fs.existsSync(path.join(__dirname, GOOGLE_SERVICES_PLIST));

const base = require('./app.json');

const stripFirebasePlugins = (plugins) =>
  plugins.filter((entry) => {
    const name = Array.isArray(entry) ? entry[0] : entry;
    return name !== '@react-native-firebase/app' && name !== '@react-native-firebase/analytics';
  });

module.exports = () => {
  const plugins = stripFirebasePlugins([...base.expo.plugins]);

  if (!plugins.includes('expo-iap')) {
    plugins.push('expo-iap');
  }

  const hasBuildProps = plugins.some((entry) => (Array.isArray(entry) ? entry[0] : entry) === 'expo-build-properties');
  if (!hasBuildProps) {
    plugins.push([
      'expo-build-properties',
      {
        android: { kotlinVersion: '2.2.0' },
      },
    ]);
  }

  if (hasFirebase) {
    plugins.push('@react-native-firebase/app', '@react-native-firebase/analytics');
  }

  return {
    expo: {
      ...base.expo,
      ios: {
        ...base.expo.ios,
        buildNumber: '12',
        ...(hasFirebase ? { googleServicesFile: GOOGLE_SERVICES_PLIST } : {}),
      },
      plugins,
      extra: {
        ...base.expo.extra,
        firebaseEnabled: hasFirebase,
      },
    },
  };
};