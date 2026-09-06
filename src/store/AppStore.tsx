import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { defaultUser, type PlanId, type Spot, type User } from '@/data/mock';
import { getCurrentFix, type Fix } from '@/lib/location';
import { reverseGeocode } from '@/lib/geocode';
import { KEYS, clearAll, readJSON, writeJSON } from '@/lib/storage';

export type Settings = {
  distanceUnit: 'Miles' | 'Kilometers';
  mapType: 'Standard' | 'Satellite' | 'Hybrid';
  saveFavorites: boolean;
  autoDetectLocation: boolean;
};

export type Onboarding = { firstName: string; source: string | null };

type PersistedUser = Pick<User, 'firstName' | 'lastName' | 'email' | 'stats'>;

type AppState = {
  /** False until AsyncStorage has been read; the root layout waits on this. */
  hydrated: boolean;
  /** True once the user has completed (or skipped) Welcome → Onboarding. */
  hasOnboarded: boolean;
  user: User;
  spots: Spot[];
  currentSpot: Spot | null;
  settings: Settings;
  isPro: boolean;
  selectedPlan: PlanId;
  onboarding: Onboarding;
  /** Latest device position, refreshed by Mark My Spot and the Map screen. */
  lastFix: Fix | null;
};

type AppActions = {
  /** Capture GPS + reverse-geocode and store a new spot. Throws LocationError on failure. */
  markCurrentSpot: () => Promise<Spot>;
  updateSpot: (id: string, patch: Partial<Spot>) => void;
  deleteSpot: (id: string) => void;
  toggleFavorite: (id: string) => void;
  setSettings: (patch: Partial<Settings>) => void;
  setOnboarding: (patch: Partial<Onboarding>) => void;
  setUserName: (firstName: string) => void;
  completeOnboarding: () => void;
  setSelectedPlan: (plan: PlanId) => void;
  upgradeToPro: () => void;
  setLastFix: (fix: Fix | null) => void;
  signOut: () => Promise<void>;
};

const AppContext = createContext<(AppState & AppActions) | null>(null);

const defaultSettings: Settings = {
  distanceUnit: 'Miles',
  mapType: 'Standard',
  saveFavorites: true,
  autoDetectLocation: true,
};

const initialState: AppState = {
  hydrated: false,
  hasOnboarded: false,
  user: defaultUser,
  spots: [],
  currentSpot: null,
  settings: defaultSettings,
  isPro: false,
  selectedPlan: 'yearly',
  onboarding: { firstName: '', source: 'app-store' },
  lastFix: null,
};

/* ------------------------------------------------------------------ */
/* Validators — keep corrupt / outdated storage from crashing the app  */
/* ------------------------------------------------------------------ */

function isSpot(v: unknown): v is Spot {
  if (!v || typeof v !== 'object') return false;
  const s = v as Record<string, unknown>;
  return (
    typeof s.id === 'string' &&
    typeof s.name === 'string' &&
    typeof s.savedAt === 'string' &&
    typeof s.latitude === 'number' &&
    typeof s.longitude === 'number' &&
    Number.isFinite(s.latitude) &&
    Number.isFinite(s.longitude)
  );
}
const isSpotArray = (v: unknown): v is Spot[] => Array.isArray(v) && v.every(isSpot);

function isSettings(v: unknown): v is Settings {
  if (!v || typeof v !== 'object') return false;
  const s = v as Record<string, unknown>;
  return (
    (s.distanceUnit === 'Miles' || s.distanceUnit === 'Kilometers') &&
    (s.mapType === 'Standard' || s.mapType === 'Satellite' || s.mapType === 'Hybrid') &&
    typeof s.saveFavorites === 'boolean' &&
    typeof s.autoDetectLocation === 'boolean'
  );
}

function isPersistedUser(v: unknown): v is PersistedUser {
  if (!v || typeof v !== 'object') return false;
  const u = v as Record<string, unknown>;
  return typeof u.firstName === 'string' && typeof u.email === 'string' && !!u.stats && typeof u.stats === 'object';
}

