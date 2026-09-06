import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { MAX_CHECKPOINTS, defaultStats, type Checkpoint, type Spot, type Stats } from '@/data/mock';
import { getCurrentFix, type Fix } from '@/lib/location';
import { reverseGeocode } from '@/lib/geocode';
import { deleteSpotPhoto, pickSpotPhoto, type PhotoSource } from '@/lib/photos';
import { cancelReminder, ensureNotificationPermission, scheduleMeterReminder } from '@/lib/notifications';
import { KEYS, readJSON, writeJSON } from '@/lib/storage';

/**
 * Device-local app state: spots, settings, counters.
 * Identity, onboarding and premium entitlement live in AuthStore (server-backed).
 */

export type Settings = {
  distanceUnit: 'Miles' | 'Kilometers';
  mapType: 'Standard' | 'Satellite' | 'Hybrid';
  saveFavorites: boolean;
  autoDetectLocation: boolean;
  /** Minutes before the meter expires to fire the reminder. */
  reminderLeadMinutes: number;
};

type AppState = {
  /** False until AsyncStorage has been read; the root layout waits on this. */
  hydrated: boolean;
  spots: Spot[];
  currentSpot: Spot | null;
  settings: Settings;
  stats: Stats;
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
  setLastFix: (fix: Fix | null) => void;
  /** Premium: attach / replace the photo note. Throws PhotoError. */
  attachPhoto: (id: string, source: PhotoSource) => Promise<void>;
  removePhoto: (id: string) => Promise<void>;
  /** Premium: schedule a meter reminder. Resolves false when notifications are not permitted. */
  setReminder: (id: string, expiresAt: Date) => Promise<boolean>;
  clearReminder: (id: string) => Promise<void>;
  /**
   * Premium: drop a checkpoint at the current GPS position on the way away from the car.
   * Throws LocationError; returns null when the spot already has MAX_CHECKPOINTS.
   */
  addCheckpoint: (id: string, name?: string) => Promise<Checkpoint | null>;
  removeCheckpoint: (id: string, checkpointId: string) => void;
  clearCheckpoints: (id: string) => void;
  /** Forget everything on this device (called by AuthStore.signOut after storage is cleared). */
  resetLocal: () => void;
};

const AppContext = createContext<(AppState & AppActions) | null>(null);

const defaultSettings: Settings = {
  distanceUnit: 'Miles',
  mapType: 'Standard',
  saveFavorites: true,
  autoDetectLocation: true,
  reminderLeadMinutes: 10,
};

