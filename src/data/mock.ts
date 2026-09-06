import type { ImageSourcePropType } from 'react-native';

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
};

export type User = {
  firstName: string;
  lastName: string;
  email: string;
  /** Bundled image (require) or remote URI */
  avatar: ImageSourcePropType;
  stats: { spotsSaved: number; favorites: number; trips: number };
};

export const defaultUser: User = {
  firstName: 'Aida',
  lastName: 'Khan',
  email: 'aida.khan@example.com',
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  avatar: require('../../assets/images/avatar.png'),
  stats: { spotsSaved: 0, favorites: 0, trips: 0 },
};

export const referralSources = [
  { id: 'app-store', label: 'App Store', icon: 'apple' },
  { id: 'friend', label: 'Friend / Referral', icon: 'person' },
  { id: 'social', label: 'Social Media', icon: 'hash' },
  { id: 'other', label: 'Other', icon: 'dots' },
] as const;

export type ReferralSourceId = (typeof referralSources)[number]['id'];

export const distanceUnits = ['Miles', 'Kilometers'] as const;
export const mapTypes = ['Standard', 'Satellite', 'Hybrid'] as const;

export type PlanId = 'monthly' | 'yearly' | 'lifetime';

export const plans: {
  id: PlanId;
  title: string;
  price: string;
  period: string;
  note?: string;
  badge?: string;
}[] = [
  { id: 'monthly', title: 'Monthly', price: '$2.99', period: '/ month', note: 'Billed monthly' },
  {
    id: 'yearly',
    title: 'Yearly',
    price: '$19.99',
    period: '/ year',
    note: 'Only $1.67 / month',
    badge: 'Save 44%',
  },
  { id: 'lifetime', title: 'Lifetime', price: '$49.99', period: 'one-time', note: 'Pay once, own forever' },
];

export const proFeatures = [
  { icon: 'infinite', title: 'Unlimited spot history', body: 'Keep every spot you have ever saved.' },
  { icon: 'star', title: 'Unlimited favorites', body: 'Save all your go-to parking places.' },
  { icon: 'photo', title: 'Photo notes', body: 'Attach photos of your level, row and pillar.' },
  { icon: 'bell', title: 'Meter reminders', body: 'Get notified before your parking expires.' },
] as const;
