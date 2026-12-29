import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DEFAULT_BASE_URL, parseSiteUrl } from '../config/site';
import type { FontScale, ThemeMode, UserPreferences } from '../storage/preferences';
import type { AppPalette } from '../theme/colors';
import { showToast, ToastHost } from './ToastHost';

interface SettingsModalProps {
  visible: boolean;
  palette: AppPalette;
  currentUrl: string;
  pageTitle: string;
  currentVersion: string;
  hasUpdate: boolean;
  canGoForward: boolean;
  prefs: UserPreferences;
  onClose: () => void;
  onUpdatePrefs: (next: Partial<UserPreferences>) => void;
  onReload: () => void;
  onGoHome: () => void;
  onGoForward: () => void;
  onScrollToTop: () => void;
  onCopyLink: () => void;
  onShare: () => void;
  onOpenExternal: () => void;
  onClearCache: () => void;
  onOpenChangelog: () => void;
}

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: '跟随系统' },
  { value: 'light', label: '浅色' },
  { value: 'dark', label: '深色' },
];

const FONT_SCALE_OPTIONS: { value: FontScale; label: string }[] = [
  { value: 90, label: '偏小' },
  { value: 100, label: '标准' },
  { value: 110, label: '偏大' },
  { value: 120, label: '超大' },
];

