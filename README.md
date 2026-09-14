# Findr — Never lose your car again

A React Native (Expo) app for saving your parking spot and finding your way back to it.
Built screen-for-screen from the Findr design sheet (12 screens) plus a new **Paywall** screen
and a free **Find Nearby Parking** map (OpenStreetMap data, no paid APIs).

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
| 14 | **Find Nearby Parking (new, free)** | `/find-parking` |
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
npm run test:geo   # unit tests: distance / time / unit helpers + Overpass parking client
```

Copy `.env.example` to `.env` and fill in the Supabase / Google / RevenueCat values (all
`EXPO_PUBLIC_*` values are public and end up in the bundle). Without them the app still runs, but
Sign-in shows a "not configured" notice and the paywall shows placeholder prices. Maps, geocoding
and **Find Nearby Parking** need no keys at all (OpenStreetMap tiles, Nominatim, Overpass).

Open the app in **Expo Go** on your phone by scanning the QR code, or run it on a simulator.
On a desktop browser the app renders inside a phone-sized frame with an iOS-style status bar;
on a real phone browser it fills the viewport.

> **Development build required for auth + purchases.** Native Google Sign-In
> (`@react-native-google-signin`), RevenueCat (`react-native-purchases`) and the notification
> permission flow are native modules, so use `npx expo run:ios` / `npx expo run:android` or an EAS
> development build. Expo Go can still exercise phone/email OTP, photo notes and the free loop.

## Backend setup (Phase 3)

### Supabase (auth + trial)

1. Create a project, copy **Project URL** and **anon/publishable key** (Settings → API) into
   `.env` as `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
2. Apply the schema: `supabase link --project-ref <ref> && supabase db push` (or paste
   `supabase/migrations/20260906000000_profiles_and_trials.sql` into the SQL editor). It creates
   `public.profiles` (auto-created per auth user by trigger), RLS that lets a user read/update
   only their own row **but never touch `trial_started_at`**, the `start_trial()` RPC and a
   `my_entitlement` view.
3. **Authentication → Providers**
   - **Phone**: enable, pick an SMS provider (Twilio / Twilio Verify / MessageBird / Vonage /
     Textlocal) and paste its credentials. Findr normalises numbers to E.164 (`+234…` default
     country code). Supabase allows one OTP request per number per 60 s; the app's *Resend*
     button re-enables after 30 s, so a second tap inside the first minute is refused by the
     server and the Verify screen shows the "rate-limited, wait a moment" message — that is
     expected, not a bug.
     *Tip for device testing without SMS cost:* **Phone → Test Phone Numbers and OTPs** lets you
     map a number to a fixed 6-digit code that always verifies and never sends an SMS. (This
     does not work when the SMS provider is *Twilio Verify* — use plain Twilio, or test with a
     real SMS.)
   - **Google**: enable and paste the **Web** client ID + client secret from Google Cloud. In
     the *Authorized Client IDs* field list **every** client ID the app can present, comma-separated,
     **with the Web client ID first**, then the iOS client ID and each Android client ID
     (Supabase must recognise the `aud` of the ID tokens issued on each platform). Turn **Skip
     nonce check** on — the Google Sign-In SDK does not let us pass a nonce.
   - **Email**: keep enabled; in *Email Templates → Magic Link* make sure the body includes
     `{{ .Token }}` so the mail carries the 6-digit code the Verify screen expects (a link-only
     template signs nobody in). Codes expire after 1 hour and can be requested once per 60 s.
     **Before testing on a device configure custom SMTP** (Project Settings → Authentication →
     SMTP Settings — Resend, Postmark, SES, …): Supabase's built-in mailer only delivers to the
     email addresses of your own project team members and is capped at roughly 2 emails per
     hour, so the email-code sign-in will look broken for any other address until SMTP is set.
4. **Authentication → URL configuration**: add `https://<your-web-host>/auth/callback` (and
   `http://localhost:8081/auth/callback` for local web) to *Redirect URLs*. Native Google sign-in
   does not use redirects (it exchanges an ID token).
