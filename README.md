# Stargaze Lite

AR-style star finder for iOS and Android (Expo SDK 58).

```bash
npm install
npm start              # Expo dev server — use a development build for IAP, ads, and push
npm run typecheck
npm run lint
npm run test:paywall && npm run test:hud && npm run test:engine && npm run test:planets
```

## Purchases (expo-iap)

Native StoreKit / Play Billing — no RevenueCat. Product IDs are listed in `src/lib/products.ts` and `MISSING_CONFIG.md`.

## Config

See `MISSING_CONFIG.md` for Firebase, AdMob, and OneSignal setup.

## Store assets

- ASO copy: `store/metadata/en-US/`
- iOS screenshots: `store/screenshots/ios/` (regenerate with `node scripts/generate-ios-screenshots.mjs` while `npx expo start --web` is running)