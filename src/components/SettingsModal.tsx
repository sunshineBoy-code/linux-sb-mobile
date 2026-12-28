import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEFAULT_BASE_URL, normalizeSiteUrl } from '../config/site';
import type {
  FontScale,
  PureSbStyle,
  ThemeMode,
  UserPreferences,
} from '../storage/preferences';
import type { AppPalette } from '../theme/colors';

interface SettingsModalProps {
  visible: boolean;
  palette: AppPalette;
  currentUrl: string;
  pageTitle: string;
  currentVersion: string;
  hasUpdate: boolean;
  prefs: UserPreferences;
  onClose: () => void;
  onUpdatePrefs: (next: Partial<UserPreferences>) => void;
  onShare: () => void;
  onOpenExternal: () => void;
  onScrollToTop: () => void;
  onClearCache: () => void;
  onOpenChangelog: () => void;
}

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: '跟随系统' },
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '深色' },
];

const PURESB_STYLES: { value: PureSbStyle; label: string }[] = [
  { value: 'apple', label: '苹果风' },
  { value: 'paper', label: '纸墨风' },
  { value: 'brutal', label: '极简风' },
  { value: 'morandi', label: '莫兰迪' },
];

const FONT_SCALES: { value: FontScale; label: string }[] = [
  { value: 'small', label: '紧凑' },
  { value: 'normal', label: '标准' },
  { value: 'large', label: '大字' },
];