5. **Authentication → Rate limits** (optional): the defaults (SMS/email OTP once per 60 s per
   identity) are fine; consider enabling CAPTCHA (Turnstile / hCaptcha) on the Phone provider
   before a public launch to keep SMS costs bounded.

### Google Cloud (OAuth clients)

In one Google Cloud project (APIs & Services → Credentials), after configuring the OAuth consent
screen (scopes `openid`, `email`, `profile`; add your Google account as a test user while the
app is in *Testing*), create:

| Client type | Used for | Where it goes |
| ----------- | -------- | ------------- |
| **Web application** | Supabase provider config **and** the native SDK's `webClientId` (this is the ID token audience Supabase verifies) | Supabase Google provider (ID + secret, first in the list); `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` |
| **iOS** | bundle id `com.findr.app` | `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (client ID) and `GOOGLE_IOS_URL_SCHEME` (its *reversed* form `com.googleusercontent.apps.…`, injected into `Info.plist` by `app.config.js`); also add it to Supabase's authorized client IDs |
| **Android** — one per signing key | package `com.findr.app` + **SHA-1** fingerprint | nothing in code; add each client ID to Supabase's authorized client IDs |

Android needs an OAuth client for **every certificate that will sign the app**: the local debug
keystore (`cd android && ./gradlew signingReport`), your release keystore, the EAS-managed
keystore (`eas credentials`) and, once you publish, the **Play App Signing** key (Play Console →
Setup → App signing). `npx @react-native-google-signin/config-doctor` checks the SHA-1s for you.
A missing SHA-1 or using an Android client ID as `webClientId` is the classic `DEVELOPER_ERROR`.
For a web deployment also add `https://<your-web-host>` to the Web client's *Authorized JavaScript
origins* and `https://<your-project>.supabase.co/auth/v1/callback` to its *Authorized redirect
URIs* (Supabase shows this exact URL on the provider page).

### RevenueCat (subscriptions)

1. Create the project with an iOS app (App Store Connect: bundle id `com.findr.app`, App-Specific
   Shared Secret / In-App Purchase key) and an Android app (Play Console: package `com.findr.app`,
   service-account JSON with *View financial data* + *Manage orders* permissions).
2. Create the store products (monthly / annual auto-renewing subscriptions and a lifetime
   non-consumable) in App Store Connect / Play Console and import them into RevenueCat
   (**Products**). The price you set there is the price the paywall shows — nothing is
   hard-coded in the app, the price is still **TBD**.
3. Create the entitlement **`premium`** (the identifier the app checks; override with
   `EXPO_PUBLIC_REVENUECAT_ENTITLEMENT` if you name it differently) and attach all products.
   Create an Offering marked **current** with packages of type Monthly / Annual / Lifetime
   (identifiers `$rc_monthly`, `$rc_annual`, `$rc_lifetime`). The paywall reads `priceString`
   from those packages.
4. Put the **public** SDK keys (Project → API keys → *Public app-specific API keys*, `appl_…` and
   `goog_…`) in `EXPO_PUBLIC_REVENUECAT_IOS_KEY` / `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`. Never
   put a secret key in the app.
5. Device testing: iOS needs a **Sandbox Apple ID** (App Store Connect → Users and Access →
   Sandbox) signed in under Settings → App Store → Sandbox Account; Android needs the tester
   added to **License testing** in Play Console and the build installed from an internal-testing
   track (or a signed build with the same package/certificate). Without store products yet, you
   can point the app at RevenueCat's **Test Store** key (`test_…`, Project → Apps and providers →
   *Test configuration*) to exercise the paywall/purchase/restore flow with simulated purchases
   that renew every few minutes — **never ship a build with a `test_` key**.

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
- Reminders on Android 12+ fire as exact alarms only while the *Alarms & reminders* special
  access is granted (`SCHEDULE_EXACT_ALARM` is declared). On Android 14+ that access is **off by
  default** for a freshly installed app — enable it under App info → Alarms & reminders when you
  test; otherwise `expo-notifications` falls back to an inexact alarm and the reminder can arrive
  a few minutes late. iOS delivers on time.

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

