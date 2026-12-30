/**
 * Matka King Design Tokens — Google Pay Material You Dark Theme Only
 * Synced directly with DESIGN.md
 */
export const BRAND_TOKENS = {
  brandName: 'MATKA KING',
  brandTagline: 'play. verify. win.',
  packageName: 'com.matkaking.app',
  themeMode: 'dark' as const,
  colors: {
    // Official Google Pay Dark Surface Tokens
    canvas: '#131314',
    canvasWarm: '#131314',
    card: '#1E1F20',
    cardElevated: '#282A2C',
    border: '#444746',
    borderSubtle: '#2E3033',

    // Dark Text Hierarchy
    inkPrimary: '#E3E3E3',
    inkBody: '#C4C7C5',
    inkMuted: '#9AA0A6',

    // Google Pay Material You Dark Primary Tokens
    primary: '#A8C7FA',
    primaryHover: '#8AB4F8',
    onPrimary: '#041E49',
    accentBlue: '#A8C7FA',
    vividBlue: '#1A73E8',
    primarySoft: '#0842A0',
    onPrimarySoft: '#D3E3FD',
    primaryBorder: '#1B56B3',

    // Google 4-Color Brand Accents
    gpayBlue: '#4285F4',
    gpayGreen: '#34A853',
    gpayYellow: '#FBBC05',
    gpayRed: '#EA4335',

    // Conversational Chat Bubbles (Dark M3)
    bubbleSent: '#0842A0',
    bubbleSentText: '#D3E3FD',
    bubbleReceived: '#1E1F20',

    // Status Semantics (Dark M3 Contrast >= 4.5:1)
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
    adminSidebarElevated: '#1E1F20',
    adminActivePill: '#0842A0',
    adminActiveText: '#D3E3FD',
  },
  radius: {
    none: 0,
    sm: 8,
    md: 16,
    lg: 20,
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
