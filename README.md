# Stargaze (working name)

Point your iPhone at the sky and see the stars, constellations, planets, Sun and Moon above you.
Original app, original code. Inspired by the category of sky-map apps, not a copy of any one of them.

## Run it
```bash
npm install
cp .env.example .env        # add your RevenueCat iOS public key
npx expo prebuild --platform ios
npx expo run:ios --device   # sensors + camera need a real iPhone
```
Expo Go will not work for purchases (native RevenueCat module). Use a development build.

## Free vs Pro
| Feature | Free | Pro |
|---|---|---|
| Live sky, stars to mag 4.5, constellations, planets, Sun, Moon | yes | yes |
| Camera overlay, night (red) mode, tap for details | yes | yes |
| Time travel | ±1 hour | ±12 hours |
| Stars to mag 5.5 (about 2,850 stars) | no | yes |
| Messier deep-sky objects | no | yes |
| Tonight planner (rise/set times) | no | yes |

## RevenueCat setup
1. Create an entitlement with identifier `pro` (see `PRO_ENTITLEMENT` in `src/lib/purchases.tsx`).
2. Create four products and attach them to the current offering. The paywall matches RevenueCat package types (`$rc_weekly`, `$rc_monthly`, `$rc_annual`, `$rc_lifetime`). Product ids, if you are creating them:

   | Plan | Price | Trial | Suggested product id |
   |---|---|---|---|
   | Weekly | $2.99/week | 7 days | `com.samay.stargaze.pro.weekly` |
   | Monthly | $5.99/month | 7 days | `com.samay.stargaze.pro.monthly` |
   | Yearly | $29.99/year | 7 days | `com.samay.stargaze.pro.yearly` |
   | Lifetime | $39.99 once | none | `com.samay.stargaze.pro.lifetime` |

   The paywall reads localized prices from the offering and falls back to the prices above when the store price is missing. Weekly, Monthly, and Yearly show a 7-day free trial unless the store intro price says otherwise.
3. Put the public iOS SDK key in `EXPO_PUBLIC_RC_IOS_KEY`.
Without a key, purchases are disabled and a development-only "Pro" toggle appears in Settings. The paywall still shows, with the fallback prices.

Finishing onboarding opens this paywall for anyone who is not already Pro. Close, Not now, and the sheet dismiss leave the person on the free plan.

## OneSignal
`react-native-onesignal` and `onesignal-expo-plugin` are configured in `app.json`. Startup reads `EXPO_PUBLIC_ONESIGNAL_APP_ID`, then `expo.extra.oneSignalAppId`. A missing value or `PENDING` skips initialization. The real App ID can be added later without another code change. The plugin does not request notification permission on launch.

## Must be checked on a real iPhone (could not be tested without a device)
- **Tilt direction.** Altitude is derived from the gravity vector. If the map moves the wrong way when you tilt up or down, switch on Settings > "Flip tilt direction", then change the default in `src/lib/orientation.ts`.
- **Compass alignment.** Heading comes from `watchHeadingAsync`. If known stars sit left or right of where they should, use the compass offset in Settings and bake in the value you find.
- **Smoothness.** Rendering is react-native-svg (about 300 shapes per frame). If it drops frames on older phones, move `SkyCanvas` to `@shopify/react-native-skia`.

## Verified here
- `npm run test:engine`: star precession and alt/az agree with astronomy-engine to under 0.05°; Polaris altitude matches latitude; projection and culling behave; a full-catalogue update takes about 1 ms.
- `npm run typecheck`, `npx expo-doctor` (20/20) and a full iOS bundle export all pass.

## Not included yet
Satellites and the ISS (needs a TLE feed plus SGP4), a custom app icon (the Expo placeholder is still there), widgets, localization.

## Data and licences
Stars, constellations and Messier objects: d3-celestial (BSD 3-clause, Olaf Frohn) built into `src/data/sky-data.json` by `scripts/prepare-data.mjs`.
Sun, Moon and planet positions: astronomy-engine (MIT). Keep these credits in the app (they are in Settings).