export function SettingsModal({
  visible,
  palette,
  currentUrl,
  pageTitle,
  currentVersion,
  hasUpdate,
  prefs,
  onClose,
  onUpdatePrefs,
  onShare,
  onOpenExternal,
  onScrollToTop,
  onClearCache,
  onOpenChangelog,
}: SettingsModalProps) {
  const insets = useSafeAreaInsets();
  const [siteInput, setSiteInput] = useState(prefs.baseUrl);

  useEffect(() => {
    setSiteInput(prefs.baseUrl);
  }, [prefs.baseUrl, visible]);

  const handleApplySite = () => {
    const normalized = normalizeSiteUrl(siteInput);
    setSiteInput(normalized);
    onUpdatePrefs({ baseUrl: normalized });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: palette.surfaceElevated,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: palette.border }]} />

          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>
                {pageTitle || '烧饼社区'}
              </Text>
              <Text style={[styles.subtitle, { color: palette.textMuted }]} numberOfLines={1}>
                {currentUrl}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={palette.textMuted} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* 快捷操作 */}
            <View style={styles.quickGrid}>
              <TouchableOpacity
                style={[styles.quickItem, { backgroundColor: palette.surface }]}
                onPress={() => {
                  onClose();
                  onShare();
                }}
              >
                <Ionicons name="share-outline" size={22} color={palette.accent} />
                <Text style={[styles.quickLabel, { color: palette.text }]}>分享链接</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.quickItem, { backgroundColor: palette.surface }]}
                onPress={() => {
                  onClose();
                  onOpenExternal();
                }}
              >
                <Ionicons name="compass-outline" size={22} color={palette.accent} />
                <Text style={[styles.quickLabel, { color: palette.text }]}>浏览器打开</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.quickItem, { backgroundColor: palette.surface }]}
                onPress={() => {
                  onClose();
                  onScrollToTop();
                }}
              >
                <Ionicons name="arrow-up-circle-outline" size={22} color={palette.accent} />
                <Text style={[styles.quickLabel, { color: palette.text }]}>回到顶部</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.quickItem, { backgroundColor: palette.surface }]}
                onPress={() => {
                  onClose();
                  onClearCache();
                }}
              >
                <Ionicons name="trash-outline" size={22} color={palette.danger} />
                <Text style={[styles.quickLabel, { color: palette.text }]}>清缓存重载</Text>
              </TouchableOpacity>
            </View>

            {/* 烧饼主题美化（PureSB） */}
            <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>
              烧饼主题美化（PureSB）
            </Text>
            <View style={[styles.card, { backgroundColor: palette.surface }]}>
              <View
                style={[
                  styles.row,
                  !prefs.enablePureSbTheme && styles.rowLast,
                  { borderBottomColor: palette.border },
                ]}
              >
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: palette.text }]}>
                    启用烧饼美化主题
                  </Text>
                  <Text style={[styles.rowDesc, { color: palette.textMuted }]}>
                    内置 Apple UI 质感重绘，自动同步深浅色模式
                  </Text>
                </View>
                <Switch
                  value={prefs.enablePureSbTheme}
                  onValueChange={(v) => onUpdatePrefs({ enablePureSbTheme: v })}
                />
              </View>

              {prefs.enablePureSbTheme ? (
                <View style={styles.stylePickerWrap}>
                  {PURESB_STYLES.map((st) => {
                    const active = prefs.pureSbStyle === st.value;
                    return (
                      <TouchableOpacity
                        key={st.value}
                        onPress={() => onUpdatePrefs({ pureSbStyle: st.value })}
                        style={[
                          styles.styleChip,
                          {
                            backgroundColor: active
                              ? palette.accent
                              : palette.surfaceElevated,
                            borderColor: active ? palette.accent : palette.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.styleChipText,
                            { color: active ? '#FFFFFF' : palette.text },
                          ]}
                        >
                          {st.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : null}
            </View>

            {/* 外观与字号 */}
            <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>外观与字号</Text>
            <View style={[styles.segmentRow, { backgroundColor: palette.surface }]}>
              {THEME_OPTIONS.map((opt) => {
                const active = prefs.themeMode === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => onUpdatePrefs({ themeMode: opt.value })}
                    style={[
                      styles.segmentItem,
                      active && { backgroundColor: palette.accent },
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        { color: active ? '#FFFFFF' : palette.text },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={[styles.segmentRow, { backgroundColor: palette.surface }]}>
              {FONT_SCALES.map((opt) => {
                const active = prefs.fontScale === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => onUpdatePrefs({ fontScale: opt.value })}
                    style={[
                      styles.segmentItem,
                      active && { backgroundColor: palette.accent },
                    ]}
                  >
                    <Text
                      style={[
                        styles.segmentText,
                        { color: active ? '#FFFFFF' : palette.text },
                      ]}
                    >
                      字号：{opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 浏览增强 */}
            <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>浏览增强</Text>
            <View style={[styles.card, { backgroundColor: palette.surface }]}>
              <View style={[styles.row, { borderBottomColor: palette.border }]}>
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: palette.text }]}>隐藏推广卡片</Text>
                  <Text style={[styles.rowDesc, { color: palette.textMuted }]}>
                    精简页面，隐藏侧栏推广与广告块
                  </Text>
                </View>
                <Switch
                  value={prefs.hidePromo}
                  onValueChange={(v) => onUpdatePrefs({ hidePromo: v })}
                />
              </View>

              <View style={[styles.row, { borderBottomColor: palette.border }]}>
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: palette.text }]}>移动端排版优化</Text>
                  <Text style={[styles.rowDesc, { color: palette.textMuted }]}>
                    防横向溢出、隐藏冗余页脚、优化代码块滚动
                  </Text>
                </View>
                <Switch
                  value={prefs.enableEnhancements}
                  onValueChange={(v) => onUpdatePrefs({ enableEnhancements: v })}
                />
              </View>

              <View style={[styles.row, styles.rowLast]}>
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: palette.text }]}>外链用系统浏览器打开</Text>
                  <Text style={[styles.rowDesc, { color: palette.textMuted }]}>
                    非社区域名自动跳转至系统浏览器
                  </Text>
                </View>
                <Switch
                  value={prefs.openExternalInBrowser}
                  onValueChange={(v) => onUpdatePrefs({ openExternalInBrowser: v })}
                />
              </View>
            </View>

            {/* 应用更新与日志 */}
            <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>版本与更新</Text>
            <TouchableOpacity
              style={[styles.updateCard, { backgroundColor: palette.surface }]}
              onPress={() => {
                onClose();
                onOpenChangelog();
              }}
            >
              <View style={styles.rowText}>
                <View style={styles.updateTitleRow}>
                  <Text style={[styles.rowTitle, { color: palette.text }]}>
                    检查更新与更新日志
                  </Text>
                  {hasUpdate ? (
                    <View style={[styles.newPill, { backgroundColor: palette.danger }]}>
                      <Text style={styles.newPillText}>NEW</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.rowDesc, { color: palette.textMuted }]}>
                  当前版本 v{currentVersion} · 点击查看更新日志与检测新版本
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
            </TouchableOpacity>

            {/* 站点地址配置 */}
            <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>
              站点地址（支持镜像域名）
            </Text>
            <View style={[styles.siteBox, { backgroundColor: palette.surface }]}>
              <TextInput
                value={siteInput}
                onChangeText={setSiteInput}
                placeholder={DEFAULT_BASE_URL}
                placeholderTextColor={palette.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                style={[
                  styles.input,
                  { color: palette.text, borderColor: palette.border },
                ]}
              />
              <View style={styles.siteActions}>
                <TouchableOpacity
                  onPress={() => {
                    setSiteInput(DEFAULT_BASE_URL);
                    onUpdatePrefs({ baseUrl: DEFAULT_BASE_URL });
                    onClose();
                  }}
                  style={[styles.siteBtn, { borderColor: palette.border, borderWidth: 1 }]}
                >
                  <Text style={[styles.siteBtnText, { color: palette.text }]}>恢复默认</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleApplySite}
                  style={[styles.siteBtn, { backgroundColor: palette.accent }]}
                >
                  <Text style={[styles.siteBtnText, { color: '#FFFFFF' }]}>保存并打开</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 18,
    paddingTop: 10,
    maxHeight: '86%',
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerText: {
    flex: 1,
    marginRight: 10,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  quickGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 14,
  },
  quickItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 12,
    gap: 5,
  },
  quickLabel: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    marginTop: 4,
  },
  segmentRow: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 4,
    marginBottom: 10,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 8,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  card: {
    borderRadius: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  stylePickerWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingVertical: 12,
  },
  styleChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  styleChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowLast: {
    borderBottomWidth: 0,
  },
  rowText: {
    flex: 1,
    marginRight: 12,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  updateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 14,
  },
  updateTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  newPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  newPillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  siteBox: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
  },
  siteActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 10,
  },
  siteBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  siteBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
