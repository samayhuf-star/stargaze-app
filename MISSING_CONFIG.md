# Missing native configuration

The app is designed to **no-op** when optional config files or keys are absent (development, CI, and web). Add these before a production store build.

## Firebase Analytics & Remote Config

- **iOS:** place `GoogleService-Info.plist` in the project root (referenced by `@react-native-firebase/app`).
- **Android:** place `google-services.json` in the project root.

Without these files, analytics events (`onboarding_step_N`, `onboarding_complete`, `paywall_shown`, `purchase_started`, `purchase_completed`) are skipped, and AdMob unit IDs fall back to `resolvedDefaultAdUnitIds()` in `src/lib/admob-config.ts`.

## AdMob

- **iOS app ID:** `ca-app-pub-1744216572388334~8349746692` (in `app.json` → `react-native-google-mobile-ads` plugin).
- **iOS production units:** defined in `IOS_PRODUCTION_AD_UNIT_IDS` in `src/lib/admob-config.ts` (banner, interstitial, rewarded, native, app-open).
- **`__DEV__`:** always uses Google sample test unit IDs.
- **Remote Config:** optional per-unit overrides via keys in `src/lib/admob-config.ts`.
- **Android:** `app.json` still uses the **Google test app ID** (`ca-app-pub-3940256099942544~3347511713`). Runtime ad requests on Android also default to Google test unit IDs until you add Play production units and update `app.json` / `admob-config.ts`.

## OneSignal journeys

App ID is set in `app.json` → `extra.oneSignalAppId` (or `EXPO_PUBLIC_ONESIGNAL_APP_ID`). After onboarding the app tags users by interests; configure **2–3 pushes per day** in the OneSignal dashboard using `src/lib/onesignal-engagement.ts` → `RECOMMENDED_ONESIGNAL_JOURNEYS`.

## In-app purchases

Configure these product IDs in App Store Connect and Google Play (subscriptions + lifetime non-consumable):

- `com.samay.stargaze.weekly`
- `com.samay.stargaze.monthly`
- `com.samay.stargaze.yearly` (7-day free trial)
- `com.samay.stargaze.lifetime`

## Expo / EAS

- `app.json` → `owner` is `krosz-ios`.
- `extra.eas.projectId` is unchanged (`0c2d74e9-045e-4171-813e-9912426a9c2c`). Confirm in the Expo dashboard that this project belongs to the **krosz-ios** account before shipping builds.