export const colors = {
  background: '#F6F5FB',
  surface: '#FFFFFF',
  surfaceMuted: '#F1EFF8',
  ink: '#16131F',
  inkSoft: '#3F3A52',
  muted: '#77728A',
  line: '#E6E3F0',
  primary: '#5B3DF5',
  primaryPressed: '#4A2FD9',
  primarySoft: '#ECE8FF',
  onPrimary: '#FFFFFF',
  accent: '#FF6B4A',
  accentPressed: '#EB5534',
  accentSoft: '#FFEDE8',
  success: '#12805C',
  successSoft: '#E2F5EC',
  warn: '#A15C07',
  warnSoft: '#FFF2DE',
  danger: '#C4382C',
  dangerSoft: '#FDEAE8',
} as const;

export const radius = { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 } as const;

// Screens stay readable on a desktop browser
export const MAX_CONTENT_WIDTH = 760;

export const cardShadow = '0px 1px 2px rgba(22, 19, 31, 0.05), 0px 6px 20px rgba(22, 19, 31, 0.05)';