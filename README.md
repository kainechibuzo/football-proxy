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
| —  | Verify code           | `/verify`                |
| —  | OAuth return (web)    | `/auth/callback`         |

Sign-in offers **Continue with Phone** (SMS code), **Continue with Google** and **Continue with
email** (6-digit email code). There is no password form and no guest mode: every user signs in,
completes the one-time onboarding (first name + "how did you hear about us?"), then lands on Home.
Sign in with Apple has intentionally been left out.

## Getting started

```bash
npm install
npm start          # Expo dev server (press i / a / w for iOS / Android / web)
npm run web        # web only
npm run typecheck  # tsc --noEmit
npm run test:geo   # unit tests for the distance / time / unit-formatting helpers
```

Copy `.env.example` to `.env` and fill in the Supabase / Google / RevenueCat values (all
`EXPO_PUBLIC_*` values are public and end up in the bundle). Without them the app still runs, but
Sign-in shows a "not configured" notice and the paywall shows placeholder prices.

Open the app in **Expo Go** on your phone by scanning the QR code, or run it on a simulator.
On a desktop browser the app renders inside a phone-sized frame with an iOS-style status bar;
on a real phone browser it fills the viewport.

> **Development build required for auth + purchases.** Native Google Sign-In
> (`@react-native-google-signin`), RevenueCat (`react-native-purchases`) and the notification
> permission flow are native modules, so use `npx expo run:ios` / `npx expo run:android` or an EAS
> development build. Expo Go can still exercise phone/email OTP, photo notes and the free loop.

## Backend setup (Phase 3)

### Supabase (auth + trial)

1. Create a project, copy **Project URL** and **anon/publishable key** into `.env`.
2. Apply the schema: `supabase link --project-ref <ref> && supabase db push` (or paste
   `supabase/migrations/20260906000000_profiles_and_trials.sql` into the SQL editor). It creates
   `public.profiles` (auto-created per auth user by trigger), RLS that lets a user read/update
   only their own row **but never touch `trial_started_at`**, the `start_trial()` RPC and a
   `my_entitlement` view.
3. **Authentication → Providers**
   - **Phone**: enable, pick an SMS provider (Twilio / MessageBird / Vonage…) and paste its
     credentials. Findr normalises numbers to E.164 (`+234…` default country code).
   - **Google**: enable, paste the *Web* client ID + secret from Google Cloud, and turn **Skip
     nonce check** on (the Google Sign-In SDK does not let us pass a nonce).
   - **Email**: keep enabled; in *Email Templates → Magic Link* make sure the body includes
     `{{ .Token }}` so the mail carries the 6-digit code the Verify screen expects.
4. **Authentication → URL configuration**: add `https://<your-web-host>/auth/callback` (and
   `http://localhost:8081/auth/callback` for local web) to *Redirect URLs*. Native Google sign-in
   does not use redirects (it exchanges an ID token).

### Google Cloud (OAuth clients)

Create three OAuth client IDs in one project: **Web** (used by Supabase and by the native SDK as
`webClientId`), **iOS** (bundle id `com.findr.app`; put its reversed id in `GOOGLE_IOS_URL_SCHEME`)
and **Android** (package `com.findr.app` + the SHA-1 of your debug and release/Play signing keys —
a missing SHA-1 is the classic `DEVELOPER_ERROR`).

### RevenueCat (subscriptions)

1. Create the project with an iOS app (App Store Connect) and an Android app (Play Console).
2. Create the store products (monthly / annual subscriptions and a lifetime non-consumable) in
   App Store Connect / Play Console and import them into RevenueCat.
3. Create the entitlement **`premium`** and attach all products; create an Offering marked
   *current* with `$rc_monthly`, `$rc_annual` and `$rc_lifetime` packages — the paywall reads
   `priceString` from these, which is why no price is hard-coded in the app (still **TBD**).
4. Put the public SDK keys in `EXPO_PUBLIC_REVENUECAT_IOS_KEY` / `…_ANDROID_KEY`.

The app identifies the RevenueCat customer with the Supabase user id (`Purchases.logIn(uid)`), so
a subscription follows the account across devices. Do **not** configure store-level free trials:
the trial is granted by Supabase, see below.

### How premium is decided

```
isPremium = RevenueCat entitlement "premium" is active
         OR profiles.trial_started_at + 5 days > now()
```

- The **5-day trial** is started by the `start_trial()` RPC, keyed by the Supabase user id — not
  by device id, IP or store account. It is idempotent: the first call stamps `trial_started_at`,
  every later call (any device, any reinstall, any time) returns the original window with
  `started_now = false`. RLS blocks the client from writing that column directly.
- Free tier, never gated: **mark a spot, view it, navigate back**, plus the last 5 spots of
  history.
