import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEFAULT_BASE_URL } from '../config/site';

export type ThemeMode = 'system' | 'light' | 'dark';
export type FloatingBallSide = 'left' | 'right';
export type FontScale = 90 | 100 | 110 | 120;
export type ExternalLinkMode = 'browser' | 'confirm';
export type FloatingBallDoubleTapAction = 'scrollTop' | 'reload' | 'goBack' | 'none';

export interface UserPreferences {
  baseUrl: string;
  themeMode: ThemeMode;
  fontScale: FontScale;
  ignoredUpdateVersion: string | null;
  floatingBallSide: FloatingBallSide;
  floatingBallYRatio: number;
  floatingBallDoubleTapAction: FloatingBallDoubleTapAction;
  keepAwake: boolean;
  externalLinkMode: ExternalLinkMode;
}

const STORAGE_KEY = 'linux_sb_mobile_prefs_v3';

export const DEFAULT_PREFERENCES: UserPreferences = {
  baseUrl: DEFAULT_BASE_URL,
  themeMode: 'system',
  fontScale: 100,
  ignoredUpdateVersion: null,
  floatingBallSide: 'right',
  floatingBallYRatio: 0.78,
  floatingBallDoubleTapAction: 'scrollTop',
  keepAwake: false,
  externalLinkMode: 'browser',
};

const VALID_FONT_SCALES: FontScale[] = [90, 100, 110, 120];
const VALID_EXTERNAL_MODES: ExternalLinkMode[] = ['browser', 'confirm'];
const VALID_DOUBLE_TAP_ACTIONS: FloatingBallDoubleTapAction[] = [
  'scrollTop',
  'reload',
  'goBack',
  'none',
];

export async function loadPreferences(): Promise<UserPreferences> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return DEFAULT_PREFERENCES;
    }
    const parsed = JSON.parse(raw) as Partial<UserPreferences>;
    const merged: UserPreferences = {
      ...DEFAULT_PREFERENCES,
      ...parsed,
    };
    if (!VALID_FONT_SCALES.includes(merged.fontScale)) {
      merged.fontScale = DEFAULT_PREFERENCES.fontScale;
    }
    if (merged.floatingBallSide !== 'left' && merged.floatingBallSide !== 'right') {
      merged.floatingBallSide = DEFAULT_PREFERENCES.floatingBallSide;
    }
    if (!Number.isFinite(merged.floatingBallYRatio)) {
      merged.floatingBallYRatio = DEFAULT_PREFERENCES.floatingBallYRatio;
    }
    if (!VALID_EXTERNAL_MODES.includes(merged.externalLinkMode)) {
      merged.externalLinkMode = DEFAULT_PREFERENCES.externalLinkMode;
    }
    if (!VALID_DOUBLE_TAP_ACTIONS.includes(merged.floatingBallDoubleTapAction)) {
      merged.floatingBallDoubleTapAction = DEFAULT_PREFERENCES.floatingBallDoubleTapAction;
    }
    merged.keepAwake = Boolean(merged.keepAwake);
    return merged;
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