## Find Nearby Parking (Phase 4, free tier)

Complements *Mark My Spot*: before you park, see where parking exists around you or around a
destination. Entry points: the **Find Nearby Parking** card on Home, the *Find Parking* button
and the `P` button on the Map tab. Route: `/find-parking`. It is available to every signed-in
user — nothing in it is gated behind the trial or a subscription.

| List | Detail |
| ---- | ------ |
| ![Find Nearby Parking list](docs/find-parking-list.png) | ![Find Nearby Parking detail](docs/find-parking-detail.png) |

*(Screenshots from the web build in the sandbox e2e harness — map tiles and Overpass data are
mocked there, so the map background is a flat colour; on a device you see real OSM tiles.)*

- **Data**: OpenStreetMap via the **Overpass API** (`src/lib/parking.ts`) — one bounded
  `around:` query per search for `amenity=parking`, `amenity=parking_entrance` and roads tagged
  with street parking (`parking:both|left|right`, `parking:lane:*`). Private lots
  (`access=private`) are dropped, the rest is de-duplicated, sorted by distance and capped at 60.
- **Per place**: type (lot / garage / underground / rooftop / street parking, from `parking=*` and
  `building`), **free / paid / unknown** (from `fee=*` or the `parking:*:fee` keys), distance and
  walk / drive estimates from the live GPS fix, plus capacity, operator, opening hours, surface,
  max height and accessible-bay facts when tagged. Pins are colour-coded: green = free, blue =
  paid, grey = unknown.
- **Search area**: around the current location (default) or a typed destination. Destination
  lookup uses the platform geocoder on iOS/Android and Nominatim on web / as fallback; it runs
  **only when you press Search / Return** — the Nominatim policy forbids type-ahead, so nothing
  is requested while typing. Radius chips: 400 m / 800 m / 1.5 km (shown in miles or km per the
  Settings toggle).
- **Directions**: the selected place's **Drive** / **Walk** buttons open Apple Maps, Google
  Maps (`google.navigation:`) or openstreetmap.org directions, the same hand-off the Directions
  screen uses for your car. Free parking gets a filter of its own (All / Free / Garages / Street).
- **No API key, no billing, no new environment variables.** Overpass and Nominatim are public,
  key-less services; `.env.example` is unchanged by this feature.

### Overpass API fair use — read before shipping

The app talks to the public Overpass instance `overpass-api.de` with fall-back mirrors
(`overpass.private.coffee`, `maps.mail.ru`). These are donated servers with an explicit usage
policy, and the limits apply to **the whole app (all users combined)**, not per phone:

- Stay well below **10 000 requests / 1 GB of traffic per day** — that ceiling is for one-off use;
  an app in regular use should aim for about **1/100 of it** (a few hundred queries a day).
- Identify the client (User-Agent on native, Referer on web), send **one query at a time**, and on
  HTTP **429 / 504** pause **≈30 s** before retrying. The server queues requests for up to ~15 s
  and rejects with 429 when a client holds too many slots.
- Commercial or high-volume use is expected to **self-host Overpass or use a paid provider**
  rather than rely on the public instance.

What the client does about it (all in `src/lib/parking.ts`, covered by `npm run test:geo`):
in-memory cache keyed by a ≈220 m grid cell + radius with a 10-minute TTL (people on the same
block share one result), a 1.5 s minimum interval between queries, a single bounded query per
search (`[timeout:12]`, `out tags center`, result cap), per-mirror 30 s back-off after a 429 and
rotation to the next mirror, friendly error states (rate-limited / timeout / offline) instead
of retries. Destination search is explicit-only and respects Nominatim's 1 request/s rule.

