import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  GITHUB_RELEASES_PAGE_URL,
  startInAppApkUpdate,
  type ApkDownloadHandle,
  type ApkDownloadProgress,
  type ReleaseInfo,
} from '../services/updater';
import type { AppPalette } from '../theme/colors';
import { showToast, ToastHost } from './ToastHost';

interface UpdateModalProps {
  visible: boolean;
  mode: 'update' | 'changelog';
  palette: AppPalette;
  currentVersion: string;
  latestRelease: ReleaseInfo | null;
  history: ReleaseInfo[];
  checking: boolean;
  statusMessage?: string | null;
  onClose: () => void;
  onCheckNow: () => void;
  onIgnoreVersion?: (version: string) => void;
}

function formatMb(bytes: number): string {
  if (!bytes || bytes <= 0) return '0.0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UpdateModal({
  visible,
  mode,
  palette,
  currentVersion,
  latestRelease,
  history,
  checking,
  statusMessage,
  onClose,
  onCheckNow,
  onIgnoreVersion,
}: UpdateModalProps) {
  const insets = useSafeAreaInsets();
  const downloadHandleRef = useRef<ApkDownloadHandle | null>(null);

  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<ApkDownloadProgress>({
    progress: 0,
    bytesWritten: 0,
    totalBytes: 0,
    stage: 'downloading',
  });
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      downloadHandleRef.current?.cancel();
      downloadHandleRef.current = null;
      setDownloading(false);
      setDownloadError(null);
      setDownloadProgress({
        progress: 0,
        bytesWritten: 0,
        totalBytes: 0,
        stage: 'downloading',
      });
    }
  }, [visible]);

  const handleBrowserDownload = (url: string) => {
    Linking.openURL(url).catch(() => {});
  };

  const canInAppApkInstall = Boolean(
    Platform.OS === 'android' &&
      latestRelease?.downloadUrl &&
      latestRelease.downloadUrl.toLowerCase().endsWith('.apk')
  );

  const handleInAppUpdate = async (useMirror = false) => {
    if (!latestRelease || downloading) return;
    if (!canInAppApkInstall) {
      handleBrowserDownload(latestRelease.downloadUrl);
      return;
    }

    setDownloading(true);
    setDownloadError(null);
    setDownloadProgress({
      progress: 0,
      bytesWritten: 0,
      totalBytes: 0,
      stage: 'downloading',
    });

    const handle = startInAppApkUpdate(
      latestRelease.downloadUrl,
      latestRelease.version,
      (info) => setDownloadProgress(info),
      { useMirror }
    );
    downloadHandleRef.current = handle;

    try {
      await handle.promise;
      showToast('已调起系统安装器');
    } catch (err) {
      const msg = err instanceof Error ? err.message : '下载失败';
      if (msg !== '下载已取消') {
        setDownloadError(
          useMirror
            ? `${msg}，建议改用浏览器下载`
            : `${msg}，可尝试加速线路或浏览器下载`
        );
      }
    } finally {
      downloadHandleRef.current = null;
      setDownloading(false);
    }
  };

  const handleCancelDownload = () => {
    downloadHandleRef.current?.cancel();
    downloadHandleRef.current = null;
    setDownloading(false);
    setDownloadError(null);
  };

  const pct = Math.round(downloadProgress.progress * 100);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!downloading) onClose();
      }}
    >
      <View style={styles.overlay}>
        <Pressable
          style={styles.backdrop}
          onPress={() => {
            if (!downloading) onClose();
          }}
        />

        <View
          style={[
            styles.dialog,
            {
              backgroundColor: palette.surfaceElevated,
              marginBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          {/* 顶部标题 */}
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Ionicons
                name={mode === 'update' ? 'sparkles' : 'document-text-outline'}
                size={20}
                color={palette.accent}
              />
              <Text style={[styles.title, { color: palette.text }]}>
                {mode === 'update' ? '发现新版本' : '版本与更新日志'}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                if (downloading) handleCancelDownload();
                onClose();
              }}
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={22} color={palette.textMuted} />
            </TouchableOpacity>
          </View>

          {mode === 'update' && latestRelease ? (
            <>
              <View style={[styles.versionBanner, { backgroundColor: palette.surface }]}>
                <Text style={[styles.versionMeta, { color: palette.textMuted }]}>
                  当前 v{currentVersion} → 最新 v{latestRelease.version}
                </Text>
                {latestRelease.publishedAt ? (
                  <Text style={[styles.dateText, { color: palette.textMuted }]}>
                    发布日期：{latestRelease.publishedAt}
                  </Text>
                ) : null}
              </View>

              <ScrollView style={styles.bodyScroll} showsVerticalScrollIndicator={false}>
                <Text style={[styles.changelogHeading, { color: palette.text }]}>
                  更新内容
                </Text>
                <Text style={[styles.changelogText, { color: palette.text }]}>
                  {latestRelease.changelog}
                </Text>
              </ScrollView>

              {downloading ? (
                <View style={[styles.progressCard, { backgroundColor: palette.surface }]}>
                  <View style={styles.progressHeader}>
                    <Text style={[styles.progressLabel, { color: palette.text }]}>
                      {downloadProgress.stage === 'installing'
                        ? '下载完成，正在调起系统安装...'
                        : `正在下载安装包... ${pct}%`}
                    </Text>
                    <Text style={[styles.progressBytes, { color: palette.textMuted }]}>
                      {formatMb(downloadProgress.bytesWritten)}
                      {downloadProgress.totalBytes > 0
                        ? ` / ${formatMb(downloadProgress.totalBytes)}`
                        : ''}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.progressTrack,
                      { backgroundColor: palette.surfaceSecondary },
                    ]}
                  >
                    <View
                      style={[
                        styles.progressFill,
                        {
                          backgroundColor: palette.accent,
                          width: `${Math.max(pct, 3)}%`,
                        },
                      ]}
                    />
                  </View>
                  {downloadProgress.stage !== 'installing' ? (
                    <TouchableOpacity
                      onPress={handleCancelDownload}
                      style={[styles.secondaryBtn, { borderColor: palette.border, marginTop: 8 }]}
                    >
                      <Text style={[styles.secondaryBtnText, { color: palette.textMuted }]}>
                        取消下载
                      </Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              ) : (
                <View style={styles.footerActions}>
                  {downloadError ? (
                    <Text style={[styles.errorText, { color: palette.danger }]}>
                      {downloadError}
                    </Text>
                  ) : null}

                  <TouchableOpacity
                    style={[styles.primaryBtn, { backgroundColor: palette.accent }]}
                    onPress={() => handleInAppUpdate(false)}
                  >
                    <Ionicons name="download-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>
                      {canInAppApkInstall
                        ? '软件内下载并安装'
                        : Platform.OS === 'ios'
                          ? '下载新版本 IPA'
                          : '下载新版本 APK'}
                    </Text>
                  </TouchableOpacity>

                  {canInAppApkInstall && downloadError ? (
                    <TouchableOpacity
                      style={[
                        styles.mirrorBtn,
                        {
                          borderColor: palette.accent,
                          backgroundColor: palette.accentSoft,
                        },
                      ]}
                      onPress={() => handleInAppUpdate(true)}
                    >
                      <Ionicons name="flash-outline" size={16} color={palette.accent} />
                      <Text style={[styles.mirrorBtnText, { color: palette.accent }]}>
                        使用加速线路重试下载
                      </Text>
                    </TouchableOpacity>
                  ) : null}

                  <View style={styles.secondaryRow}>
                    {canInAppApkInstall ? (
                      <TouchableOpacity
                        style={[styles.secondaryBtn, { borderColor: palette.border }]}
                        onPress={() => handleBrowserDownload(latestRelease.downloadUrl)}
                      >
                        <Text style={[styles.secondaryBtnText, { color: palette.textMuted }]}>
                          浏览器下载
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    {onIgnoreVersion ? (
                      <TouchableOpacity
                        style={[styles.secondaryBtn, { borderColor: palette.border }]}
                        onPress={() => {
                          onIgnoreVersion(latestRelease.version);
                          onClose();
                        }}
                      >
                        <Text style={[styles.secondaryBtnText, { color: palette.textMuted }]}>
                          忽略此版本
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    <TouchableOpacity
                      style={[styles.secondaryBtn, { borderColor: palette.border }]}
                      onPress={onClose}
                    >
                      <Text style={[styles.secondaryBtnText, { color: palette.text }]}>
                        稍后再说
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}
            </>
          ) : (
            <>
              <View style={[styles.versionBanner, { backgroundColor: palette.surface }]}>
                <View style={styles.currentRow}>
                  <Text style={[styles.versionMeta, { color: palette.text }]}>
                    当前版本：v{currentVersion}
                  </Text>
                  <TouchableOpacity
                    disabled={checking}
                    onPress={onCheckNow}
                    style={[styles.checkChip, { backgroundColor: palette.accent }]}
                  >
                    {checking ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.checkChipText}>检查更新</Text>
                    )}
                  </TouchableOpacity>
                </View>
                {statusMessage ? (
                  <>
                    <Text style={[styles.statusText, { color: palette.textMuted }]}>
                      {statusMessage}
                    </Text>
                    {/(失败|限制|无法连接)/.test(statusMessage) ? (
                      <TouchableOpacity
                        onPress={() => handleBrowserDownload(GITHUB_RELEASES_PAGE_URL)}
                        style={styles.releaseLinkBtn}
                      >
                        <Text style={[styles.releaseLinkText, { color: palette.accent }]}>
                          前往 GitHub Releases 页面查看 →
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </>
                ) : (
                  <Text style={[styles.statusText, { color: palette.textMuted }]}>
                    有新版本发布时，此处将自动显示「软件内下载并安装」按钮。
                  </Text>
                )}
              </View>

              <ScrollView style={styles.bodyScroll} showsVerticalScrollIndicator={false}>
                {history.map((item) => (
                  <View
                    key={item.tagName}
                    style={[styles.historyCard, { borderBottomColor: palette.border }]}
                  >
                    <View style={styles.historyHeader}>
                      <Text style={[styles.historyTitle, { color: palette.text }]}>
                        {item.title}
                      </Text>
                      {item.publishedAt ? (
                        <Text style={[styles.dateText, { color: palette.textMuted }]}>
                          {item.publishedAt}
                        </Text>
                      ) : null}
                    </View>
                    <Text style={[styles.changelogText, { color: palette.textMuted }]}>
                      {item.changelog}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </>
          )}
        </View>
        {visible ? <ToastHost palette={palette} /> : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.52)',
  },
  dialog: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '78%',
    borderRadius: 18,
    padding: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  versionBanner: {
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  currentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  versionMeta: {
    fontSize: 14,
    fontWeight: '600',
  },
  dateText: {
    fontSize: 12,
    marginTop: 4,
  },
  statusText: {
    fontSize: 12,
    marginTop: 8,
  },
  checkChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    minWidth: 76,
    alignItems: 'center',
  },
  checkChipText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  bodyScroll: {
    maxHeight: 280,
    marginBottom: 14,
  },
  changelogHeading: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  changelogText: {
    fontSize: 13.5,
    lineHeight: 21,
  },
  historyCard: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  historyHeader: {
    marginBottom: 6,
  },
  historyTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  progressCard: {
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  progressBytes: {
    fontSize: 11.5,
  },
  progressTrack: {
    height: 7,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  errorText: {
    fontSize: 12,
    textAlign: 'center',
  },
  footerActions: {
    gap: 10,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  mirrorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  mirrorBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  releaseLinkBtn: {
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  releaseLinkText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  secondaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  secondaryBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
});
