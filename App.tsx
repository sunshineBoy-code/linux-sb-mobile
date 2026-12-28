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
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';
import type {
  ShouldStartLoadRequest,
  WebViewMessageEvent,
  WebViewNavigation,
} from 'react-native-webview/lib/WebViewTypes';
import { BottomBar, type CommunityTab } from './src/components/BottomBar';
import { ErrorView } from './src/components/ErrorView';
import { ImageViewerModal } from './src/components/ImageViewerModal';
import { SettingsModal } from './src/components/SettingsModal';
import { showToast, ToastHost } from './src/components/ToastHost';
import { TopBar } from './src/components/TopBar';
import { UpdateModal } from './src/components/UpdateModal';
import {
  buildBeforeLoadScript,
  buildInjectedScript,
  SCROLL_TO_TOP_SCRIPT,
} from './src/config/injectedScripts';
import { isInternalUrl } from './src/config/site';
import {
  checkForUpdates,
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

interface DiscoveredRoutes {
  newPost: string;
  notifications: string;
  search: string;
  profile: string;
}

function inferActiveTab(url: string, baseUrl: string): CommunityTab {
  const lower = url.toLowerCase();
  if (lower.includes('tab=notifications') || lower.includes('/notifications')) {
    return 'notifications';
  }
  if (lower.includes('/search')) {
    return 'search';
  }
  if (
    lower.includes('/topic_edit') ||
    lower.includes('/create') ||
    lower.includes('/new') ||
    lower.includes('/post/new')
  ) {
    return 'newPost';
  }
  if (lower.includes('/user/') || lower.includes('/login')) {
    return 'profile';
  }
  const cleanUrl = url.replace(/\/$/, '');
  const cleanBase = baseUrl.replace(/\/$/, '');
  if (cleanUrl === cleanBase || cleanUrl.startsWith(`${cleanBase}/?`)) {
    return 'home';
  }
  return 'home';
}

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
  const [unreadCount, setUnreadCount] = useState(0);
  const [routes, setRoutes] = useState<DiscoveredRoutes>({
    newPost: '',
    notifications: '',
    search: '',
    profile: '',
  });

  const [canGoBack, setCanGoBack] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [settingsVisible, setSettingsVisible] = useState(false);

  // 原生图片大图预览（支持手势滑切、双击放大与保存相册）
  const [imagePreview, setImagePreview] = useState<{
    visible: boolean;
    urls: string[];
    index: number;
  }>({ visible: false, urls: [], index: 0 });

  // 更新与日志弹窗（支持 Android 软件内带进度条下载安装）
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
    loadPreferences().then((loaded) => {
      setPrefs(loaded);
      setSourceUrl(loaded.baseUrl);
      setCurrentUrl(loaded.baseUrl);
      setPrefsReady(true);

      // 启动时静默检查一次更新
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

  // 系统级 Deep Link 监听（支持 https://linux.sb/topic/xxx 与 linuxsb://topic/xxx）
  useEffect(() => {
    if (!prefsReady) return;
    const handleDeepLink = (url: string | null) => {
      if (!url) return;
      const target = resolveDeepLinkUrl(url, prefs.baseUrl);
      if (target) {
        navigateWeb(target);
      }
    };

    Linking.getInitialURL().then(handleDeepLink).catch(() => {});
    const sub = Linking.addEventListener('url', ({ url }) => handleDeepLink(url));
    return () => sub.remove();
  }, [navigateWeb, prefs.baseUrl, prefsReady]);

  const isDark =
    prefs.themeMode === 'dark' ||
    (prefs.themeMode === 'system' && systemScheme === 'dark');
  const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;

  const activeTab = useMemo(
    () => inferActiveTab(currentUrl, prefs.baseUrl),
    [currentUrl, prefs.baseUrl]
  );

  const scriptOptions = useMemo(
    () => ({
      isDark,
      enablePureSbTheme: prefs.enablePureSbTheme,
      pureSbStyle: prefs.pureSbStyle,
      hidePromo: prefs.hidePromo,
      fontScale: prefs.fontScale,
      enableEnhancements: prefs.enableEnhancements,
      forceWebDark: prefs.forceWebDark,
    }),
    [
      isDark,
      prefs.enablePureSbTheme,
      prefs.pureSbStyle,
      prefs.hidePromo,
      prefs.fontScale,
      prefs.enableEnhancements,
      prefs.forceWebDark,
    ]
  );

  const beforeLoadScript = useMemo(
    () => buildBeforeLoadScript(scriptOptions),
    [scriptOptions]
  );

  const injectedScript = useMemo(
    () => buildInjectedScript(scriptOptions),
    [scriptOptions]
  );

  // 主题、字号或开关变化时实时重新注入
  useEffect(() => {
    if (prefsReady && webViewRef.current) {
      webViewRef.current.injectJavaScript(injectedScript);
    }
  }, [injectedScript, prefsReady]);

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

  const handleSelectTab = useCallback(
    (tab: CommunityTab) => {
      const base = prefs.baseUrl.replace(/\/$/, '');
      if (tab === 'home') {
        if (currentUrl.replace(/\/$/, '') === base) {
          webViewRef.current?.injectJavaScript(SCROLL_TO_TOP_SCRIPT);
        } else {
          navigateWeb(base);
        }
        return;
      }
      if (tab === 'search') {
        navigateWeb(routes.search || `${base}/search`);
        return;
      }
      if (tab === 'newPost') {
        navigateWeb(routes.newPost || `${base}/topic_edit`);
        return;
      }
      if (tab === 'notifications') {
        navigateWeb(routes.notifications || `${base}/notifications`);
        return;
      }
      if (tab === 'profile') {
        navigateWeb(routes.profile || `${base}/login`);
      }
    },
    [currentUrl, navigateWeb, prefs.baseUrl, routes]
  );

  const handleNavigationStateChange = useCallback((navState: WebViewNavigation) => {
    setCanGoBack(navState.canGoBack);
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
      if (
        isMainFrame &&
        prefs.openExternalInBrowser &&
        !isInternalUrl(url, prefs.baseUrl)
      ) {
        Linking.openURL(url).catch(() => {});
        return false;
      }

      return true;
    },
    [prefs.baseUrl, prefs.openExternalInBrowser]
  );

  const handleMessage = useCallback((event: WebViewMessageEvent) => {
    try {
      const data = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        title?: string;
        unreadCount?: number;
        routes?: Partial<DiscoveredRoutes>;
        urls?: string[];
        index?: number;
      };

      if (data.type === 'SITE_STATE') {
        if (data.title) {
          setPageTitle(data.title);
        }
        if (typeof data.unreadCount === 'number') {
          setUnreadCount(data.unreadCount);
        }
        if (data.routes) {
          setRoutes((prev) => ({
            newPost: data.routes?.newPost || prev.newPost,
            notifications: data.routes?.notifications || prev.notifications,
            search: data.routes?.search || prev.search,
            profile: data.routes?.profile || prev.profile,
          }));
        }
      } else if (
        data.type === 'IMAGE_PREVIEW' &&
        Array.isArray(data.urls) &&
        data.urls.length > 0
      ) {
        setImagePreview({
          visible: true,
          urls: data.urls,
          index: typeof data.index === 'number' ? data.index : 0,
        });
      }
    } catch {
      // 忽略非 JSON 消息
    }
  }, []);

  const handleReloadOrStop = useCallback(() => {
    if (isLoading) {
      webViewRef.current?.stopLoading();
      setIsLoading(false);
    } else {
      setErrorMessage(null);
      webViewRef.current?.reload();
    }
  }, [isLoading]);

  const handleShare = useCallback(() => {
    Share.share({
      title: pageTitle,
      message: `${pageTitle}\n${currentUrl}`,
      url: currentUrl,
    }).catch(() => {});
  }, [currentUrl, pageTitle]);

  const handleOpenExternal = useCallback(() => {
    Linking.openURL(currentUrl || prefs.baseUrl).catch(() => {});
  }, [currentUrl, prefs.baseUrl]);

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
    setUpdateModalMode(hasUpdate && latestRelease ? 'update' : 'changelog');
    setUpdateModalVisible(true);
    fetchReleaseHistory().then((history) => {
      setReleaseHistory(history);
    });
  }, [hasUpdate, latestRelease]);

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: palette.surface }]}
      edges={['top']}
    >
      <StatusBar style={isDark ? 'light' : 'dark'} />

      {/* 顶部原生操作栏 */}
      <TopBar
        palette={palette}
        title={pageTitle}
        canGoBack={canGoBack}
        isLoading={isLoading}
        hasUpdateBadge={hasUpdate}
        onGoBack={() => webViewRef.current?.goBack()}
        onTitlePress={handleScrollToTop}
        onReloadOrStop={handleReloadOrStop}
        onOpenSettings={() => setSettingsVisible(true)}
      />

      {/* 顶部细进度条 */}
      <View style={[styles.progressTrack, { backgroundColor: palette.border }]}>
        {isLoading && progress > 0 && progress < 1 ? (
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.round(progress * 100)}%`,
                backgroundColor: palette.accent,
              },
            ]}
          />
        ) : null}
      </View>

      {/* 主体 WebView（使用系统原生浏览器内核与真实 UA，避免触发风控） */}
      <View style={[styles.webContainer, { backgroundColor: palette.background }]}>
        {prefsReady ? (
          <WebView<{}>
            key={webViewKey}
            ref={webViewRef}
            source={{ uri: sourceUrl }}
            style={styles.webview}
            injectedJavaScriptBeforeContentLoaded={beforeLoadScript}
            injectedJavaScript={injectedScript}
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
              setErrorMessage(nativeEvent.description || '网络请求失败');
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
            onRetry={() => {
              setErrorMessage(null);
              webViewRef.current?.reload();
            }}
            onOpenExternal={handleOpenExternal}
          />
        ) : null}
      </View>

      {/* 底部原生社区 Tab 栏 */}
      <BottomBar
        palette={palette}
        activeTab={activeTab}
        unreadCount={unreadCount}
        onSelectTab={handleSelectTab}
      />

      <ToastHost palette={palette} />

      {/* 设置与主题抽屉 */}
      <SettingsModal
        visible={settingsVisible}
        palette={palette}
        currentUrl={currentUrl}
        pageTitle={pageTitle}
        currentVersion={currentVersion}
        hasUpdate={hasUpdate}
        prefs={prefs}
        onClose={() => setSettingsVisible(false)}
        onUpdatePrefs={handleUpdatePrefs}
        onShare={handleShare}
        onOpenExternal={handleOpenExternal}
        onScrollToTop={handleScrollToTop}
        onClearCache={handleClearCache}
        onOpenChangelog={handleOpenChangelog}
      />

      {/* 原生图片大图预览与保存 */}
      <ImageViewerModal
        visible={imagePreview.visible}
        urls={imagePreview.urls}
        initialIndex={imagePreview.index}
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
  progressTrack: {
    height: 2,
    width: '100%',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  webContainer: {
    flex: 1,
    position: 'relative',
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
