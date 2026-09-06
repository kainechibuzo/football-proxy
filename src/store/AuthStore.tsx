import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import type { CustomerInfo } from 'react-native-purchases';
import {
  avatarUrlFromUser,
  displayIdentity,
  displayNameFromUser,
  getSession,
  onAuthStateChange,
  signOut as authSignOut,
} from '@/lib/auth';
import { hasSupabaseConfig } from '@/lib/env';
import {
  completeOnboardingRemote,
  fetchProfile,
  isTrialActive,
  startTrialRemote,
  trialDaysLeft,
  type Profile,
  type ReferralSource,
} from '@/lib/profile';
import {
  configurePurchases,
  getCustomerInfo,
  hasPremiumEntitlement,
  logOutPurchases,
  subscribeCustomerInfo,
} from '@/lib/purchases';
import { bindAuthRefreshToAppState } from '@/lib/supabase';
import { KEYS, clearAll as clearLocalData, readJSON, writeJSON } from '@/lib/storage';

/**
 * Where premium access comes from, in priority order. `null` = free tier.
 *  - 'subscription' : active RevenueCat entitlement (paid, or a store-side trial if you ever add one)
 *  - 'trial'        : the 5-day account trial recorded in Supabase (one per account, ever)
 */
export type PremiumSource = 'subscription' | 'trial' | null;

type AuthState = {
  /** False until the persisted session (if any) has been read. The root layout waits on this. */
  ready: boolean;
  /** True when Supabase env is present; false → the app shows a "not configured" notice. */
  configured: boolean;
  /**
   * Whether we know the signed-in user's profile yet. Routing waits for 'ready' so a returning
   * user is never flashed the onboarding screen; 'error' = no cache and the network failed.
   */
  profileStatus: ProfileStatus;
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  /** Onboarding is done when the *server* profile says so (survives reinstall/device switch). */
  hasOnboarded: boolean;
  customerInfo: CustomerInfo | null;
  premiumSource: PremiumSource;
  isPremium: boolean;
  trialDaysLeft: number;
  trialUsed: boolean;
  /** Derived display fields for the Profile screen. */
  displayName: { firstName: string; lastName: string };
  identity: string;
  avatarUrl: string | null;
};

type ProfileStatus = 'idle' | 'loading' | 'ready' | 'error';

