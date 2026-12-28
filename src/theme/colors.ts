export interface AppPalette {
  isDark: boolean;
  background: string;
  surface: string;
  surfaceElevated: string;
  surfaceSecondary: string;
  border: string;
  text: string;
  textMuted: string;
  accent: string;
  accentSoft: string;
  amber: string;
  amberSoft: string;
  green: string;
  greenSoft: string;
  danger: string;
  dangerSoft: string;
  disabled: string;
  codeBg: string;
  codeText: string;
}

export const LIGHT_PALETTE: AppPalette = {
  isDark: false,
  background: '#F7F4EF',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceSecondary: '#EFEFF4',
  border: 'rgba(0, 0, 0, 0.08)',
  text: '#1D1D1F',
  textMuted: '#6E6E73',
  accent: '#C85A32',
  accentSoft: 'rgba(200, 90, 50, 0.12)',
  amber: '#FF9500',
  amberSoft: 'rgba(255, 149, 0, 0.14)',
  green: '#34C759',
  greenSoft: 'rgba(52, 199, 89, 0.14)',
  danger: '#FF3B30',
  dangerSoft: 'rgba(255, 59, 48, 0.12)',
  disabled: '#C7C7CC',
  codeBg: '#1C1C1E',
  codeText: '#F5F5F7',
};

export const DARK_PALETTE: AppPalette = {
  isDark: true,
  background: '#0F121A',
  surface: '#1C1C1E',
  surfaceElevated: '#1C1C1E',
  surfaceSecondary: '#2C2C2E',
  border: 'rgba(255, 255, 255, 0.10)',
  text: '#F5F5F7',
  textMuted: '#98989D',
  accent: '#F59E0B',
  accentSoft: 'rgba(245, 158, 11, 0.20)',
  amber: '#FF9F0A',
  amberSoft: 'rgba(255, 159, 10, 0.20)',
  green: '#30D158',
  greenSoft: 'rgba(48, 209, 88, 0.20)',
  danger: '#FF453A',
  dangerSoft: 'rgba(255, 69, 58, 0.20)',
  disabled: '#48484A',
  codeBg: '#111318',
  codeText: '#E5E7EB',
};
