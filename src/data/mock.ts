export type Spot = {
  id: string;
  /** User-editable label; defaults to the street address line. */
  name: string;
  addressLine1: string;
  addressLine2: string;
  country: string;
  notes: string;
  /** ISO timestamp of when the spot was saved. */
  savedAt: string;
  isFavorite: boolean;
  /** Real device coordinates captured when the spot was saved. */
  latitude: number;
  longitude: number;
  /** GPS horizontal accuracy in metres at save time (null when unknown). */
  accuracy: number | null;
  /** True when reverse geocoding failed and the address is a coordinate label. */
  approximateAddress?: boolean;
  /** Premium: local file URI of an attached photo note. */
  photoUri?: string | null;
  /** Premium: scheduled meter reminder (local notification). */
  reminder?: { notificationId: string; fireAt: string; expiresAt: string } | null;
  /**
   * Premium: waypoints dropped while walking away from the car (garage exit, elevator, mall
   * entrance…), in the order they were created. Directions retrace them in reverse.
   */
  checkpoints?: Checkpoint[];
};

export type Checkpoint = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  createdAt: string;
};

/** Upper bound for premium accounts — keeps the map legible and storage tiny. */
export const MAX_CHECKPOINTS = 10;

export type Stats = { spotsSaved: number; favorites: number; trips: number };
export const defaultStats: Stats = { spotsSaved: 0, favorites: 0, trips: 0 };

export const referralSources = [
  { id: 'app-store', label: 'App Store', icon: 'apple' },
  { id: 'friend', label: 'Friend / Referral', icon: 'person' },
  { id: 'social', label: 'Social Media', icon: 'hash' },
  { id: 'other', label: 'Other', icon: 'dots' },
] as const;

export type ReferralSourceId = (typeof referralSources)[number]['id'];

export const distanceUnits = ['Miles', 'Kilometers'] as const;
export const mapTypes = ['Standard', 'Satellite', 'Hybrid'] as const;

/** Free tier limits. The core loop (mark → view → navigate) is never gated. */
export const FREE_HISTORY_LIMIT = 5;
export const FREE_CHECKPOINT_LIMIT = 0;

export const proFeatures = [
  { icon: 'photo', title: 'Photo notes', body: 'Attach a photo of your level, row or pillar.' },
  { icon: 'bell', title: 'Meter reminders', body: 'Get notified before your parking expires.' },
  { icon: 'infinite', title: 'Extended spot history', body: `Keep every spot, not just the last ${FREE_HISTORY_LIMIT}.` },
  { icon: 'pins', title: 'Route checkpoints', body: 'Drop extra pins (entrance, stairwell) on the way to your car.' },
] as const;
