/**
 * Matka King Design Tokens — Google Pay Material You Dark Theme Only
 * Synced with DESIGN.md
 */
export const BRAND_TOKENS = {
  brandName: 'MATKA KING',
  brandTagline: 'play. verify. win.',
  packageName: 'com.matkaking.app',
  themeMode: 'dark' as const,
  colors: {
    // Google Material You Dark Surfaces
    canvas: '#131314',
    canvasWarm: '#191A1D',
    card: '#1E1F22',
    cardElevated: '#282A2F',
    border: '#32353B',
    borderSubtle: '#26282D',

    // Typography Ink on Dark
    inkPrimary: '#E3E3E3',
    inkBody: '#C4C7C5',
    inkMuted: '#8E918F',

    // Google Pay Accents
    primary: '#A8C7FA',
    primaryHover: '#8AB4F8',
    onPrimary: '#062E6F',
    accentBlue: '#8AB4F8',
    vividBlue: '#1A73E8',
    primarySoft: '#004A77',
    onPrimarySoft: '#C2E7FF',
    primaryBorder: '#1D4B7A',

    // Status Semantics (Material You Dark)
    success: '#6DD58C',
    successStrong: '#6DD58C',
    onSuccess: '#04210E',
    successSoft: '#0F3820',
    warning: '#FDD663',
    warningSoft: '#3A2C0F',
    danger: '#F2B8B5',
    onDanger: '#601410',
    dangerSoft: '#410E0B',

    // Admin Console Surfaces
    adminSidebar: '#131314',
    adminSidebarElevated: '#1E1F22',
    adminActivePill: '#004A77',
    adminActiveText: '#C2E7FF',
  },
  radius: {
    none: 0,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 9999,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
  },
  touchTargetMinDp: 48,
} as const;