- Premium: **photo notes** (`expo-image-picker`, stored on-device under `spot-photos/`), **meter
  reminders** (`expo-notifications` local notifications, deep-link `findr://spot/<id>`), **route
  checkpoints** (up to 10 pins per spot drawn into the route on Map / Directions) and **unlimited
  history**.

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
  _layout.tsx            Providers + route guards (Stack.Protected: signed-out / onboarding / app)
  index.tsx              Welcome (signed-out only)
  sign-in.tsx, verify.tsx  Phone / Google / email-code sign-in and the 6-digit code screen
  auth/callback.tsx      Web OAuth return URL
  onboarding.tsx         First name + referral source → saved to profiles (server truth)
  (tabs)/                Home, History (free cap), Map (drop checkpoints), Profile
  spot/[id]/             Spot Details (+ Pro tools) + Edit Spot
  directions.tsx, paywall.tsx, settings.tsx, success.tsx
app.config.js            Dynamic config: Google Maps Android key, Google Sign-In iOS URL scheme
supabase/migrations/     profiles table, RLS, start_trial() RPC, my_entitlement view
src/
  components/map/        SpotMap — react-native-maps + OSM UrlTile (native), slippy-tile grid (web)
  components/PremiumSpotTools.tsx  Photo note, meter reminder, checkpoints (gated → paywall)
  components/            Screen, TabBar, PhoneFrame, ui primitives
  icons/Brand.tsx        Findr logo, car badge, Google "G", car & skyline illustrations (SVG)
  lib/env.ts             EXPO_PUBLIC_* config + hasSupabaseConfig / hasRevenueCatConfig flags
  lib/supabase.ts        Supabase client (SecureStore-backed session on native, PKCE on web)
  lib/auth.ts            Google (native ID token / web OAuth), phone OTP, email OTP, sign-out
  lib/profile.ts         profiles read/upsert, start_trial RPC, trial helpers
  lib/purchases.ts       RevenueCat: configure/logIn, offerings → plans, purchase, restore
  lib/photos.ts          expo-image-picker + expo-file-system: pick/copy/delete spot photos
  lib/notifications.ts   expo-notifications: permission, schedule/cancel meter reminders, tap → spot
  lib/location.ts        expo-location wrapper: permissions, GPS fix with timeout + last-known fallback
  lib/geocode.ts         Reverse geocoding: platform geocoder (native) / Nominatim (web), coordinate fallback
  lib/geo.ts             Haversine distance, multi-leg paths, ETAs, miles ⇄ km formatting
  lib/storage.ts         Versioned JSON persistence over AsyncStorage
  lib/useRouteEstimate.ts Live distance/ETA hook (position watch, unit setting, checkpoints)
  lib/spotTime.ts        Today / Yesterday / This Week grouping from real timestamps
  data/mock.ts           Types (Spot, Checkpoint, Stats), referral sources, free-tier limits
  store/AuthStore.tsx    Session, profile, RevenueCat customer info → isPremium / trial state
  store/AppStore.tsx     Device-local state: spots, settings, stats, photos, reminders, checkpoints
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
- **Persistence**: spots, favourites, settings and stats survive restarts (AsyncStorage); the
  Supabase session survives restarts (Keychain/Keystore via `expo-secure-store`, chunked because
  SecureStore caps values at 2 KB). Whether an account has onboarded lives on the server
  (`profiles.onboarded_at`) with a local cache for offline starts, so a returning user goes
  straight to Home on any device. **Sign out** wipes local data, logs out of RevenueCat and ends
  the Supabase session, and the route guards drop back to Welcome.
- **Auth**: Supabase Auth — phone SMS OTP, Google (native ID-token flow / web PKCE) and email
  OTP. No password, no guest mode.
- **Monetization**: RevenueCat offerings/purchases/restore with the `premium` entitlement; the
  server-side, account-bound, one-time 5-day trial; gated premium features (photo notes, meter
  reminders, checkpoints, extended history). The core loop is never gated.
- History groups spots into Today / Yesterday / This Week / Earlier from their real timestamps.

**Still stubbed / not built**

- Notifications bell on Home, "Trips" counter, swap-origin button, Satellite/Hybrid map types.
- Photos are on-device only (not synced to the account); reminders are local notifications
  (no push server). Terms / Privacy links on the paywall have no destination yet.
- Premium **price is intentionally TBD** — the paywall renders whatever the RevenueCat offering
  returns and shows `$—` until offerings exist.

## Verification notes

Type-check (`tsc --noEmit`), the geo unit tests, the web export and the iOS/Android JS bundles
(`expo export`) are run before every commit. The web build is exercised end-to-end in headless
Chromium against a **mocked Supabase** (OTP, profiles, `start_trial`) with an injected geolocation
fix: Welcome → guard redirect → phone OTP (wrong + right code) → onboarding → session survives
reload → free loop → gated feature → paywall → trial → checkpoints → sign-out wipes storage →
returning user skips onboarding → used/expired trial cannot restart → free history cap.

Needs a physical device / real accounts (cannot be verified in the sandbox): real SMS delivery
and Google consent screens, Keychain session persistence, StoreKit / Play Billing purchases and
restore, notification delivery and tap-to-open, camera capture, native map rendering and GPS
accuracy.
