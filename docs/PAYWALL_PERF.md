# Paywall load path (before → after)

## Before (TestFlight feedback: slow every open)

| Stage | Blocked UI? | Typical wait |
|--------|-------------|--------------|
| `appGate` `purchasesReady` | Yes — blank `/paywall` until `ready` | Until `syncStorePro()` + first `loadCatalog()` finish |
| `useIAP` `connected` | Yes — empty `rawPackages` until connected | Store connection (100ms–several s) |
| `fetchProducts` subs + in-app | Yes — `offerStatus: 'loading'` | Sequential StoreKit/Play fetch |
| `openPaywall()` | Yes — forced `setOfferStatus('loading')` + `loadCatalog()` | Full fetch again on every open |
| `buildPlans([], 'loading')` | Yes — non-purchasable placeholders, no product IDs | Until status → `ready` |
| Paywall copy | Yes — “Confirming prices with the App Store…” | While `status === 'loading'` |
| Remote Config / ads / ATT | No on paywall route directly | AdsProvider awaited consent+RC on app mount (parallel) |
| Firebase analytics | No | Fire-and-forget on open (duplicated on route) |
| Images | No | Local `StarField` views only |

**Dominant cost:** gating on IAP ownership + product fetch and resetting to `loading` on each paywall presentation.

## After

- **First frame:** `getCatalogPackagesSync()` → disk cache or USD fallback with real product IDs; `offerStatus` always `ready` for UI.
- **Launch:** `hydrateCatalogCache()` async; when `useIAP` connects, background `fetchProducts` updates cache + in-place price swap.
- **openPaywall:** No `loading` state; optional background refresh only.
- **`purchasesReady`:** `true` immediately on native so `/paywall` route renders at once.
- **Purchase:** Spinner only on CTA (`busy`); Continue retries catalog fetch if store not ready.
- **Analytics:** `paywall_shown` with `load_ms` from paywall mount until plans are visible (typically ~0 ms with cache/fallback).
- **Ads / Remote Config / ATT:** `AdsProvider` creates ad instances from `peekAdRemoteConfig()` defaults immediately; consent + RC fetch run in the background without blocking `ready`.

## Update, 30 Dec 2026

- **First frame:** still immediate, but without a saved store answer it shows plan names only. It no longer shows built-in US prices or a trial, because those can differ from what the App Store charges.
- **Buying** is possible only for plans the store returned. If the store does not answer in 15 seconds, the button becomes "Try again".
- **Ads and consent** start after the paywall is closed, and only for free users.