type AuthActions = {
  refreshProfile: () => Promise<void>;
  /** Re-run the profile load after a network failure (used by the root "Try again" screen). */
  retryProfile: () => Promise<void>;
  completeOnboarding: (firstName: string, source: ReferralSource) => Promise<void>;
  /** Start the account-bound 5-day trial. Resolves with whether a trial was newly started. */
  startTrial: () => Promise<{ startedNow: boolean }>;
  /** Push a fresh CustomerInfo (after a purchase/restore) into state. */
  applyCustomerInfo: (info: CustomerInfo) => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<(AuthState & AuthActions) | null>(null);

/** Cached profile so a returning user is routed correctly before the network answers. */
const PROFILE_CACHE_KEY = KEYS.profileCache;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo | null>(null);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>('idle');
  const loadedForUser = useRef<string | null>(null);
  const hasCachedProfile = useRef(false);

  // ---- 1. Session bootstrap + listener ----
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [s, cached] = await Promise.all([getSession(), readJSON<Profile | null>(PROFILE_CACHE_KEY, null)]);
        if (cancelled) return;
        setSession(s);
        if (s && cached && cached.id === s.user.id) {
          setProfile(cached);
          hasCachedProfile.current = true;
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    const unsubscribe = onAuthStateChange((s) => {
      if (!cancelled) setSession(s);
    });
    const unbind = bindAuthRefreshToAppState();
    return () => {
      cancelled = true;
      unsubscribe();
      unbind();
    };
  }, []);

  // ---- 2. When the user changes: load profile, identify with RevenueCat ----
  const loadForUser = useCallback(async (u: User) => {
    // With a cached profile we can route immediately and refresh in the background.
    setProfileStatus(hasCachedProfile.current ? 'ready' : 'loading');
    try {
      const p = await fetchProfile(u.id);
      if (p) {
        setProfile(p);
        hasCachedProfile.current = true;
        void writeJSON(PROFILE_CACHE_KEY, p);
      }
      // p === null → no row yet (or Supabase not configured): treat as a brand-new user.
      setProfileStatus('ready');
    } catch (e) {
      if (__DEV__) console.warn('[auth] profile fetch failed', e);
      setProfileStatus(hasCachedProfile.current ? 'ready' : 'error');
    }
    try {
      await configurePurchases(u.id);
      const info = await getCustomerInfo();
      if (info) setCustomerInfo(info);
    } catch (e) {
      if (__DEV__) console.warn('[auth] purchases init failed', e);
    }
  }, []);

  useEffect(() => {
    const u = session?.user ?? null;
    if (!u) {
      loadedForUser.current = null;
      hasCachedProfile.current = false;
      setProfile(null);
      setCustomerInfo(null);
      setProfileStatus('idle');
      return;
    }
    if (loadedForUser.current === u.id) return;
    loadedForUser.current = u.id;
    void loadForUser(u);
  }, [session?.user, loadForUser]);

  useEffect(() => subscribeCustomerInfo((info) => setCustomerInfo(info)), []);

  // ---- Actions ----
  const refreshProfile = useCallback(async () => {
    const u = session?.user;
    if (!u) return;
    const p = await fetchProfile(u.id);
    if (p) {
      setProfile(p);
      void writeJSON(PROFILE_CACHE_KEY, p);
    }
  }, [session?.user]);

  const retryProfile = useCallback(async () => {
    const u = session?.user;
    if (!u) return;
    await loadForUser(u);
  }, [session?.user, loadForUser]);

  const completeOnboarding = useCallback(
    async (firstName: string, source: ReferralSource) => {
      const u = session?.user;
      if (!u) throw new Error('Not signed in');
      const p = await completeOnboardingRemote(u.id, firstName, source);
      if (p) {
        setProfile(p);
        void writeJSON(PROFILE_CACHE_KEY, p);
      }
    },
    [session?.user],
  );

  const startTrial = useCallback(async () => {
    const r = await startTrialRemote();
    setProfile((p) => {
      const next = p ? { ...p, trialStartedAt: r.trialStartedAt, trialEndsAt: r.trialEndsAt } : p;
      if (next) void writeJSON(PROFILE_CACHE_KEY, next);
      return next;
    });
    return { startedNow: r.startedNow };
  }, []);

  const applyCustomerInfo = useCallback((info: CustomerInfo) => setCustomerInfo(info), []);

  const signOut = useCallback(async () => {
    // Order matters: clear local data first so nothing re-persists, then end the sessions.
    await clearLocalData();
    setProfile(null);
    setCustomerInfo(null);
    setProfileStatus('idle');
    loadedForUser.current = null;
    hasCachedProfile.current = false;
    await Promise.allSettled([logOutPurchases(), authSignOut()]);
    setSession(null);
  }, []);

  // ---- Derived ----
  const value = useMemo<AuthState & AuthActions>(() => {
    const user = session?.user ?? null;
    const subscribed = hasPremiumEntitlement(customerInfo);
    const trialActive = isTrialActive(profile);
    const premiumSource: PremiumSource = subscribed ? 'subscription' : trialActive ? 'trial' : null;
    const nameFromProvider = displayNameFromUser(user);
    return {
      ready,
      configured: hasSupabaseConfig,
      profileStatus,
      session,
      user,
      profile,
      hasOnboarded: !!profile?.onboardedAt,
      customerInfo,
      premiumSource,
      isPremium: premiumSource !== null,
      trialDaysLeft: trialActive ? trialDaysLeft(profile) : 0,
      trialUsed: !!profile?.trialStartedAt,
      displayName: {
        firstName: profile?.firstName || nameFromProvider.firstName,
        lastName: nameFromProvider.lastName,
      },
      identity: displayIdentity(user),
      avatarUrl: avatarUrlFromUser(user),
      refreshProfile,
      retryProfile,
      completeOnboarding,
      startTrial,
      applyCustomerInfo,
      signOut,
    };
  }, [ready, profileStatus, session, profile, customerInfo, refreshProfile, retryProfile, completeOnboarding, startTrial, applyCustomerInfo, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
