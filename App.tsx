import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Platform,
  Share,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { NavigationBar } from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import type {
  ShouldStartLoadRequest,
  WebViewMessageEvent,
  WebViewNavigation,
} from 'react-native-webview/lib/WebViewTypes';
import { ErrorView } from './src/components/ErrorView';
import { FloatingMenuButton } from './src/components/FloatingMenuButton';
import { ImageViewerModal } from './src/components/ImageViewerModal';
import { SettingsModal } from './src/components/SettingsModal';
import { showToast, ToastHost } from './src/components/ToastHost';
import { UpdateModal } from './src/components/UpdateModal';
import {
  buildBeforeLoadScript,
  buildInjectedScript,
  SCROLL_TO_TOP_SCRIPT,
} from './src/config/injectedScripts';
import { isDownloadableAttachmentUrl, isInternalUrl } from './src/config/site';
import {
  checkForUpdates,
  cleanupOldCachedApks,
  fetchReleaseHistory,
  getCurrentVersion,
  LOCAL_CHANGELOG,
  type ReleaseInfo,
} from './src/services/updater';
import {
  DEFAULT_PREFERENCES,
  loadPreferences,
  savePreferences,
  type UserPreferences,
} from './src/storage/preferences';
import { DARK_PALETTE, LIGHT_PALETTE } from './src/theme/colors';

