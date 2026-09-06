# Findr — Never lose your car again

A React Native (Expo) app for saving your parking spot and finding your way back to it.
Built screen-for-screen from the Findr design sheet (12 screens) plus a new **Paywall** screen.

## Screens

| #  | Screen                | Route                    |
| -- | --------------------- | ------------------------ |
| 1  | Onboarding / Welcome  | `/`                      |
| 2  | Sign-in Options       | `/sign-in`               |
| 3  | Quick Onboarding      | `/onboarding`            |
| 4  | Home / Main           | `/home`                  |
| 5  | Spot Details          | `/spot/[id]`             |
| 6  | View Spot History     | `/history`               |
| 7  | Map / Navigate        | `/map`                   |
| 8  | Directions            | `/directions`            |
| 9  | Edit Spot             | `/spot/[id]/edit`        |
| 10 | Profile               | `/profile`               |
| 11 | Settings              | `/settings`              |
| 12 | Success State         | `/success`               |
| 13 | **Paywall (new)**     | `/paywall`               |

Sign-in offers **Continue with Email** (email + password form) and **Continue with Google**.
Sign in with Apple has intentionally been left out.

## Getting started

```bash
npm install
npm start          # Expo dev server (press i / a / w for iOS / Android / web)
npm run web        # web only
npm run typecheck  # tsc --noEmit
npm run test:geo   # unit tests for the distance / time / unit-formatting helpers
```

Open the app in **Expo Go** on your phone by scanning the QR code, or run it on a simulator.
On a desktop browser the app renders inside a phone-sized frame with an iOS-style status bar;
on a real phone browser it fills the viewport.

### Android builds and the map

The map is drawn from **OpenStreetMap raster tiles** on every platform — no Google Maps
billing is involved for the tiles. On iOS the tiles sit on top of Apple MapKit and no key is
needed. On Android `react-native-maps` renders through the Google Maps SDK, which refuses to
start without an API key even when only third-party tiles are shown. The *Maps SDK for Android*
SKU is free with unlimited usage, but the key must exist:

```bash
GOOGLE_MAPS_ANDROID_API_KEY=AIza... npx expo prebuild --platform android   # or eas build
```

`app.config.js` injects the key into `AndroidManifest.xml` only when the variable is set, so
web and iOS builds are unaffected. Expo Go on Android uses Expo's own key. (If you want zero
Google dependency on Android, swap `src/components/map/SpotMap.native.tsx` for a MapLibre
implementation — the rest of the app only talks to the `SpotMap` props.)

## Project structure

```
app/                     Expo Router routes (one file per screen)
  _layout.tsx            Root stack, fonts, providers, hydration gate (splash until storage is read)
  index.tsx              Welcome — redirects returning users straight to /home
  (tabs)/                Home, History, Map, Profile (share the bottom TabBar)
  spot/[id]/             Spot Details + Edit Spot
  directions.tsx         Directions — live walk/drive/bike estimates, hands off to the OS maps app
app.config.js            Dynamic config: injects GOOGLE_MAPS_ANDROID_API_KEY when present
src/
  components/map/        SpotMap — react-native-maps + OSM UrlTile (native), slippy-tile grid (web)
  components/            Screen, TabBar, PhoneFrame, ui primitives
  icons/Brand.tsx        Findr logo, car badge, Google "G", car & skyline illustrations (SVG)
  lib/location.ts        expo-location wrapper: permissions, GPS fix with timeout + last-known fallback
  lib/geocode.ts         Reverse geocoding: platform geocoder (native) / Nominatim (web), coordinate fallback
  lib/geo.ts             Haversine distance, walking/driving/cycling ETAs, miles ⇄ km formatting
  lib/storage.ts         Versioned JSON persistence over AsyncStorage
  lib/useRouteEstimate.ts Live distance/ETA hook (watches position, reacts to the unit setting)
  lib/spotTime.ts        Today / Yesterday / This Week grouping from real timestamps
  data/mock.ts           Types, default user, plans, referral sources (no fake spots any more)
  store/AppStore.tsx     App state + AsyncStorage hydration/persistence, Mark My Spot action
  theme/index.ts         Colors, fonts (Inter), radii, spacing, shadows
assets/                  App icons, splash, bundled avatar
```

## What is real vs. stubbed

**Real**

- **Mark My Spot** captures the device position with `expo-location` (high accuracy, 15 s timeout,
  falls back to the last known fix), reverse-geocodes it to a street address, and stores the spot
  with coordinates, accuracy and timestamp. Denied/disabled location shows an explanatory alert
  (with an *Open Settings* shortcut when the permission is permanently denied).
- **Map / Navigate** and **Directions** render an OpenStreetMap map with the car marker, a
  "you are here" marker and the route line, framed to fit both. The headline
  (`8 min walk · 0.4 miles`) and the walk / drive / bike chips are computed from the live GPS
  position (haversine × 1.3 street-detour factor, 1.4 m/s walking) and switch between miles and
  kilometres with the Settings toggle. **Start** opens turn-by-turn walking directions in Apple
  Maps / Google Maps / openstreetmap.org.
- **Persistence**: spots, favourites, settings, name/onboarding answers and the returning-user
  flag survive restarts (AsyncStorage). First launch shows Welcome → Onboarding; later launches
  open on Home. **Sign out** wipes local data and returns to Welcome.
- History groups spots into Today / Yesterday / This Week / Earlier from their real timestamps.

**Still stubbed (out of scope so far)**

- **Auth:** UI only — Google / email buttons go straight to onboarding.
- **Payments:** the paywall flips an in-memory `isPro` flag.
- Notifications bell, "Trips" counter, swap-origin button, Satellite/Hybrid map types.

## Verification notes

Type-check (`tsc --noEmit`), the web export and the iOS/Android JS bundles (`expo export`) are
run before every commit. The web build is exercised end-to-end in headless Chromium with an
injected geolocation fix (Welcome → Mark My Spot → Success → Map → Directions → Settings unit
toggle → reload as returning user → Sign out → denied-permission path). Real GPS accuracy, native
map rendering and reverse-geocoding quality still need a physical device — see the PR/commit
notes for the device checklist.
