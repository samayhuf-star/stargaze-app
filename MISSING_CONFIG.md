# Missing native configuration

The app is designed to **no-op** when optional config files or keys are absent (development, CI, and web). Add these before a production store build.

## Firebase Analytics & Remote Config

- **iOS / Android:** Firebase config files are committed at `GoogleService-Info.plist` and `google-services.json` (project `krosz-apps`).

Without these files, analytics events (`onboarding_step_N`, `onboarding_complete`, `paywall_shown`, `purchase_started`, `purchase_completed`) are skipped, and AdMob unit IDs fall back to `resolvedDefaultAdUnitIds()` in `src/lib/admob-config.ts`.

## AdMob

Production app and unit IDs live in `app.json` (plugin) and `src/lib/admob-config.ts`:

| Platform | App ID | Units |
|----------|--------|--------|
| **iOS** | `ca-app-pub-1744216572388334~8349746692` | `IOS_PRODUCTION_AD_UNIT_IDS` |
| **Android** | `ca-app-pub-1744216572388334~2550856614` | `ANDROID_PRODUCTION_AD_UNIT_IDS` |

- **`__DEV__`:** always uses **Google sample test** unit IDs (never production units in development).
- **Remote Config:** optional per-unit overrides via keys documented in `admob-config.ts`.

## OneSignal journeys

App ID is set in `app.json` → `extra.oneSignalAppId` (or `EXPO_PUBLIC_ONESIGNAL_APP_ID`). After onboarding the app tags users by interests; configure **2–3 pushes per day** in the OneSignal dashboard using `src/lib/onesignal-engagement.ts` → `RECOMMENDED_ONESIGNAL_JOURNEYS`.

## In-app purchases

Configure these product IDs in App Store Connect and Google Play (subscriptions + lifetime non-consumable):

- `com.samay.stargaze.weekly`
- `com.samay.stargaze.monthly`
- `com.samay.stargaze.yearly` (7-day free trial)
- Lifetime: `stargaze_pro_lifetime` on the App Store, `com.samay.stargaze.lifetime` on Google Play

## Expo / EAS

- `app.json` → `owner` is `krosz-ios`.
- `extra.eas.projectId` is unchanged (`0c2d74e9-045e-4171-813e-9912426a9c2c`). Confirm in the Expo dashboard that this project belongs to the **krosz-ios** account before shipping builds.