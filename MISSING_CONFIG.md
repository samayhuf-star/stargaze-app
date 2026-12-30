# Missing native configuration

The app is designed to **no-op** when optional config files or keys are absent (development, CI, and web). Add these before a production store build.

## Firebase Analytics & Remote Config

- **iOS / Android:** Firebase config files are committed at `GoogleService-Info.plist` and `google-services.json` (project `krosz-apps`).

Without these files, analytics events (`onboarding_step_N`, `onboarding_complete`, `paywall_shown`, `purchase_started`, `purchase_completed`) are skipped, and AdMob unit IDs fall back to `resolvedDefaultAdUnitIds()` in `src/lib/admob-config.ts`.

## AdMob

Production app and unit IDs live in `app.json` (plugin) and `src/lib/admob-config.ts`:

| Platform | App ID | Units |
|----------|--------|--------|
| **iOS** | `ca-app-pub-1744216572388334~8349746692` | `src/lib/admob-units.ts` |
| **Android** | `ca-app-pub-1744216572388334~2550856614` | `src/lib/admob-units.android.ts` |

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

- `app.json` → `owner` is `rizwiz-enterprices` and `extra.eas.projectId` is `81213a4f-6512-4243-af34-be009dd5c44e`.
- `eas.json` uses a remote build number. The project was moved, so check that its iOS counter is above every build in App Store Connect before using EAS.

## Release check

`npm run check:release` stops a release build when a config file or ID is missing. The TestFlight workflow and EAS both run it.