function resolveDeepLinkUrl(rawUrl: string, baseUrl: string): string | null {
  if (!rawUrl) return null;
  const origin = baseUrl.replace(/\/$/, '');
  if (/^https?:\/\//i.test(rawUrl) && isInternalUrl(rawUrl, baseUrl)) {
    return rawUrl;
  }
  const topicMatch = rawUrl.match(/\/topic\/(\d+)([?#].*)?$/i);
  if (topicMatch) {
    return `${origin}/topic/${topicMatch[1]}${topicMatch[2] || ''}`;
  }
  const userMatch = rawUrl.match(/\/user\/(\d+)([?#].*)?$/i);
  if (userMatch) {
    return `${origin}/user/${userMatch[1]}${userMatch[2] || ''}`;
  }
  const nodeOrTagMatch = rawUrl.match(/\/(node|tag)\/([^/?#]+)([?#].*)?$/i);
  if (nodeOrTagMatch) {
    return `${origin}/${nodeOrTagMatch[1].toLowerCase()}/${nodeOrTagMatch[2]}${nodeOrTagMatch[3] || ''}`;
  }
  return null;
}

function MainScreen() {
  const systemScheme = useColorScheme();
  const webViewRef = useRef<WebView<{}>>(null);
  const lastBackPressRef = useRef<number>(0);

  const currentVersion = useMemo(() => getCurrentVersion(), []);

  const [prefs, setPrefs] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [prefsReady, setPrefsReady] = useState(false);

  const [webViewKey, setWebViewKey] = useState(0);
  const [sourceUrl, setSourceUrl] = useState(DEFAULT_PREFERENCES.baseUrl);
  const [currentUrl, setCurrentUrl] = useState(DEFAULT_PREFERENCES.baseUrl);
  const [pageTitle, setPageTitle] = useState('烧饼社区');

  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [settingsVisible, setSettingsVisible] = useState(false);

  const [imagePreview, setImagePreview] = useState<{
    visible: boolean;
    urls: string[];
    index: number;
  }>({ visible: false, urls: [], index: 0 });

  const [updateModalVisible, setUpdateModalVisible] = useState(false);
  const [updateModalMode, setUpdateModalMode] = useState<'update' | 'changelog'>(
    'changelog'
  );
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatusMsg, setUpdateStatusMsg] = useState<string | null>(null);
  const [latestRelease, setLatestRelease] = useState<ReleaseInfo | null>(null);
  const [hasUpdate, setHasUpdate] = useState(false);
  const [releaseHistory, setReleaseHistory] = useState<ReleaseInfo[]>(LOCAL_CHANGELOG);

  useEffect(() => {
    cleanupOldCachedApks();
    Promise.all([
      loadPreferences(),
      Linking.getInitialURL().catch(() => null),
    ]).then(([loaded, initialDeepLink]) => {
      const deepLinkTarget = initialDeepLink
        ? resolveDeepLinkUrl(initialDeepLink, loaded.baseUrl)
        : null;
      const startUrl = deepLinkTarget || loaded.baseUrl;

      setPrefs(loaded);
      setSourceUrl(startUrl);
      setCurrentUrl(startUrl);
      setPrefsReady(true);

      checkForUpdates().then((result) => {
        if (result.latestRelease) {
          setLatestRelease(result.latestRelease);
        }
        setHasUpdate(result.hasUpdate);
        if (
          result.hasUpdate &&
          result.latestRelease &&
          loaded.ignoredUpdateVersion !== result.latestRelease.version
        ) {
          setUpdateModalMode('update');
          setUpdateModalVisible(true);
        }
      });
    });
  }, []);

  const navigateWeb = useCallback((targetUrl: string) => {
    setErrorMessage(null);
    if (webViewRef.current) {
      webViewRef.current.injectJavaScript(
        `window.location.href = ${JSON.stringify(targetUrl)}; true;`
      );
    } else {
      setSourceUrl(targetUrl);
    }
  }, []);

  useEffect(() => {
    if (!prefsReady) return;
    const sub = Linking.addEventListener('url', ({ url }) => {
      const target = resolveDeepLinkUrl(url, prefs.baseUrl);
      if (target) {
        navigateWeb(target);
      }
    });
    return () => sub.remove();
  }, [navigateWeb, prefs.baseUrl, prefsReady]);

  const isDark =
    prefs.themeMode === 'dark' ||
    (prefs.themeMode === 'system' && systemScheme === 'dark');

  const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;

  const cssFontScale = Platform.OS === 'android' ? undefined : prefs.fontScale;

  const scriptOptions = useMemo(
    () => ({ isDark, cssFontScale }),
    [cssFontScale, isDark]
  );

  const beforeLoadScript = useMemo(
    () => buildBeforeLoadScript(scriptOptions),
    [scriptOptions]
  );

  const injectedScript = useMemo(
    () => buildInjectedScript(scriptOptions),
    [scriptOptions]
  );

  // 仅在主题或字体缩放真正变化时实时注入，避免首屏与 injectedJavaScript 重复执行
  const prevInjectedKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!prefsReady) return;
    const key = `${isDark}:${cssFontScale ?? 100}`;
    if (prevInjectedKeyRef.current === null) {
      prevInjectedKeyRef.current = key;
      return;
    }
    if (prevInjectedKeyRef.current !== key) {
      prevInjectedKeyRef.current = key;
      webViewRef.current?.injectJavaScript(injectedScript);
    }
  }, [cssFontScale, injectedScript, isDark, prefsReady]);

  // Android 物理返回键处理
  useEffect(() => {
    if (Platform.OS !== 'android') {
      return;
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (imagePreview.visible) {
        setImagePreview((prev) => ({ ...prev, visible: false }));
        return true;
      }
      if (updateModalVisible) {
        setUpdateModalVisible(false);
        return true;
      }
      if (settingsVisible) {
        setSettingsVisible(false);
        return true;
      }
      if (canGoBack && webViewRef.current) {
        webViewRef.current.goBack();
        return true;
      }
      const now = Date.now();
      if (now - lastBackPressRef.current < 2000) {
        return false;
      }
      lastBackPressRef.current = now;
      showToast('再按一次退出烧饼社区');
      return true;
    });
    return () => sub.remove();
  }, [canGoBack, imagePreview.visible, settingsVisible, updateModalVisible]);

  const handleUpdatePrefs = useCallback((patch: Partial<UserPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      savePreferences(next);
      if (patch.baseUrl && patch.baseUrl !== prev.baseUrl) {
        setSourceUrl(patch.baseUrl);
        setCurrentUrl(patch.baseUrl);
        setErrorMessage(null);
      }
      return next;
    });
  }, []);

  const handleNavigationStateChange = useCallback((navState: WebViewNavigation) => {
    setCanGoBack(navState.canGoBack);
    setCanGoForward(Boolean(navState.canGoForward));
    if (navState.url) {
      setCurrentUrl(navState.url);
    }
    if (navState.title) {
      setPageTitle(navState.title);
    }
  }, []);

  const handleShouldStartLoadWithRequest = useCallback(
    (request: ShouldStartLoadRequest) => {
      const { url } = request;
      if (!url) return false;

      if (
        !/^https?:\/\//i.test(url) &&
        !url.startsWith('about:') &&
        !url.startsWith('blob:') &&
        !url.startsWith('data:')
      ) {
        Linking.openURL(url).catch(() => {});
        return false;
      }

      const isMainFrame = request.isTopFrame !== false;
      if (isMainFrame && isDownloadableAttachmentUrl(url)) {
        Linking.openURL(url).catch(() => {});
        return false;
      }
      if (isMainFrame && !isInternalUrl(url, prefs.baseUrl)) {
        Linking.openURL(url).catch(() => {});
        return false;
      }

      return true;
    },
    [prefs.baseUrl]
  );

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const data = JSON.parse(event.nativeEvent.data) as {
          type?: string;
          urls?: string[];
          index?: number;
          theme?: 'dark' | 'light';
        };

        if (
          data.type === 'IMAGE_PREVIEW' &&
          Array.isArray(data.urls) &&
          data.urls.length > 0
        ) {
          setImagePreview({
            visible: true,
            urls: data.urls,
            index: typeof data.index === 'number' ? data.index : 0,
          });
          return;
        }

        if (
          data.type === 'SITE_THEME_CHANGE' &&
          (data.theme === 'dark' || data.theme === 'light')
        ) {
          const nextIsDark = data.theme === 'dark';
          prevInjectedKeyRef.current = `${nextIsDark}:${cssFontScale ?? 100}`;
          handleUpdatePrefs({ themeMode: data.theme });
        }
      } catch {
        // 忽略非 JSON 消息
      }
    },
    [cssFontScale, handleUpdatePrefs]
  );

  const handleReload = useCallback(() => {
    setErrorMessage(null);
    webViewRef.current?.reload();
  }, []);

  const handleGoHome = useCallback(() => {
    navigateWeb(prefs.baseUrl);
  }, [navigateWeb, prefs.baseUrl]);

  const handleGoForward = useCallback(() => {
    if (canGoForward) {
      webViewRef.current?.goForward();
    }
  }, [canGoForward]);

  const handleCopyLink = useCallback(async () => {
    const targetUrl = currentUrl || prefs.baseUrl;
    try {
      await Clipboard.setStringAsync(targetUrl);
      showToast('已复制当前链接');
    } catch {
      showToast('复制失败');
    }
  }, [currentUrl, prefs.baseUrl]);

  const handleOpenExternal = useCallback(() => {
    Linking.openURL(currentUrl || prefs.baseUrl).catch(() => {});
  }, [currentUrl, prefs.baseUrl]);

  const handleShare = useCallback(() => {
    const targetUrl = currentUrl || prefs.baseUrl;
    const title = pageTitle || '烧饼社区';
    Share.share({
      title,
      message: Platform.OS === 'ios' ? title : `${title}\n${targetUrl}`,
      url: targetUrl,
    }).catch(() => {});
  }, [currentUrl, pageTitle, prefs.baseUrl]);

  const handleScrollToTop = useCallback(() => {
    webViewRef.current?.injectJavaScript(SCROLL_TO_TOP_SCRIPT);
  }, []);

  const handleClearCache = useCallback(() => {
    setErrorMessage(null);
    webViewRef.current?.clearCache?.(true);
    Image.clearDiskCache().catch(() => {});
    Image.clearMemoryCache().catch(() => {});
    setWebViewKey((k) => k + 1);
    showToast('已清理缓存并重新加载');
  }, []);

  const handleManualCheckUpdate = useCallback(async () => {
    setCheckingUpdate(true);
    setUpdateStatusMsg('正在连接 GitHub 检查最新版本...');
    const [result, history] = await Promise.all([
      checkForUpdates(),
      fetchReleaseHistory(),
    ]);
    setReleaseHistory(history);
    setCheckingUpdate(false);

    if (result.error) {
      setUpdateStatusMsg(result.error);
      return;
    }

    setHasUpdate(result.hasUpdate);
    if (result.latestRelease) {
      setLatestRelease(result.latestRelease);
    }

    if (result.hasUpdate && result.latestRelease) {
      setUpdateStatusMsg(null);
      setUpdateModalMode('update');
    } else {
      setUpdateStatusMsg(`当前 v${result.currentVersion} 已是最新版本`);
    }
  }, []);

  const handleOpenChangelog = useCallback(() => {
    setUpdateStatusMsg(null);
    const hasReadyUpdate = Boolean(hasUpdate && latestRelease);
    setUpdateModalMode(hasReadyUpdate ? 'update' : 'changelog');
    setUpdateModalVisible(true);
    if (!hasReadyUpdate) {
      handleManualCheckUpdate();
    } else {
      fetchReleaseHistory().then((history) => {
        setReleaseHistory(history);
      });
    }
  }, [handleManualCheckUpdate, hasUpdate, latestRelease]);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: palette.background }]}
      edges={['top', 'bottom']}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <NavigationBar style={isDark ? 'light' : 'dark'} />

      {/* 沉浸全屏 WebView */}
      <View style={[styles.webContainer, { backgroundColor: palette.background }]}>
        {isLoading && progress > 0 && progress < 1 ? (
          <View style={styles.progressOverlay} pointerEvents="none">
            <View
              style={[
                styles.progressFill,
                {
                  width: `${Math.round(progress * 100)}%`,
                  backgroundColor: palette.accent,
                },
              ]}
            />
          </View>
        ) : null}

        {prefsReady ? (
          <WebView<{}>
            key={webViewKey}
            ref={webViewRef}
            source={{ uri: sourceUrl }}
            style={styles.webview}
            injectedJavaScriptBeforeContentLoaded={beforeLoadScript}
            injectedJavaScript={injectedScript}
            textZoom={Platform.OS === 'android' ? prefs.fontScale : undefined}
            javaScriptEnabled
            domStorageEnabled
            sharedCookiesEnabled
            thirdPartyCookiesEnabled
            allowsBackForwardNavigationGestures
            pullToRefreshEnabled
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            setSupportMultipleWindows={false}
            startInLoadingState={false}
            onLoadStart={() => {
              setIsLoading(true);
              setErrorMessage(null);
            }}
            onLoadProgress={({ nativeEvent }) => {
              setProgress(nativeEvent.progress);
            }}
            onLoadEnd={() => {
              setIsLoading(false);
              setProgress(1);
            }}
            onError={({ nativeEvent }) => {
              setIsLoading(false);
              // 忽略快速跳转或取消请求触发的中断错误
              if (nativeEvent.code === -999 || /ERR_ABORTED/i.test(nativeEvent.description || '')) {
                return;
              }
              setErrorMessage(nativeEvent.description || '网络请求失败');
            }}
            onHttpError={({ nativeEvent }) => {
              if (nativeEvent.statusCode >= 500) {
                setIsLoading(false);
                setErrorMessage(`服务器暂时无法响应（HTTP ${nativeEvent.statusCode}）`);
              }
            }}
            onRenderProcessGone={() => {
              setWebViewKey((k) => k + 1);
              showToast('页面已自动恢复');
            }}
            onContentProcessDidTerminate={() => {
              setWebViewKey((k) => k + 1);
            }}
            onNavigationStateChange={handleNavigationStateChange}
            onShouldStartLoadWithRequest={handleShouldStartLoadWithRequest}
            onMessage={handleMessage}
          />
        ) : (
          <View style={styles.loadingPlaceholder}>
            <Text style={{ color: palette.textMuted }}>正在加载...</Text>
          </View>
        )}

        {errorMessage ? (
          <ErrorView
            palette={palette}
            message={errorMessage}
            currentUrl={currentUrl}
            onRetry={handleReload}
            onOpenExternal={handleOpenExternal}
          />
        ) : null}
      </View>

      {/* 边缘半透明可拖动悬浮球（双击快速回顶部） */}
      <FloatingMenuButton
        palette={palette}
        hasUpdateBadge={hasUpdate}
        side={prefs.floatingBallSide}
        yRatio={prefs.floatingBallYRatio}
        onPositionChange={(side, yRatio) =>
          handleUpdatePrefs({ floatingBallSide: side, floatingBallYRatio: yRatio })
        }
        onPress={() => setSettingsVisible(true)}
        onDoublePress={() => {
          handleScrollToTop();
          showToast('已返回顶部', 1200);
        }}
      />

      <ToastHost palette={palette} />

      {/* 极简设置抽屉 */}
      <SettingsModal
        visible={settingsVisible}
        palette={palette}
        currentUrl={currentUrl}
        pageTitle={pageTitle}
        currentVersion={currentVersion}
        hasUpdate={hasUpdate}
        canGoForward={canGoForward}
        prefs={prefs}
        onClose={() => setSettingsVisible(false)}
        onUpdatePrefs={handleUpdatePrefs}
        onReload={handleReload}
        onGoHome={handleGoHome}
        onGoForward={handleGoForward}
        onScrollToTop={handleScrollToTop}
        onCopyLink={handleCopyLink}
        onShare={handleShare}
        onOpenExternal={handleOpenExternal}
        onClearCache={handleClearCache}
        onOpenChangelog={handleOpenChangelog}
      />

      {/* 原生图片大图预览与保存 */}
      <ImageViewerModal
        visible={imagePreview.visible}
        urls={imagePreview.urls}
        initialIndex={imagePreview.index}
        refererUrl={currentUrl || prefs.baseUrl}
        onClose={() => setImagePreview((prev) => ({ ...prev, visible: false }))}
      />

      {/* 检查更新与更新日志弹窗 */}
      <UpdateModal
        visible={updateModalVisible}
        mode={updateModalMode}
        palette={palette}
        currentVersion={currentVersion}
        latestRelease={latestRelease}
        history={releaseHistory}
        checking={checkingUpdate}
        statusMessage={updateStatusMsg}
        onClose={() => setUpdateModalVisible(false)}
        onCheckNow={handleManualCheckUpdate}
        onIgnoreVersion={(ver) =>
          handleUpdatePrefs({ ignoredUpdateVersion: ver })
        }
      />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainScreen />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  webContainer: {
    flex: 1,
    position: 'relative',
  },
  progressOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 2,
    zIndex: 20,
  },
  progressFill: {
    height: '100%',
  },
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  loadingPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
