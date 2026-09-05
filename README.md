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
```

Open the app in **Expo Go** on your phone by scanning the QR code, or run it on a simulator.
On a desktop browser the app renders inside a phone-sized frame with an iOS-style status bar;
on a real phone browser it fills the viewport.

## Project structure

```
app/                     Expo Router routes (one file per screen)
  _layout.tsx            Root stack, fonts, providers
  (tabs)/                Home, History, Map, Profile (share the bottom TabBar)
  spot/[id]/             Spot Details + Edit Spot
src/
  components/            Screen, TabBar, PhoneFrame, MapCanvas, ui primitives
  icons/Brand.tsx        Findr logo, car badge, Google "G", car & skyline illustrations (SVG)
  data/mock.ts           Mock user, spots, plans, referral sources
  store/AppStore.tsx     In-memory app state (spots, favorites, settings, Pro status)
  theme/index.ts         Colors, fonts (Inter), radii, spacing, shadows
assets/                  App icons, splash, bundled avatar
```

## Current status

- **Data:** mock data only. `src/store/AppStore.tsx` is the single place to swap in a real
  backend (location services, persistence, the api proxy, …).
- **Auth:** UI only. The Google and email buttons navigate straight into onboarding; hook them up
  to Firebase / Supabase / your own backend when ready.
- **Payments:** the paywall flips an in-memory `isPro` flag. Wire it to RevenueCat / StoreKit /
  Play Billing for real purchases.
- **Maps:** the map on screens 7 & 8 is an illustrative SVG map. Replace `MapCanvas` with
  `react-native-maps` (or Mapbox) when integrating live location.
