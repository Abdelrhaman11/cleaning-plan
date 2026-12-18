/** Design tokens - same teal brand + slate neutrals as the admin dashboard. */
export interface Palette {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryPressed: string;
  onPrimary: string;
  primarySoft: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  inputBackground: string;
  skeleton: string;
  overlay: string;
}

export const lightPalette: Palette = {
  background: '#f8fafc',
  surface: '#ffffff',
  surfaceMuted: '#f1f5f9',
  border: '#e2e8f0',
  text: '#0f172a',
  textMuted: '#64748b',
  primary: '#0d9488',
  primaryPressed: '#0f766e',
  onPrimary: '#ffffff',
  primarySoft: '#ccfbf1',
  danger: '#dc2626',
  dangerSoft: '#fee2e2',
  success: '#059669',
  successSoft: '#d1fae5',
  warning: '#d97706',
  warningSoft: '#fef3c7',
  inputBackground: '#ffffff',
  skeleton: '#e2e8f0',
  overlay: 'rgba(15,23,42,0.5)',
};

export const darkPalette: Palette = {
  background: '#020617',
  surface: '#0f172a',
  surfaceMuted: '#1e293b',
  border: '#1e293b',
  text: '#f1f5f9',
  textMuted: '#94a3b8',
  primary: '#14b8a6',
  primaryPressed: '#2dd4bf',
  onPrimary: '#042f2e',
  primarySoft: '#134e4a',
  danger: '#f87171',
  dangerSoft: '#450a0a',
  success: '#34d399',
  successSoft: '#064e3b',
  warning: '#fbbf24',
  warningSoft: '#451a03',
  inputBackground: '#0f172a',
  skeleton: '#1e293b',
  overlay: 'rgba(0,0,0,0.65)',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
export const font = { xs: 12, sm: 14, md: 16, lg: 18, xl: 22, xxl: 28 } as const;