Before a public launch estimate the load (≈ searches per user per day × users): a few thousand
daily active users can exceed the guideline. When that day comes, point `OVERPASS_ENDPOINTS` at
your own Overpass instance (Docker images exist, a regional extract runs on a small VM) or at a
hosted provider; nothing else in the app changes. Coverage and fee information depend entirely on
what has been mapped in OpenStreetMap for the area — the empty state says so, and the map shows
the required *© OpenStreetMap contributors* attribution.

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
  find-parking.tsx       Find Nearby Parking (free): Overpass results, filters, destination search
app.config.js            Dynamic config: Google Maps Android key, Google Sign-In iOS URL scheme
supabase/migrations/     profiles table, RLS, start_trial() RPC, my_entitlement view
src/
  components/map/        SpotMap — react-native-maps + OSM UrlTile (native), slippy-tile grid (web);
                         car / you / checkpoint markers and "P" parking pins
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
  lib/geocode.ts         Reverse geocoding + explicit place search: platform geocoder / Nominatim
  lib/parking.ts         Overpass client: query builder, tag classification, cache, back-off, mirrors
  lib/geo.ts             Haversine distance, multi-leg paths, ETAs, miles ⇄ km formatting
  lib/storage.ts         Versioned JSON persistence over AsyncStorage
  lib/useRouteEstimate.ts Live distance/ETA hook (position watch, unit setting, checkpoints)
  lib/spotTime.ts        Today / Yesterday / This Week grouping from real timestamps
  data/mock.ts           Types (Spot, Checkpoint, Stats), referral sources, free-tier limits
  store/AuthStore.tsx    Session, profile, RevenueCat customer info → isPremium / trial state
  store/AppStore.tsx     Device-local state: spots, settings, stats, photos, reminders, checkpoints
  theme/index.ts         Colors, fonts (Inter), radii, spacing, shadows
assets/                  App icons, splash, bundled avatar
docs/                    Screenshots referenced from this README
scripts/geo.test.mjs     Unit tests (geo helpers + Overpass parking client)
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
- **Find Nearby Parking**: live OpenStreetMap parking data through Overpass with type / fee /
  distance per place, destination search, filters, and Drive / Walk hand-off to the maps app.
  Free tier.
- History groups spots into Today / Yesterday / This Week / Earlier from their real timestamps.

**Still stubbed / not built**

- Notifications bell on Home, "Trips" counter, swap-origin button, Satellite/Hybrid map types.
- Photos are on-device only (not synced to the account); reminders are local notifications
  (no push server). Terms / Privacy links on the paywall have no destination yet.
- Premium **price is intentionally TBD** — the paywall renders whatever the RevenueCat offering
  returns and shows `$—` until offerings exist.
- Find Nearby Parking shows what OpenStreetMap knows: no live occupancy, no prices beyond
  free/paid, and nothing where parking has not been mapped.

## Verification notes

Type-check (`tsc --noEmit`), the geo unit tests, the web export and the iOS/Android JS bundles
(`expo export`) are run before every commit. The web build is exercised end-to-end in headless
Chromium against a **mocked Supabase** (OTP, profiles, `start_trial`) with an injected geolocation
fix: Welcome → guard redirect → phone OTP (wrong + right code) → onboarding → session survives
reload → free loop → gated feature → paywall → trial → checkpoints → sign-out wipes storage →
returning user skips onboarding → used/expired trial cannot restart → free history cap → Find
Nearby Parking against a **mocked Overpass + Nominatim** (pins and cards, free / street filters,
radius re-query, cache hit on a repeated radius, no type-ahead requests, destination re-centre,
all-mirrors-429 → friendly message with exactly one attempt per mirror, attribution).

Needs a physical device / real accounts (cannot be verified in the sandbox): real SMS delivery
and Google consent screens, Keychain session persistence, StoreKit / Play Billing purchases and
restore, notification delivery and tap-to-open, camera capture, native map rendering and GPS
accuracy, and **real Overpass / Nominatim responses** (the sandbox has no route to either host,
so real-world coverage, the native map callouts for parking pins and the hand-off into Apple /
Google Maps were not exercised end-to-end here).
