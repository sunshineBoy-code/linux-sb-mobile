import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_BASE_URL } from '../config/site';

export type ThemeMode = 'system' | 'light' | 'dark';
export type PureSbStyle = 'apple' | 'paper' | 'brutal' | 'morandi';
export type FontScale = 'small' | 'normal' | 'large';

export interface UserPreferences {
  baseUrl: string;
  themeMode: ThemeMode;
  enablePureSbTheme: boolean;
  pureSbStyle: PureSbStyle;
  hidePromo: boolean;
  fontScale: FontScale;
  enableEnhancements: boolean;
  openExternalInBrowser: boolean;
  forceWebDark: boolean;
  ignoredUpdateVersion: string | null;
}

const STORAGE_KEY = 'linux_sb_mobile_prefs_v2';

export const DEFAULT_PREFERENCES: UserPreferences = {
  baseUrl: DEFAULT_BASE_URL,
  themeMode: 'system',
  enablePureSbTheme: true,
  pureSbStyle: 'apple',
  hidePromo: true,
  fontScale: 'normal',
  enableEnhancements: true,
  openExternalInBrowser: true,
  forceWebDark: false,
  ignoredUpdateVersion: null,
};

export async function loadPreferences(): Promise<UserPreferences> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_PREFERENCES;
    }
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function savePreferences(prefs: UserPreferences): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // 忽略存储写入异常
  }
}