function isOnboarding(v: unknown): v is Onboarding {
  if (!v || typeof v !== 'object') return false;
  const o = v as Record<string, unknown>;
  return typeof o.firstName === 'string' && (o.source === null || typeof o.source === 'string');
}

const isBool = (v: unknown): v is boolean => typeof v === 'boolean';
const isStringOrNull = (v: unknown): v is string | null => v === null || typeof v === 'string';

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  const hydratedRef = useRef(false);
  /** Incremented on sign-out so persistence effects skip the reset render (storage stays empty). */
  const skipPersistOnce = useRef(false);

  // ---- Hydrate from AsyncStorage once on launch ----
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [spots, settings, user, onboarding, hasOnboarded, currentSpotId] = await Promise.all([
        readJSON<Spot[]>(KEYS.spots, [], isSpotArray),
        readJSON<Settings>(KEYS.settings, defaultSettings, isSettings),
        readJSON<PersistedUser | null>(KEYS.user, null, (v): v is PersistedUser | null => v === null || isPersistedUser(v)),
        readJSON<Onboarding>(KEYS.onboarding, initialState.onboarding, isOnboarding),
        readJSON<boolean>(KEYS.hasOnboarded, false, isBool),
        readJSON<string | null>(KEYS.currentSpotId, null, isStringOrNull),
      ]);
      if (cancelled) return;
      const sorted = [...spots].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
      const currentSpot = sorted.find((s) => s.id === currentSpotId) ?? sorted[0] ?? null;
      hydratedRef.current = true;
      setState((s) => ({
        ...s,
        hydrated: true,
        hasOnboarded,
        spots: sorted,
        currentSpot,
        settings,
        onboarding,
        user: user ? { ...defaultUser, ...user, stats: { ...defaultUser.stats, ...user.stats } } : defaultUser,
      }));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // ---- Persist slices whenever they change (after hydration) ----
  // Each effect is keyed on one slice so a change to e.g. settings does not rewrite spots.
  const canPersist = state.hydrated && !skipPersistOnce.current;

  useEffect(() => {
    if (!canPersist) return;
    void writeJSON(KEYS.spots, state.spots);
  }, [canPersist, state.spots]);

  useEffect(() => {
    if (!canPersist) return;
    void writeJSON(KEYS.currentSpotId, state.currentSpot?.id ?? null);
  }, [canPersist, state.currentSpot?.id]);

  useEffect(() => {
    if (!canPersist) return;
    void writeJSON(KEYS.settings, state.settings);
  }, [canPersist, state.settings]);

  useEffect(() => {
    if (!canPersist) return;
    const { firstName, lastName, email, stats } = state.user;
    void writeJSON(KEYS.user, { firstName, lastName, email, stats } satisfies PersistedUser);
  }, [canPersist, state.user]);

  useEffect(() => {
    if (!canPersist) return;
    void writeJSON(KEYS.onboarding, state.onboarding);
  }, [canPersist, state.onboarding]);

  useEffect(() => {
    if (!canPersist) return;
    void writeJSON(KEYS.hasOnboarded, state.hasOnboarded);
  }, [canPersist, state.hasOnboarded]);

  // Re-arm persistence after the sign-out reset render has been committed.
  useEffect(() => {
    if (skipPersistOnce.current) skipPersistOnce.current = false;
  });

  // ---- Actions ----

  const setLastFix = useCallback((fix: Fix | null) => {
    setState((s) => ({ ...s, lastFix: fix }));
  }, []);

  const markCurrentSpot = useCallback(async (): Promise<Spot> => {
    // 1. Real device position (throws LocationError if denied / unavailable).
    const fix = await getCurrentFix();
    setState((s) => ({ ...s, lastFix: fix }));

    // 2. Reverse geocode — never throws, falls back to a coordinate label.
    const address = await reverseGeocode(fix);

    const now = new Date();
    const spot: Spot = {
      id: `spot-${now.getTime()}-${Math.random().toString(36).slice(2, 7)}`,
      name: address.line1,
      addressLine1: address.line1,
      addressLine2: address.line2,
      country: address.country,
      notes: '',
      savedAt: now.toISOString(),
      isFavorite: false,
      latitude: fix.latitude,
      longitude: fix.longitude,
      accuracy: fix.accuracy,
      approximateAddress: address.approximate,
    };

    setState((s) => ({
      ...s,
      currentSpot: spot,
      spots: [spot, ...s.spots],
      user: {
        ...s.user,
        stats: { ...s.user.stats, spotsSaved: s.user.stats.spotsSaved + 1 },
      },
    }));
    return spot;
  }, []);

  const updateSpot = useCallback((id: string, patch: Partial<Spot>) => {
    setState((s) => {
      const spots = s.spots.map((sp) => (sp.id === id ? { ...sp, ...patch } : sp));
      const currentSpot = s.currentSpot && s.currentSpot.id === id ? { ...s.currentSpot, ...patch } : s.currentSpot;
      return { ...s, spots, currentSpot };
    });
  }, []);

  const deleteSpot = useCallback((id: string) => {
    setState((s) => {
      const spots = s.spots.filter((sp) => sp.id !== id);
      const currentSpot = s.currentSpot && s.currentSpot.id === id ? (spots[0] ?? null) : s.currentSpot;
      return { ...s, spots, currentSpot };
    });
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setState((s) => {
      const target = s.spots.find((sp) => sp.id === id);
      if (!target) return s;
      const nowFav = !target.isFavorite;
      return {
        ...s,
        spots: s.spots.map((sp) => (sp.id === id ? { ...sp, isFavorite: nowFav } : sp)),
        currentSpot: s.currentSpot && s.currentSpot.id === id ? { ...s.currentSpot, isFavorite: nowFav } : s.currentSpot,
        user: {
          ...s.user,
          stats: { ...s.user.stats, favorites: Math.max(0, s.user.stats.favorites + (nowFav ? 1 : -1)) },
        },
      };
    });
  }, []);

  const setSettings = useCallback((patch: Partial<Settings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  }, []);

  const setOnboarding = useCallback((patch: Partial<Onboarding>) => {
    setState((s) => ({ ...s, onboarding: { ...s.onboarding, ...patch } }));
  }, []);

  const setUserName = useCallback((firstName: string) => {
    setState((s) => ({ ...s, user: { ...s.user, firstName: firstName || s.user.firstName } }));
  }, []);

  const completeOnboarding = useCallback(() => {
    setState((s) => ({ ...s, hasOnboarded: true }));
  }, []);

  const setSelectedPlan = useCallback((plan: PlanId) => {
    setState((s) => ({ ...s, selectedPlan: plan }));
  }, []);

  const upgradeToPro = useCallback(() => {
    setState((s) => ({ ...s, isPro: true }));
  }, []);

  const signOut = useCallback(async () => {
    // Suppress the persistence effects for the reset render, otherwise they would immediately
    // re-write default values and the next launch would look like a returning user's.
    skipPersistOnce.current = true;
    setState({ ...initialState, hydrated: true });
    await clearAll();
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      markCurrentSpot,
      updateSpot,
      deleteSpot,
      toggleFavorite,
      setSettings,
      setOnboarding,
      setUserName,
      completeOnboarding,
      setSelectedPlan,
      upgradeToPro,
      setLastFix,
      signOut,
    }),
    [
      state,
      markCurrentSpot,
      updateSpot,
      deleteSpot,
      toggleFavorite,
      setSettings,
      setOnboarding,
      setUserName,
      completeOnboarding,
      setSelectedPlan,
      upgradeToPro,
      setLastFix,
      signOut,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
