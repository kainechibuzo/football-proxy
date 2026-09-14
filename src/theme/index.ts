/**
 * Findr design tokens — sampled from the reference design sheet.
 */
export const colors = {
  // Brand
  primary: '#1565C0',
  primaryDark: '#0D4FA0',
  primaryLight: '#E3EEFA',
  primarySoft: '#D6E6F8',
  accent: '#F47A1F',
  accentSoft: '#F9B27A',
  accentLight: '#FDE6D3',

  // Neutrals
  background: '#FFFFFF',
  surface: '#FFFFFF',
  screen: '#F7F9FC',
  border: '#E3E8EF',
  borderStrong: '#CBD5E1',
  divider: '#EEF2F6',

  // Text
  text: '#111827',
  textSecondary: '#6B7280',
  textMuted: '#9CA3AF',
  textOnPrimary: '#FFFFFF',

  // Semantic
  danger: '#E53935',
  dangerSoft: '#FDECEC',
  success: '#22C55E',
  successDark: '#16A34A',
  star: '#F5B301',

  // Map palette
  mapBase: '#F3F4F6',
  mapRoad: '#FFFFFF',
  mapBlock: '#E9ECF1',
  mapPark: '#DDEEDC',
  mapWater: '#D6E8F7',
} as const;

export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export const radii = {
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const shadows = {
  card: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  float: {
    shadowColor: '#0F172A',
    shadowOpacity: 0.12,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
} as const;

export const layout = {
  screenPadding: 20,
  tabBarHeight: 64,
} as const;
