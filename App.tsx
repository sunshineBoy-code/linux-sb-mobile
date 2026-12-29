import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  BackHandler,
  Platform,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useColorScheme,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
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
import { ReadingListModal, type ReadingTab } from './src/components/ReadingListModal';
import { SettingsModal } from './src/components/SettingsModal';
import { showToast, ToastHost } from './src/components/ToastHost';
import { UpdateModal } from './src/components/UpdateModal';
import {
  buildBeforeLoadScript,
  buildFindSearchScript,
  buildInjectedScript,
  FIND_CLEAR_SCRIPT,
  FIND_NEXT_SCRIPT,
  FIND_PREV_SCRIPT,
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
import {
  isTopicUrl,
  loadReadingList,
  normalizeTopicUrl,
  saveBookmarks,
  saveHistory,
  toggleBookmarkEntry,
  upsertHistory,
  type ReadingEntry,
} from './src/storage/readingList';
import { DARK_PALETTE, LIGHT_PALETTE } from './src/theme/colors';

const KEEP_AWAKE_TAG = 'linux-sb-reading';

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
  const findInputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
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
  const [floatingBallHidden, setFloatingBallHidden] = useState(false);

  const [bookmarks, setBookmarks] = useState<ReadingEntry[]>([]);
  const [history, setHistory] = useState<ReadingEntry[]>([]);
  const [readingModalVisible, setReadingModalVisible] = useState(false);
  const [readingModalTab, setReadingModalTab] = useState<ReadingTab>('bookmarks');

  const [findVisible, setFindVisible] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findResult, setFindResult] = useState({ current: 0, total: 0 });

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
      loadReadingList(),
      Linking.getInitialURL().catch(() => null),
    ]).then(([loaded, readingList, initialDeepLink]) => {
      const deepLinkTarget = initialDeepLink
        ? resolveDeepLinkUrl(initialDeepLink, loaded.baseUrl)
        : null;
      const startUrl = deepLinkTarget || loaded.baseUrl;

      setPrefs(loaded);
      setBookmarks(readingList.bookmarks);
      setHistory(readingList.history);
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

  // 保持屏幕常亮控制
  useEffect(() => {
    if (!prefsReady || Platform.OS === 'web') return;
    if (prefs.keepAwake) {
      activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
    } else {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    }
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    };
  }, [prefs.keepAwake, prefsReady]);

  const closeFindBar = useCallback(() => {
    setFindVisible(false);
    setFindQuery('');
    setFindResult({ current: 0, total: 0 });
    webViewRef.current?.injectJavaScript(FIND_CLEAR_SCRIPT);
  }, []);

  const navigateWeb = useCallback(
    (targetUrl: string) => {
      setErrorMessage(null);
      if (findVisible) {
        closeFindBar();
      }
      if (webViewRef.current) {
        webViewRef.current.injectJavaScript(
          `window.location.href = ${JSON.stringify(targetUrl)}; true;`
        );
      } else {
        setSourceUrl(targetUrl);
      }
    },
    [closeFindBar, findVisible]
  );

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
      if (readingModalVisible) {
        setReadingModalVisible(false);
        return true;
      }
      if (settingsVisible) {
        setSettingsVisible(false);
        return true;
      }
      if (findVisible) {
        closeFindBar();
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
  }, [
    canGoBack,
    closeFindBar,
    findVisible,
    imagePreview.visible,
    readingModalVisible,
    settingsVisible,
    updateModalVisible,
  ]);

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
    // 记录最近浏览的帖子（在标题可用时更新）
    if (navState.url && isTopicUrl(navState.url) && navState.title && !navState.loading) {
      setHistory((prev) => {
        const next = upsertHistory(prev, navState.url, navState.title);
        saveHistory(next);
        return next;
      });
    }
  }, []);

  const handleExternalNavigation = useCallback(
    (url: string) => {
      if (prefs.externalLinkMode === 'confirm') {
        const displayUrl = url.length > 140 ? `${url.slice(0, 140)}...` : url;
        Alert.alert('即将打开站外链接', displayUrl, [
          { text: '取消', style: 'cancel' },
          {
            text: '复制链接',
            onPress: () => {
              Clipboard.setStringAsync(url)
                .then(() => showToast('已复制链接'))
                .catch(() => {});
            },
          },
          {
            text: '浏览器打开',
            onPress: () => {
              Linking.openURL(url).catch(() => {});
            },
          },
        ]);
        return;
      }
      Linking.openURL(url).catch(() => {});
    },
    [prefs.externalLinkMode]
  );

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
        handleExternalNavigation(url);
        return false;
      }

      return true;
    },
    [handleExternalNavigation, prefs.baseUrl]
  );

  const handleMessage = useCallback(
    (event: WebViewMessageEvent) => {
      try {
        const data = JSON.parse(event.nativeEvent.data) as {
          type?: string;
          urls?: string[];
          index?: number;
          theme?: 'dark' | 'light';
          text?: string;
          current?: number;
          total?: number;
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
          return;
        }

        if (data.type === 'COPY_CODE' && typeof data.text === 'string') {
          Clipboard.setStringAsync(data.text)
            .then(() => {
              if (Platform.OS !== 'web') {
                Haptics.selectionAsync().catch(() => {});
              }
              showToast('已复制代码');
            })
            .catch(() => {
              showToast('复制失败');
            });
          return;
        }

        if (data.type === 'DRAFT_RESTORED') {
          showToast('已自动恢复上次未发送的草稿', 2200);
          return;
        }

        if (data.type === 'FIND_RESULT') {
          setFindResult({
            current: typeof data.current === 'number' ? data.current : 0,
            total: typeof data.total === 'number' ? data.total : 0,
          });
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

  const isCurrentBookmarked = useMemo(() => {
    const norm = normalizeTopicUrl(currentUrl || prefs.baseUrl);
    return bookmarks.some((item) => normalizeTopicUrl(item.url) === norm);
  }, [bookmarks, currentUrl, prefs.baseUrl]);

  const handleToggleBookmark = useCallback(() => {
    const targetUrl = currentUrl || prefs.baseUrl;
    const title = pageTitle || '烧饼社区';
    setBookmarks((prev) => {
      const { next, added } = toggleBookmarkEntry(prev, targetUrl, title);
      saveBookmarks(next);
      showToast(added ? '已加入「稍后再看」' : '已从「稍后再看」移除', 1500);
      return next;
    });
  }, [currentUrl, pageTitle, prefs.baseUrl]);

  const handleRemoveBookmark = useCallback((url: string) => {
    const norm = normalizeTopicUrl(url);
    setBookmarks((prev) => {
      const next = prev.filter((item) => normalizeTopicUrl(item.url) !== norm);
      saveBookmarks(next);
      return next;
    });
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory([]);
    saveHistory([]);
    showToast('已清空最近浏览记录', 1500);
  }, []);

  const handleOpenFindInPage = useCallback(() => {
    setFindVisible(true);
    setTimeout(() => {
      findInputRef.current?.focus();
    }, 120);
  }, []);

  const handleFindQueryChange = useCallback((text: string) => {
    setFindQuery(text);
    webViewRef.current?.injectJavaScript(buildFindSearchScript(text));
  }, []);

  const handleFindNext = useCallback(() => {
    webViewRef.current?.injectJavaScript(FIND_NEXT_SCRIPT);
  }, []);

  const handleFindPrev = useCallback(() => {
    webViewRef.current?.injectJavaScript(FIND_PREV_SCRIPT);
  }, []);

  const handleFloatingBallDoublePress = useCallback(() => {
    const action = prefs.floatingBallDoubleTapAction;
    if (action === 'scrollTop') {
      handleScrollToTop();
      showToast('已返回顶部', 1200);
    } else if (action === 'reload') {
      handleReload();
      showToast('正在刷新页面', 1200);
    } else if (action === 'goBack') {
      if (canGoBack) {
        webViewRef.current?.goBack();
      } else {
        showToast('已在最前页', 1200);
      }
    }
  }, [canGoBack, handleReload, handleScrollToTop, prefs.floatingBallDoubleTapAction]);

  const handleManualCheckUpdate = useCallback(async () => {
    setCheckingUpdate(true);
    setUpdateStatusMsg('正在连接 GitHub 检查最新版本...');
    const [result, historyList] = await Promise.all([
      checkForUpdates(),
      fetchReleaseHistory(),
    ]);
    setReleaseHistory(historyList);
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
      fetchReleaseHistory().then((historyList) => {
        setReleaseHistory(historyList);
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

      {/* 页内查找悬浮栏 */}
      {findVisible ? (
        <View
          style={[
            styles.findBar,
            {
              backgroundColor: palette.surfaceElevated,
              borderBottomColor: palette.border,
            },
          ]}
        >
          <Ionicons name="search-outline" size={17} color={palette.textMuted} />
          <TextInput
            ref={findInputRef}
            value={findQuery}
            onChangeText={handleFindQueryChange}
            placeholder="在当前页面查找关键词..."
            placeholderTextColor={palette.textMuted}
            returnKeyType="search"
            onSubmitEditing={handleFindNext}
            style={[styles.findInput, { color: palette.text }]}
          />
          {findQuery.trim().length > 0 ? (
            <Text style={[styles.findCounter, { color: palette.textMuted }]}>
              {findResult.total > 0
                ? `${findResult.current}/${findResult.total}`
                : '0/0'}
            </Text>
          ) : null}
          <TouchableOpacity
            disabled={findResult.total === 0}
            onPress={handleFindPrev}
            style={[styles.findBtn, findResult.total === 0 && styles.findBtnDisabled]}
          >
            <Ionicons name="chevron-up" size={20} color={palette.text} />
          </TouchableOpacity>
          <TouchableOpacity
            disabled={findResult.total === 0}
            onPress={handleFindNext}
            style={[styles.findBtn, findResult.total === 0 && styles.findBtnDisabled]}
          >
            <Ionicons name="chevron-down" size={20} color={palette.text} />
          </TouchableOpacity>
          <TouchableOpacity onPress={closeFindBar} style={styles.findBtn}>
            <Ionicons name="close" size={20} color={palette.textMuted} />
          </TouchableOpacity>
        </View>
      ) : null}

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

      {/* 边缘半透明可拖动悬浮球 */}
      <FloatingMenuButton
        palette={palette}
        hasUpdateBadge={hasUpdate}
        hidden={floatingBallHidden}
        side={prefs.floatingBallSide}
        yRatio={prefs.floatingBallYRatio}
        onPositionChange={(side, yRatio) =>
          handleUpdatePrefs({ floatingBallSide: side, floatingBallYRatio: yRatio })
        }
        onPress={() => setSettingsVisible(true)}
        onDoublePress={
          prefs.floatingBallDoubleTapAction === 'none'
            ? undefined
            : handleFloatingBallDoublePress
        }
        onRestoreFromHidden={() => {
          setFloatingBallHidden(false);
          showToast('已恢复悬浮球', 1200);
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
        isBookmarked={isCurrentBookmarked}
        bookmarkCount={bookmarks.length}
        historyCount={history.length}
        prefs={prefs}
        onClose={() => setSettingsVisible(false)}
        onUpdatePrefs={handleUpdatePrefs}
        onReload={handleReload}
        onGoHome={handleGoHome}
        onGoForward={handleGoForward}
        onScrollToTop={handleScrollToTop}
        onToggleBookmark={handleToggleBookmark}
        onOpenReadingList={(tab) => {
          setReadingModalTab(tab);
          setReadingModalVisible(true);
        }}
        onOpenFindInPage={handleOpenFindInPage}
        onHideFloatingBall={() => {
          setFloatingBallHidden(true);
          showToast('悬浮球已收起至边缘细条，轻点可恢复', 2200);
        }}
        onCopyLink={handleCopyLink}
        onShare={handleShare}
        onOpenExternal={handleOpenExternal}
        onClearCache={handleClearCache}
        onOpenChangelog={handleOpenChangelog}
      />

      {/* 稍后再看与最近浏览列表 */}
      <ReadingListModal
        visible={readingModalVisible}
        initialTab={readingModalTab}
        palette={palette}
        bookmarks={bookmarks}
        history={history}
        onClose={() => setReadingModalVisible(false)}
        onSelectUrl={navigateWeb}
        onRemoveBookmark={handleRemoveBookmark}
        onClearHistory={handleClearHistory}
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
  findBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  findInput: {
    flex: 1,
    fontSize: 13.5,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  findCounter: {
    fontSize: 12,
    fontWeight: '600',
    minWidth: 34,
    textAlign: 'right',
  },
  findBtn: {
    padding: 4,
  },
  findBtnDisabled: {
    opacity: 0.35,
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
