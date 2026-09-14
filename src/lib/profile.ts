import { hasSupabaseConfig } from './env';
import { supabase } from './supabase';

export type ReferralSource = 'app-store' | 'friend' | 'social' | 'other';

export type Profile = {
  id: string;
  firstName: string;
  referralSource: ReferralSource | null;
  onboardedAt: string | null;
  trialStartedAt: string | null;
  trialEndsAt: string | null;
};

type ProfileRow = {
  id: string;
  first_name: string | null;
  referral_source: ReferralSource | null;
  onboarded_at: string | null;
  trial_started_at: string | null;
  trial_ends_at: string | null;
};

function fromRow(r: ProfileRow): Profile {
  return {
    id: r.id,
    firstName: r.first_name ?? '',
    referralSource: r.referral_source,
    onboardedAt: r.onboarded_at,
    trialStartedAt: r.trial_started_at,
    trialEndsAt: r.trial_ends_at,
  };
}

/** Read the signed-in user's profile row (created by a DB trigger on sign-up). */
export async function fetchProfile(userId: string): Promise<Profile | null> {
  if (!hasSupabaseConfig) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('id, first_name, referral_source, onboarded_at, trial_started_at, trial_ends_at')
    .eq('id', userId)
    .maybeSingle<ProfileRow>();
  if (error) throw new Error(error.message);
  return data ? fromRow(data) : null;
}

/** Persist the onboarding answers and stamp onboarded_at (server truth for "skip onboarding"). */
export async function completeOnboardingRemote(userId: string, firstName: string, referralSource: ReferralSource): Promise<Profile | null> {
  if (!hasSupabaseConfig) return null;
  // Upsert (not update) so accounts created before the profiles migration still get a row.
  const { data, error } = await supabase
    .from('profiles')
    .upsert({ id: userId, first_name: firstName, referral_source: referralSource, onboarded_at: new Date().toISOString() }, { onConflict: 'id' })
    .select('id, first_name, referral_source, onboarded_at, trial_started_at, trial_ends_at')
    .single<ProfileRow>();
  if (error) throw new Error(error.message);
  return fromRow(data);
}

export type TrialResult = { trialStartedAt: string; trialEndsAt: string; startedNow: boolean };

/**
 * Start the 5-day trial for the signed-in account. Idempotent: if the account has ever had a
 * trial the original window is returned with startedNow=false — it can never be restarted.
 */
export async function startTrialRemote(): Promise<TrialResult> {
  if (!hasSupabaseConfig) throw new Error('Supabase is not configured');
  const { data, error } = await supabase.rpc('start_trial').single<{
    trial_started_at: string;
    trial_ends_at: string;
    started_now: boolean;
  }>();
  if (error) throw new Error(error.message);
  return { trialStartedAt: data.trial_started_at, trialEndsAt: data.trial_ends_at, startedNow: data.started_now };
}

export function isTrialActive(p: Pick<Profile, 'trialStartedAt' | 'trialEndsAt'> | null | undefined, now = Date.now()): boolean {
  return !!p?.trialStartedAt && !!p.trialEndsAt && new Date(p.trialEndsAt).getTime() > now;
}

export function trialDaysLeft(p: Pick<Profile, 'trialEndsAt'> | null | undefined, now = Date.now()): number {
  if (!p?.trialEndsAt) return 0;
  return Math.max(0, Math.ceil((new Date(p.trialEndsAt).getTime() - now) / 86_400_000));
}
