/**
 * Public runtime configuration.
 *
 * Expo inlines any `EXPO_PUBLIC_*` variable at build time. None of these values are secrets:
 * the Supabase anon key is safe to ship (Row Level Security protects data) and RevenueCat's
 * public SDK keys are meant for the client. Copy `.env.example` to `.env` to fill them in.
 */

export const env = {
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  /** OAuth 2.0 *Web* client ID (used for both Android and iOS ID-token verification). */
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
  /** OAuth 2.0 iOS client ID (only needed on iOS). */
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
  revenueCatIosKey: process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY ?? '',
  revenueCatAndroidKey: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY ?? '',
  /** RevenueCat entitlement identifier that unlocks premium. */
  revenueCatEntitlement: process.env.EXPO_PUBLIC_REVENUECAT_ENTITLEMENT ?? 'premium',
};

export const hasSupabaseConfig = env.supabaseUrl.length > 0 && env.supabaseAnonKey.length > 0;
export const hasRevenueCatConfig = env.revenueCatIosKey.length > 0 || env.revenueCatAndroidKey.length > 0;

/** Trial length, mirrored from the SQL (`interval '5 days'`) for optimistic UI only. */
export const TRIAL_DAYS = 5;
