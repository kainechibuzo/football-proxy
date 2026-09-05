import type { ImageSourcePropType } from 'react-native';

export type Spot = {
  id: string;
  name: string;
  addressLine1: string;
  addressLine2: string;
  country: string;
  notes: string;
  savedAt: string; // ISO string
  isFavorite: boolean;
  /** Section used in Spot History grouping */
  group: 'Today' | 'Yesterday' | 'This Week' | 'Earlier';
  /** Preformatted time label as shown in the design */
  timeLabel: string;
};

export type User = {
  firstName: string;
  lastName: string;
  email: string;
  /** Bundled image (require) or remote URI */
  avatar: ImageSourcePropType;
  stats: { spotsSaved: number; favorites: number; trips: number };
};

export const mockUser: User = {
  firstName: 'Aida',
  lastName: 'Khan',
  email: 'aida.khan@example.com',
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  avatar: require('../../assets/images/avatar.png'),
  stats: { spotsSaved: 12, favorites: 8, trips: 24 },
};

export const mockSpots: Spot[] = [
  {
    id: 'spot-1',
    name: '123 Main Street',
    addressLine1: '123 Main Street',
    addressLine2: 'San Francisco, CA 94105',
    country: 'United States',
    notes: 'Near the entrance, level 2\nbetween columns B and C.',
    savedAt: new Date().toISOString(),
    isFavorite: false,
    group: 'Today',
    timeLabel: '9:41 AM',
  },
  {
    id: 'spot-2',
    name: '456 Market Street',
    addressLine1: '456 Market Street',
    addressLine2: 'San Francisco, CA 94105',
    country: 'United States',
    notes: 'Street parking, meter #4521.',
    savedAt: new Date(Date.now() - 86400000).toISOString(),
    isFavorite: true,
    group: 'Yesterday',
    timeLabel: 'Yesterday, 6:15 PM',
  },
  {
    id: 'spot-3',
    name: 'Golden Gate Park',
    addressLine1: 'Golden Gate Park',
    addressLine2: 'San Francisco, CA 94121',
    country: 'United States',
    notes: 'Lot near the Conservatory of Flowers.',
    savedAt: new Date(Date.now() - 3 * 86400000).toISOString(),
    isFavorite: false,
    group: 'This Week',
    timeLabel: 'May 20, 2024 · 3:30 PM',
  },
];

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
