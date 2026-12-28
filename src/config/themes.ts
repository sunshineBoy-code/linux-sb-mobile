import type { PureSbStyle } from '../storage/preferences';
import type { AppPalette } from '../theme/colors';

export interface PureSbSkinOption {
  id: PureSbStyle;
  name: string;
  desc: string;
  darkOnly?: boolean;
  swatchPrimary: string;
  swatchSecondary: string;
  lightBg: string;
  darkBg: string;
  lightAccent: string;
  darkAccent: string;
}

export const PURESB_SKINS: PureSbSkinOption[] = [
  {
    id: 'native',
    name: '原生主题',
    desc: 'linux.sb 原汁原味默认外观',
    swatchPrimary: '#F7F4EF',
    swatchSecondary: '#C85A32',
    lightBg: '#F7F4EF',
    darkBg: '#0F121A',
    lightAccent: '#C85A32',
    darkAccent: '#F59E0B',
  },
  {
    id: 'apple',
    name: 'Apple 极简',
    desc: '清透毛玻璃 · 苹果蓝精致圆角',
    swatchPrimary: '#0071E3',
    swatchSecondary: '#64D2FF',
    lightBg: '#F5F5F7',
    darkBg: '#000000',
    lightAccent: '#0071E3',
    darkAccent: '#0A84FF',
  },
  {
    id: 'paper',
    name: '纸墨护眼',
    desc: '米白宣纸画布 · 朱砂暖红点缀',
    swatchPrimary: '#F7F3E8',
    swatchSecondary: '#B83B2A',
    lightBg: '#F7F3E8',
    darkBg: '#1C1915',
    lightAccent: '#B83B2A',
    darkAccent: '#D95B48',
  },
  {
    id: 'brutal',
    name: '新粗野潮玩',
    desc: '烧饼暖黄撞色 · 粗黑硬朗描边',
    swatchPrimary: '#FFD43B',
    swatchSecondary: '#20C997',
    lightBg: '#FFFDF2',
    darkBg: '#121216',
    lightAccent: '#F59F00',
    darkAccent: '#FFD43B',
  },
  {
    id: 'morandi',
    name: '莫兰迪 M3',
    desc: '鼠尾草灰绿 · 圆润柔和松林绿',
    swatchPrimary: '#A3B9A8',
    swatchSecondary: '#3D6B52',
    lightBg: '#EEF2EE',
    darkBg: '#141916',
    lightAccent: '#3D6B52',
    darkAccent: '#78B091',
  },
  {
    id: 'linear',
    name: '极客暗黑',
    desc: '深邃碳黑 · 靛紫极光 1px 描边',
    darkOnly: true,
    swatchPrimary: '#0B0C10',
    swatchSecondary: '#6366F1',
    lightBg: '#0B0C10',
    darkBg: '#0B0C10',
    lightAccent: '#6366F1',
    darkAccent: '#818CF8',
  },
  {
    id: 'vscode',
    name: 'VS Code 终端',
    desc: 'Catppuccin Mocha · 冰蓝薄荷绿',
    darkOnly: true,
    swatchPrimary: '#1E1E2E',
    swatchSecondary: '#89B4FA',
    lightBg: '#1E1E2E',
    darkBg: '#1E1E2E',
    lightAccent: '#89B4FA',
    darkAccent: '#89B4FA',
  },
];

export function getPureSbSkin(id: PureSbStyle): PureSbSkinOption {
  return PURESB_SKINS.find((s) => s.id === id) || PURESB_SKINS[0];
}

export function buildSkinPalette(
  basePalette: AppPalette,
  skinId: PureSbStyle,
  isDark: boolean
): AppPalette {
  const skin = getPureSbSkin(skinId);
  const effectiveDark = Boolean(skin.darkOnly || isDark);
  const bg = effectiveDark ? skin.darkBg : skin.lightBg;
  const accent = effectiveDark ? skin.darkAccent : skin.lightAccent;

  return {
    ...basePalette,
    isDark: effectiveDark,
    background: bg,
    accent,
  };
}
