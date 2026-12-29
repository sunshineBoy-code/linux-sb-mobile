import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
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
import { DEFAULT_BASE_URL, parseSiteUrl } from '../config/site';
import type {
  ExternalLinkMode,
  FloatingBallDoubleTapAction,
  FontScale,
  ThemeMode,
  UserPreferences,
} from '../storage/preferences';
import type { AppPalette } from '../theme/colors';
import type { ReadingTab } from './ReadingListModal';
import { showToast, ToastHost } from './ToastHost';

interface SettingsModalProps {
  visible: boolean;
  palette: AppPalette;
  currentUrl: string;
  pageTitle: string;
  currentVersion: string;
  hasUpdate: boolean;
  canGoForward: boolean;
  isBookmarked: boolean;
  bookmarkCount: number;
  historyCount: number;
  prefs: UserPreferences;
  onClose: () => void;
  onUpdatePrefs: (next: Partial<UserPreferences>) => void;
  onReload: () => void;
  onGoHome: () => void;
  onGoForward: () => void;
  onScrollToTop: () => void;
  onToggleBookmark: () => void;
  onOpenReadingList: (tab: ReadingTab) => void;
  onOpenFindInPage: () => void;
  onHideFloatingBall: () => void;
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

const EXTERNAL_LINK_OPTIONS: { value: ExternalLinkMode; label: string }[] = [
  { value: 'browser', label: '直接打开浏览器' },
  { value: 'confirm', label: '弹窗确认网址' },
];

const DOUBLE_TAP_OPTIONS: { value: FloatingBallDoubleTapAction; label: string }[] = [
  { value: 'scrollTop', label: '回顶部' },
  { value: 'reload', label: '刷新' },
  { value: 'goBack', label: '后退' },
  { value: 'none', label: '关闭' },
];

export function SettingsModal({
  visible,
  palette,
  currentUrl,
  pageTitle,
  currentVersion,
  hasUpdate,
  canGoForward,
  isBookmarked,
  bookmarkCount,
  historyCount,
  prefs,
  onClose,
  onUpdatePrefs,
  onReload,
  onGoHome,
  onGoForward,
  onScrollToTop,
  onToggleBookmark,
  onOpenReadingList,
  onOpenFindInPage,
  onHideFloatingBall,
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
            {/* 常用快捷操作（3×4 对称网格） */}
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
              </View>

              <View style={styles.quickRow}>
                <TouchableOpacity
                  style={[styles.quickItem, { backgroundColor: palette.surfaceSecondary }]}
                  onPress={() => {
                    onToggleBookmark();
                  }}
                >
                  <Ionicons
                    name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                    size={20}
                    color={isBookmarked ? '#F59E0B' : palette.accent}
                  />
                  <Text style={[styles.quickLabel, { color: palette.text }]}>
                    {isBookmarked ? '已收藏' : '收藏'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickItem, { backgroundColor: palette.surfaceSecondary }]}
                  onPress={() => {
                    onClose();
                    onOpenReadingList('bookmarks');
                  }}
                >
                  <Ionicons name="bookmarks-outline" size={20} color={palette.accent} />
                  <Text style={[styles.quickLabel, { color: palette.text }]}>
                    稍后{bookmarkCount > 0 ? `(${bookmarkCount})` : ''}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickItem, { backgroundColor: palette.surfaceSecondary }]}
                  onPress={() => {
                    onClose();
                    onOpenReadingList('history');
                  }}
                >
                  <Ionicons name="time-outline" size={20} color={palette.accent} />
                  <Text style={[styles.quickLabel, { color: palette.text }]}>
                    历史{historyCount > 0 ? `(${historyCount})` : ''}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.quickItem, { backgroundColor: palette.surfaceSecondary }]}
                  onPress={() => {
                    onClose();
                    onOpenFindInPage();
                  }}
                >
                  <Ionicons name="search-outline" size={20} color={palette.accent} />
                  <Text style={[styles.quickLabel, { color: palette.text }]}>页内查找</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.quickRow}>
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
                    onShare();
                  }}
                >
                  <Ionicons name="share-social-outline" size={20} color={palette.accent} />
                  <Text style={[styles.quickLabel, { color: palette.text }]}>分享</Text>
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

            {/* 软件内更新入口 */}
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

            {/* 双击悬浮球动作 */}
            <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>
              双击悬浮球动作
            </Text>
            <View
              style={[
                styles.segmentRow,
                { backgroundColor: palette.surfaceSecondary },
              ]}
            >
              {DOUBLE_TAP_OPTIONS.map((opt) => {
                const active = prefs.floatingBallDoubleTapAction === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() =>
                      onUpdatePrefs({ floatingBallDoubleTapAction: opt.value })
                    }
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

            {/* 外链点击行为 */}
            <Text style={[styles.sectionTitle, { color: palette.textMuted }]}>
              站外链接打开方式
            </Text>
            <View
              style={[
                styles.segmentRow,
                { backgroundColor: palette.surfaceSecondary },
              ]}
            >
              {EXTERNAL_LINK_OPTIONS.map((opt) => {
                const active = prefs.externalLinkMode === opt.value;
                return (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => onUpdatePrefs({ externalLinkMode: opt.value })}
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

            {/* 阅读辅助与悬浮球隐藏 */}
            <View
              style={[
                styles.switchCard,
                {
                  backgroundColor: palette.surfaceSecondary,
                  borderColor: palette.border,
                },
              ]}
            >
              <View style={styles.switchRow}>
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: palette.text }]}>
                    保持屏幕常亮
                  </Text>
                  <Text style={[styles.rowDesc, { color: palette.textMuted }]}>
                    阅读长教程或对照敲代码时不自动息屏
                  </Text>
                </View>
                <Switch
                  value={prefs.keepAwake}
                  onValueChange={(val) => onUpdatePrefs({ keepAwake: val })}
                  trackColor={{ false: palette.border, true: palette.accent }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.divider, { backgroundColor: palette.border }]} />

              <TouchableOpacity
                style={styles.switchRow}
                onPress={() => {
                  onClose();
                  onHideFloatingBall();
                }}
              >
                <View style={styles.rowText}>
                  <Text style={[styles.rowTitle, { color: palette.text }]}>
                    临时隐藏悬浮球
                  </Text>
                  <Text style={[styles.rowDesc, { color: palette.textMuted }]}>
                    收起为屏幕边缘细条，轻点细条或重启即可恢复
                  </Text>
                </View>
                <Ionicons name="eye-off-outline" size={19} color={palette.textMuted} />
              </TouchableOpacity>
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
    maxHeight: '88%',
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
    paddingVertical: 9.5,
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
  switchCard: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 6,
    marginBottom: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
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