const initialState: AppState = {
  hydrated: false,
  spots: [],
  currentSpot: null,
  settings: defaultSettings,
  stats: defaultStats,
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

function isStats(v: unknown): v is Stats {
  if (!v || typeof v !== 'object') return false;
  const s = v as Record<string, unknown>;
  return typeof s.spotsSaved === 'number' && typeof s.favorites === 'number' && typeof s.trips === 'number';
}

const isStringOrNull = (v: unknown): v is string | null => v === null || typeof v === 'string';

/* ------------------------------------------------------------------ */
/* Provider                                                            */
/* ------------------------------------------------------------------ */

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);
  /** Set during resetLocal() so persistence effects skip the reset render (storage stays empty). */
  const skipPersistOnce = useRef(false);

  // ---- Hydrate from AsyncStorage once on launch ----
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [spots, settings, stats, currentSpotId] = await Promise.all([
        readJSON<Spot[]>(KEYS.spots, [], isSpotArray),
        readJSON<Settings>(KEYS.settings, defaultSettings, isSettings),
        readJSON<Stats>(KEYS.stats, defaultStats, isStats),
        readJSON<string | null>(KEYS.currentSpotId, null, isStringOrNull),
      ]);
      if (cancelled) return;
      const sorted = [...spots].sort((a, b) => b.savedAt.localeCompare(a.savedAt));
      const currentSpot = sorted.find((s) => s.id === currentSpotId) ?? sorted[0] ?? null;
      setState((s) => ({
        ...s,
        hydrated: true,
        spots: sorted,
        currentSpot,
        settings: { ...defaultSettings, ...settings },
        stats,
      }));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // ---- Persist slices whenever they change (after hydration) ----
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
    void writeJSON(KEYS.stats, state.stats);
  }, [canPersist, state.stats]);

  useEffect(() => {
    if (skipPersistOnce.current) skipPersistOnce.current = false;
  });

  // ---- Actions ----

  const setLastFix = useCallback((fix: Fix | null) => {
    setState((s) => ({ ...s, lastFix: fix }));
  }, []);

  const markCurrentSpot = useCallback(async (): Promise<Spot> => {
    const fix = await getCurrentFix();
    setState((s) => ({ ...s, lastFix: fix }));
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
      photoUri: null,
      reminder: null,
      checkpoints: [],
    };

    setState((s) => ({
      ...s,
      currentSpot: spot,
      spots: [spot, ...s.spots],
      stats: { ...s.stats, spotsSaved: s.stats.spotsSaved + 1 },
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
      const target = s.spots.find((sp) => sp.id === id);
      if (target?.reminder) void cancelReminder(target.reminder.notificationId);
      if (target?.photoUri) void deleteSpotPhoto(target.photoUri);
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
        stats: { ...s.stats, favorites: Math.max(0, s.stats.favorites + (nowFav ? 1 : -1)) },
      };
    });
  }, []);

  const setSettings = useCallback((patch: Partial<Settings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  }, []);

  const attachPhoto = useCallback(
    async (id: string, source: PhotoSource) => {
      const uri = await pickSpotPhoto(source, id);
      const previous = state.spots.find((sp) => sp.id === id)?.photoUri;
      updateSpot(id, { photoUri: uri });
      if (previous && previous !== uri) void deleteSpotPhoto(previous);
    },
    [state.spots, updateSpot],
  );

  const removePhoto = useCallback(
    async (id: string) => {
      const previous = state.spots.find((sp) => sp.id === id)?.photoUri;
      updateSpot(id, { photoUri: null });
      await deleteSpotPhoto(previous);
    },
    [state.spots, updateSpot],
  );

  const setReminder = useCallback(
    async (id: string, expiresAt: Date) => {
      const spot = state.spots.find((sp) => sp.id === id);
      if (!spot) return false;
      const ok = await ensureNotificationPermission();
      if (!ok) return false;
      if (spot.reminder) await cancelReminder(spot.reminder.notificationId);
      const reminder = await scheduleMeterReminder({
        spotId: id,
        spotName: spot.name,
        expiresAt,
        leadMinutes: state.settings.reminderLeadMinutes,
      });
      updateSpot(id, { reminder });
      return true;
    },
    [state.spots, state.settings.reminderLeadMinutes, updateSpot],
  );

  const clearReminder = useCallback(
    async (id: string) => {
      const spot = state.spots.find((sp) => sp.id === id);
      if (spot?.reminder) await cancelReminder(spot.reminder.notificationId);
      updateSpot(id, { reminder: null });
    },
    [state.spots, updateSpot],
  );

  const addCheckpoint = useCallback(
    async (id: string, name?: string) => {
      const spot = state.spots.find((sp) => sp.id === id);
      if (!spot) return null;
      const existing = spot.checkpoints ?? [];
      if (existing.length >= MAX_CHECKPOINTS) return null;
      const fix = await getCurrentFix({ timeoutMs: 15000 });
      setState((s) => ({ ...s, lastFix: fix }));
      const checkpoint: Checkpoint = {
        id: `cp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: name?.trim() || `Checkpoint ${existing.length + 1}`,
        latitude: fix.latitude,
        longitude: fix.longitude,
        createdAt: new Date().toISOString(),
      };
      updateSpot(id, { checkpoints: [...existing, checkpoint] });
      return checkpoint;
    },
    [state.spots, updateSpot],
  );

  const removeCheckpoint = useCallback(
    (id: string, checkpointId: string) => {
      const spot = state.spots.find((sp) => sp.id === id);
      if (!spot) return;
      updateSpot(id, { checkpoints: (spot.checkpoints ?? []).filter((c) => c.id !== checkpointId) });
    },
    [state.spots, updateSpot],
  );

  const clearCheckpoints = useCallback((id: string) => updateSpot(id, { checkpoints: [] }), [updateSpot]);

  const resetLocal = useCallback(() => {
    skipPersistOnce.current = true;
    setState({ ...initialState, hydrated: true });
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      markCurrentSpot,
      updateSpot,
      deleteSpot,
      toggleFavorite,
      setSettings,
      setLastFix,
      attachPhoto,
      removePhoto,
      setReminder,
      clearReminder,
      addCheckpoint,
      removeCheckpoint,
      clearCheckpoints,
      resetLocal,
    }),
    [
      state,
      markCurrentSpot,
      updateSpot,
      deleteSpot,
      toggleFavorite,
      setSettings,
      setLastFix,
      attachPhoto,
      removePhoto,
      setReminder,
      clearReminder,
      addCheckpoint,
      removeCheckpoint,
      clearCheckpoints,
      resetLocal,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
