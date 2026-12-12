# Missing native configuration

The app is designed to **no-op** when optional config files or keys are absent (development, CI, and web). Add these before a production store build.

## Firebase Analytics & Remote Config

- **iOS:** place `GoogleService-Info.plist` in the project root (referenced by `@react-native-firebase/app`).
- **Android:** place `google-services.json` in the project root.

Without these files, analytics events (`onboarding_step_N`, `onboarding_complete`, `paywall_shown`, `purchase_started`, `purchase_completed`) are skipped, and AdMob unit IDs fall back to `src/lib/admob-config.ts` test IDs.

## AdMob production units

Replace test unit IDs in `src/lib/admob-config.ts` (marked **TEST - replace with real**) or override via Remote Config keys documented in that file. Publisher ID: `pub-1744216572388334`.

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