export const colors = {
  // Daylight Luminous Canvas & Ceramic Surfaces
  bg: '#F2F4F8',
  canvasTop: '#E9F1FF',
  canvasMid: '#F4F6FB',
  canvasBottom: '#F2F3F7',

  surface: '#FFFFFF',
  surfaceSecondary: '#F6F7FA',
  surfaceTint: '#EDF4FF',
  surfaceGlassFallback: 'rgba(255, 255, 255, 0.74)',
  surfaceGlassRim: 'rgba(255, 255, 255, 0.92)',
  ceramicBorder: 'rgba(15, 23, 42, 0.055)',

  // Editorial 4-Tier Graphite Typography
  label: '#111318',
  secondaryLabel: '#5A6070',
  tertiaryLabel: '#8A90A0',
  quaternaryLabel: '#B5BAC6',

  // Hairlines & Fills
  separator: 'rgba(60, 60, 67, 0.10)',
  fill: '#E8EBF1',
  fillSecondary: '#F1F3F7',

  // Disciplined 3-Role Apple Accent Palette (+ subtle utility hues)
  blue: '#007AFF',
  blueDeep: '#0062D6',
  blueSoft: '#EBF4FF',
  green: '#16B364',
  greenSoft: '#E7F8EF',
  gold: '#D98A00',
  goldSoft: '#FFF6E0',

  // Semantic accents kept ultra-clean
  orange: '#FF9500',
  orangeSoft: '#FFF3E0',
  red: '#FF3B30',
  redSoft: '#FFECEA',
  indigo: '#5856D6',
  indigoSoft: '#EFEFFE',
  teal: '#1BA7C2',
  tealSoft: '#E7F7FA',
} as const;

export const radii = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 28,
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

/** Ceramic card elevation: crisp 1px specular border + soft ambient diffusion */
export const ceramicCard = {
  backgroundColor: colors.surface,
  borderRadius: radii.lg,
  borderWidth: 1,
  borderColor: colors.ceramicBorder,
  shadowColor: '#0F172A',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.045,
  shadowRadius: 18,
  elevation: 2,
} as const;

export const cardShadow = {
  shadowColor: '#0F172A',
  shadowOffset: { width: 0, height: 5 },
  shadowOpacity: 0.045,
  shadowRadius: 16,
  elevation: 2,
} as const;

export const floatingShadow = {
  shadowColor: '#0F172A',
  shadowOffset: { width: 0, height: 12 },
  shadowOpacity: 0.11,
  shadowRadius: 28,
  elevation: 10,
} as const;
