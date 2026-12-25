export const colors = {
  // Apple iOS Light System Surfaces
  bg: '#F2F2F7',
  surface: '#FFFFFF',
  surfaceSecondary: '#F9F9FB',
  surfaceTint: '#EFF3FA',

  // Typography
  label: '#1C1C1E',
  secondaryLabel: '#636366',
  tertiaryLabel: '#8E8E93',
  quaternaryLabel: '#AEAEB2',

  // Hairlines & Fills
  separator: '#E5E5EA',
  fill: '#E9E9EE',
  fillSecondary: '#F2F2F7',

  // iOS System Accent Palette
  blue: '#007AFF',
  blueSoft: '#EBF4FF',
  green: '#34C759',
  greenSoft: '#EAF9EE',
  orange: '#FF9500',
  orangeSoft: '#FFF4E5',
  red: '#FF3B30',
  redSoft: '#FFECEB',
  indigo: '#5856D6',
  indigoSoft: '#EFEFFE',
  teal: '#30B0C7',
  tealSoft: '#E8F7FA',
  gold: '#D98A00',
  goldSoft: '#FFF7E0',
} as const;

export const radii = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  pill: 999,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const cardShadow = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.045,
  shadowRadius: 10,
  elevation: 2,
} as const;

export const floatingShadow = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.12,
  shadowRadius: 20,
  elevation: 8,
} as const;
