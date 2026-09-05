import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { mockSpots, mockUser, type Spot, type User, type PlanId } from '@/data/mock';

type Settings = {
  distanceUnit: 'Miles' | 'Kilometers';
  mapType: 'Standard' | 'Satellite' | 'Hybrid';
  saveFavorites: boolean;
  autoDetectLocation: boolean;
};

type AppState = {
  user: User;
  spots: Spot[];
  currentSpot: Spot | null;
  settings: Settings;
  isPro: boolean;
  selectedPlan: PlanId;
  onboarding: { firstName: string; source: string | null };
};

type AppActions = {
  markCurrentSpot: () => Spot;
  updateSpot: (id: string, patch: Partial<Spot>) => void;
  deleteSpot: (id: string) => void;
  toggleFavorite: (id: string) => void;
  setSettings: (patch: Partial<Settings>) => void;
  setOnboarding: (patch: Partial<AppState['onboarding']>) => void;
  setUserName: (firstName: string) => void;
  setSelectedPlan: (plan: PlanId) => void;
  upgradeToPro: () => void;
  signOut: () => void;
};

const AppContext = createContext<(AppState & AppActions) | null>(null);

const initialState: AppState = {
  user: mockUser,
  spots: mockSpots,
  currentSpot: mockSpots[0],
  settings: {
    distanceUnit: 'Miles',
    mapType: 'Standard',
    saveFavorites: true,
    autoDetectLocation: true,
  },
  isPro: false,
  selectedPlan: 'yearly',
  onboarding: { firstName: '', source: 'app-store' },
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(initialState);

  const markCurrentSpot = useCallback(() => {
    const now = new Date();
    const time = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const spot: Spot = {
      id: `spot-${Date.now()}`,
      name: '123 Main Street',
      addressLine1: '123 Main Street',
      addressLine2: 'San Francisco, CA 94105',
      country: 'United States',
      notes: 'Near the entrance, level 2\nbetween columns B and C.',
      savedAt: now.toISOString(),
      isFavorite: false,
      group: 'Today',
      timeLabel: time,
    };
    setState((s) => ({
      ...s,
      currentSpot: spot,
      spots: [spot, ...s.spots.filter((x) => x.id !== spot.id)],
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
      const currentSpot =
        s.currentSpot && s.currentSpot.id === id ? { ...s.currentSpot, ...patch } : s.currentSpot;
      return { ...s, spots, currentSpot };
    });
  }, []);

  const deleteSpot = useCallback((id: string) => {
    setState((s) => {
      const spots = s.spots.filter((sp) => sp.id !== id);
      const currentSpot = s.currentSpot && s.currentSpot.id === id ? null : s.currentSpot;
      return { ...s, spots, currentSpot };
    });
  }, []);

  const toggleFavorite = useCallback((id: string) => {
    setState((s) => ({
      ...s,
      spots: s.spots.map((sp) => (sp.id === id ? { ...sp, isFavorite: !sp.isFavorite } : sp)),
      currentSpot:
        s.currentSpot && s.currentSpot.id === id
          ? { ...s.currentSpot, isFavorite: !s.currentSpot.isFavorite }
          : s.currentSpot,
    }));
  }, []);

  const setSettings = useCallback((patch: Partial<Settings>) => {
    setState((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  }, []);

  const setOnboarding = useCallback((patch: Partial<AppState['onboarding']>) => {
    setState((s) => ({ ...s, onboarding: { ...s.onboarding, ...patch } }));
  }, []);

  const setUserName = useCallback((firstName: string) => {
    setState((s) => ({ ...s, user: { ...s.user, firstName: firstName || s.user.firstName } }));
  }, []);

  const setSelectedPlan = useCallback((plan: PlanId) => {
    setState((s) => ({ ...s, selectedPlan: plan }));
  }, []);

  const upgradeToPro = useCallback(() => {
    setState((s) => ({ ...s, isPro: true }));
  }, []);

  const signOut = useCallback(() => {
    setState(initialState);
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
      setSelectedPlan,
      upgradeToPro,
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
      setSelectedPlan,
      upgradeToPro,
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
