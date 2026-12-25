/**
 * LiftLog Solar Editorial Design System (Gentler Streak × Nike Run Club × Hermès Sport)
 * Warm sunlit limestone canvas paired with expressive sculptural color blocks,
 * deep espresso monoliths, and genuine iOS 26 Liquid Glass refraction.
 */
export const colors = {
  // Warm Sunlit Alabaster-Limestone Canvas (Zero cold gray!)
  bg: '#F7F1E8',
  canvasTop: '#FDF4E6',
  canvasMid: '#F7EFE3',
  canvasBottom: '#F1E5D6',

  // Warm Porcelain & Sandstone Surfaces
  surface: '#FFFDF9',
  surfaceSecondary: '#F2E9DC',
  surfaceTint: '#FFF1E3',
  surfaceGlassFallback: 'rgba(255, 252, 246, 0.78)',
  surfaceGlassRim: 'rgba(255, 255, 255, 0.92)',
  ceramicBorder: 'rgba(128, 84, 42, 0.10)',

  // Deep Espresso Editorial 4-Tier Typography
  label: '#1C1612',
  secondaryLabel: '#635547',
  tertiaryLabel: '#968675',
  quaternaryLabel: '#C2B4A4',

  // Warm Hairlines & Fills
  separator: 'rgba(110, 74, 40, 0.11)',
  fill: '#EAE0D2',
  fillSecondary: '#F2E9DD',

  // Signature Solar Athletic Palette
  // (`blue` aliases primary Solar Flame so every interactive control shifts away from iOS Settings blue)
  blue: '#EA580C',
  blueDeep: '#C2410C',
  blueSoft: '#FFECE2',

  flame: '#FF5A2C',
  flameDeep: '#D94015',
  flameSoft: '#FFECE4',

  obsidian: '#1C1612',
  obsidianElevated: '#28211C',
  obsidianRim: 'rgba(255, 224, 194, 0.15)',

  amber: '#D97706',
  amberBright: '#F59E0B',
  amberSoft: '#FEF2D6',
  amberCardTop: '#FFF7E8',
  amberCardBottom: '#FDE2BA',

  berry: '#E11D5A',
  berryBright: '#FF4E7A',
  berryDeep: '#B5144B',
  berrySoft: '#FFE8F0',

  green: '#0F9D6E',
  greenSoft: '#E3F7EF',
  gold: '#D97706',
  goldSoft: '#FEF2D6',

  // Supporting Expressive Semantic Accents
  orange: '#F97316',
  orangeSoft: '#FFF0E2',
  red: '#DC2626',
  redSoft: '#FEECEB',
  indigo: '#6D4AFF',
  indigoSoft: '#EFEAFF',
  teal: '#0E9AA7',
  tealSoft: '#E3F6F8',
} as const;

export const radii = {
  xs: 8,
  sm: 12,
  md: 18,
  lg: 26,
  xl: 30,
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

/** Warm sculptural porcelain card elevation with subtle sunlit bronze shadow */
export const ceramicCard = {
  backgroundColor: colors.surface,
  borderRadius: radii.lg,
  borderWidth: 1,
  borderColor: colors.ceramicBorder,
  shadowColor: '#523216',
  shadowOffset: { width: 0, height: 8 },
  shadowOpacity: 0.075,
  shadowRadius: 20,
  elevation: 3,
} as const;

export const cardShadow = {
  shadowColor: '#523216',
  shadowOffset: { width: 0, height: 6 },
  shadowOpacity: 0.07,
  shadowRadius: 16,
  elevation: 2,
} as const;

export const floatingShadow = {
  shadowColor: '#3B210C',
  shadowOffset: { width: 0, height: 14 },
  shadowOpacity: 0.14,
  shadowRadius: 28,
  elevation: 10,
} as const;
