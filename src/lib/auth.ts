import { Platform } from 'react-native';
import type { Session, User } from '@supabase/supabase-js';
import { env, hasSupabaseConfig } from './env';
import { supabase } from './supabase';

export type AuthProviderId = 'google' | 'phone' | 'email';

export class AuthError extends Error {
  code: 'cancelled' | 'not-configured' | 'network' | 'invalid-code' | 'rate-limited' | 'unknown';
  constructor(code: AuthError['code'], message: string) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

export function describeAuthError(err: unknown): string {
  if (err instanceof AuthError) {
    switch (err.code) {
      case 'cancelled':
        return 'Sign-in was cancelled.';
      case 'not-configured':
        return 'Sign-in is not configured for this build yet. Add the Supabase / Google keys to .env and rebuild.';
      case 'invalid-code':
        return 'That code is not right or has expired. Please try again.';
      case 'rate-limited':
        return 'Too many attempts. Please wait a minute and try again.';
      case 'network':
        return 'No connection. Check your network and try again.';
      default:
        return err.message || 'Something went wrong. Please try again.';
    }
  }
  return err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.';
}

function mapSupabaseError(e: { message: string; status?: number }): AuthError {
  const m = e.message.toLowerCase();
  if (e.status === 429 || m.includes('rate limit')) return new AuthError('rate-limited', e.message);
  if (m.includes('otp') || m.includes('token') || m.includes('expired') || m.includes('invalid')) return new AuthError('invalid-code', e.message);
  if (m.includes('network') || m.includes('fetch')) return new AuthError('network', e.message);
  return new AuthError('unknown', e.message);
}

/* -------------------------------------------------------------------------- */
/* Session                                                                     */
/* -------------------------------------------------------------------------- */

export async function getSession(): Promise<Session | null> {
  if (!hasSupabaseConfig) return null;
  const { data } = await supabase.auth.getSession();
  return data.session;
}

export function onAuthStateChange(cb: (session: Session | null) => void) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => cb(session));
  return () => data.subscription.unsubscribe();
}

export async function signOut(): Promise<void> {
  if (!hasSupabaseConfig) return;
  // Also revoke the Google session on native so the account chooser shows next time.
  if (Platform.OS !== 'web') {
    try {
      const { GoogleSignin } = await import('@react-native-google-signin/google-signin');
      await GoogleSignin.signOut();
    } catch {
      /* not signed in with Google / module missing in Expo Go */
    }
  }
  const { error } = await supabase.auth.signOut();
  if (error && !/session/i.test(error.message)) throw mapSupabaseError(error);
}

/* -------------------------------------------------------------------------- */
/* Google                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Native: Google Sign-In SDK → ID token → supabase.auth.signInWithIdToken (Supabase verifies the
 * token server-side; no browser round-trip).
 *   The open-source Google Sign-In module cannot attach a nonce to the request, so the Supabase
 *   Google provider must have "Skip nonce check" enabled (Dashboard → Auth → Providers → Google).
 * Web: standard OAuth redirect handled by Supabase (PKCE); the session comes back via the URL.
 */