export function SettingsModal({
  visible,
  palette,
  currentUrl,
  pageTitle,
  currentVersion,
  hasUpdate,
  canGoForward,
  prefs,
  onClose,
  onUpdatePrefs,
  onReload,
  onGoHome,
  onGoForward,
  onScrollToTop,
  onCopyLink,
  onShare,
  onOpenExternal,
  onClearCache,
  onOpenChangelog,
}: SettingsModalProps) {
  const insets = useSafeAreaInsets();
  const [siteInput, setSiteInput] = useState(prefs.baseUrl);

  useEffect(() => {
    setSiteInput(prefs.baseUrl);
  }, [prefs.baseUrl, visible]);

  const handleApplySite = () => {
    const parsed = parseSiteUrl(siteInput);
    if (!parsed) {
      showToast('站点地址格式无效，请检查后重试');
      return;
    }
    setSiteInput(parsed);
    onUpdatePrefs({ baseUrl: parsed });
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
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

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* 常用快捷操作（两排布局，触控面积更宽裕） */}
            <View style={styles.quickSection}>
              <View style={styles.quickRow}>
                <TouchableOpacity
                  style={[styles.quickItem, { backgroundColor: palette.surfaceSecondary }]}
                  onPress={() => {
                    onClose();
                    onReload();
                  }}
                >
                  <Ionicons name="refresh-outline" size={20} color={palette.accent} />
                  <Text style={[styles.quickLabel, { color: palette.text }]}>刷新</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickItem, { backgroundColor: palette.surfaceSecondary }]}
                  onPress={() => {
                    onClose();
                    onGoHome();
                  }}
                >
                  <Ionicons name="home-outline" size={20} color={palette.accent} />
                  <Text style={[styles.quickLabel, { color: palette.text }]}>回首页</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickItem, { backgroundColor: palette.surfaceSecondary }]}
                  onPress={() => {
                    onClose();
                    onScrollToTop();
                  }}
                >
                  <Ionicons name="arrow-up-circle-outline" size={20} color={palette.accent} />
                  <Text style={[styles.quickLabel, { color: palette.text }]}>回顶部</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickItem, { backgroundColor: palette.surfaceSecondary }]}
                  onPress={() => {
                    onClose();
                    onShare();
                  }}
                >
                  <Ionicons name="share-social-outline" size={20} color={palette.accent} />
                  <Text style={[styles.quickLabel, { color: palette.text }]}>分享</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.quickRow}>
                <TouchableOpacity
                  disabled={!canGoForward}
                  style={[
                    styles.quickItem,
                    {
                      backgroundColor: palette.surfaceSecondary,
                      opacity: canGoForward ? 1 : 0.45,
                    },
                  ]}
                  onPress={() => {
                    onClose();
                    onGoForward();
                  }}
                >
                  <Ionicons
                    name="arrow-forward-outline"
                    size={20}
                    color={canGoForward ? palette.accent : palette.textMuted}
                  />
                  <Text style={[styles.quickLabel, { color: palette.text }]}>前进</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickItem, { backgroundColor: palette.surfaceSecondary }]}
                  onPress={() => {
                    onClose();
                    onCopyLink();
                  }}
                >
                  <Ionicons name="link-outline" size={20} color={palette.accent} />
                  <Text style={[styles.quickLabel, { color: palette.text }]}>复制链接</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickItem, { backgroundColor: palette.surfaceSecondary }]}
                  onPress={() => {
                    onClose();
                    onOpenExternal();
                  }}
                >
                  <Ionicons name="compass-outline" size={20} color={palette.accent} />
                  <Text style={[styles.quickLabel, { color: palette.text }]}>浏览器</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickItem, { backgroundColor: palette.surfaceSecondary }]}
                  onPress={() => {
                    onClose();
                    onClearCache();
                  }}
                >
                  <Ionicons name="trash-outline" size={20} color={palette.danger} />
                  <Text style={[styles.quickLabel, { color: palette.text }]}>清缓存</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* 软件内更新入口（置顶展示，打开悬浮球即可一键检查更新） */}
            <TouchableOpacity
              style={[
                styles.updateCard,
                {
                  backgroundColor: palette.surfaceSecondary,
                  borderColor: hasUpdate ? palette.accent : palette.border,
                  borderWidth: hasUpdate ? 1.5 : StyleSheet.hairlineWidth,
                },
              ]}
              onPress={() => {
                onClose();
                onOpenChangelog();
              }}
            >
              <View style={styles.rowText}>
                <View style={styles.updateTitleRow}>
                  <Ionicons
                    name="cloud-download-outline"
                    size={17}
                    color={palette.accent}
                  />
                  <Text style={[styles.rowTitle, { color: palette.text }]}>
                    软件内更新
                  </Text>
                  {hasUpdate ? (
                    <View style={[styles.newPill, { backgroundColor: palette.danger }]}>
                      <Text style={styles.newPillText}>有新版本</Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.rowDesc, { color: palette.textMuted }]}>
                  {hasUpdate
                    ? `当前 v${currentVersion} · 点击立即下载新版本并安装`
                    : `当前 v${currentVersion} · 点击检查更新与查看日志`}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={palette.textMuted} />
            </TouchableOpacity>

            {/* 深浅色模式 */}
            <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>
              深浅色模式
            </Text>
            <View
              style={[
                styles.segmentRow,
                { backgroundColor: palette.surfaceSecondary },
              ]}
            >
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

            {/* 网页字体大小 */}
            <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>
              网页字体大小（{prefs.fontScale}%）
            </Text>
            <View
              style={[
                styles.segmentRow,
                { backgroundColor: palette.surfaceSecondary },
              ]}
            >
              {FONT_SCALE_OPTIONS.map((opt) => {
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
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* 站点地址 */}
            <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>
              站点地址（支持镜像域名）
            </Text>
            <View style={[styles.siteBox, { backgroundColor: palette.surfaceSecondary }]}>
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
                  {
                    color: palette.text,
                    borderColor: palette.border,
                    backgroundColor: palette.surface,
                  },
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
                  <Text style={[styles.siteBtnText, { color: '#FFFFFF' }]}>保存</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>

        {visible ? <ToastHost palette={palette} /> : null}
      </KeyboardAvoidingView>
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
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 10,
    maxHeight: '86%',
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerText: {
    flex: 1,
    marginRight: 10,
  },
  title: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 11.5,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  quickSection: {
    gap: 8,
    marginBottom: 14,
  },
  quickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  quickItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    gap: 4,
  },
  quickLabel: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  segmentRow: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 4,
    marginBottom: 14,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 7.5,
    borderRadius: 8,
  },
  segmentText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  updateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 14,
  },
  rowText: {
    flex: 1,
    marginRight: 10,
  },
  updateTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  rowDesc: {
    fontSize: 11.5,
    marginTop: 2,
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
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13.5,
  },
  siteActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 10,
  },
  siteBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7.5,
    borderRadius: 8,
  },
  siteBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