export async function signInWithGoogle(): Promise<Session | null> {
  if (!hasSupabaseConfig) throw new AuthError('not-configured', 'Supabase is not configured');

  if (Platform.OS === 'web') {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : undefined },
    });
    if (error) throw mapSupabaseError(error);
    return null; // page navigates away; session is picked up on return
  }

  if (!env.googleWebClientId) throw new AuthError('not-configured', 'Google web client ID missing');

  const { GoogleSignin, isSuccessResponse, isErrorWithCode, statusCodes } = await import('@react-native-google-signin/google-signin');

  GoogleSignin.configure({
    webClientId: env.googleWebClientId,
    iosClientId: env.googleIosClientId || undefined,
    offlineAccess: false,
  });

  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) throw new AuthError('cancelled', 'Google sign-in cancelled');
    const idToken = response.data.idToken;
    if (!idToken) throw new AuthError('unknown', 'Google did not return an ID token');

    const { data, error } = await supabase.auth.signInWithIdToken({ provider: 'google', token: idToken });
    if (error) throw mapSupabaseError(error);
    return data.session;
  } catch (e) {
    if (e instanceof AuthError) throw e;
    if (isErrorWithCode(e)) {
      if (e.code === statusCodes.SIGN_IN_CANCELLED) throw new AuthError('cancelled', 'Google sign-in cancelled');
      if (e.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) throw new AuthError('unknown', 'Google Play Services are not available on this device');
      if (e.code === statusCodes.IN_PROGRESS) throw new AuthError('unknown', 'Sign-in already in progress');
    }
    throw new AuthError('unknown', e instanceof Error ? e.message : String(e));
  }
}

/* -------------------------------------------------------------------------- */
/* Phone (SMS OTP)                                                             */
/* -------------------------------------------------------------------------- */

/** Normalise user input to E.164 ("+2348012345678"). Returns null when clearly invalid. */
export function normalizePhone(input: string, defaultCountryCode = '+234'): string | null {
  let digits = input.replace(/[^\d+]/g, '');
  if (digits.startsWith('00')) digits = `+${digits.slice(2)}`;
  if (!digits.startsWith('+')) {
    if (digits.startsWith('0')) digits = digits.slice(1);
    digits = `${defaultCountryCode}${digits}`;
  }
  const body = digits.slice(1);
  if (!/^\d{8,15}$/.test(body)) return null;
  return `+${body}`;
}

export async function sendPhoneOtp(phoneE164: string): Promise<void> {
  if (!hasSupabaseConfig) throw new AuthError('not-configured', 'Supabase is not configured');
  const { error } = await supabase.auth.signInWithOtp({ phone: phoneE164, options: { channel: 'sms' } });
  if (error) throw mapSupabaseError(error);
}

export async function verifyPhoneOtp(phoneE164: string, code: string): Promise<Session | null> {
  if (!hasSupabaseConfig) throw new AuthError('not-configured', 'Supabase is not configured');
  const { data, error } = await supabase.auth.verifyOtp({ phone: phoneE164, token: code.trim(), type: 'sms' });
  if (error) throw mapSupabaseError(error);
  return data.session;
}

/* -------------------------------------------------------------------------- */
/* Email (6-digit code, same OTP UX as phone)                                  */
/* -------------------------------------------------------------------------- */

export async function sendEmailOtp(email: string): Promise<void> {
  if (!hasSupabaseConfig) throw new AuthError('not-configured', 'Supabase is not configured');
  const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: true } });
  if (error) throw mapSupabaseError(error);
}

export async function verifyEmailOtp(email: string, code: string): Promise<Session | null> {
  if (!hasSupabaseConfig) throw new AuthError('not-configured', 'Supabase is not configured');
  const { data, error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
  if (error) throw mapSupabaseError(error);
  return data.session;
}

/* -------------------------------------------------------------------------- */
/* Display helpers                                                             */
/* -------------------------------------------------------------------------- */

export function displayIdentity(user: User | null | undefined): string {
  if (!user) return '';
  return user.email ?? user.phone ?? (user.user_metadata?.email as string | undefined) ?? '';
}

export function displayNameFromUser(user: User | null | undefined): { firstName: string; lastName: string } {
  const full = (user?.user_metadata?.full_name ?? user?.user_metadata?.name ?? '') as string;
  const [firstName = '', ...rest] = full.trim().split(/\s+/);
  return { firstName, lastName: rest.join(' ') };
}

export function avatarUrlFromUser(user: User | null | undefined): string | null {
  const url = (user?.user_metadata?.avatar_url ?? user?.user_metadata?.picture) as string | undefined;
  return url && /^https?:\/\//.test(url) ? url : null;
}
