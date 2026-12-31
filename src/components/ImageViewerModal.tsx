import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { File, Paths } from 'expo-file-system';
import { Image, type ImageLoadEventData } from 'expo-image';
import * as Linking from 'expo-linking';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DARK_PALETTE } from '../theme/colors';
import { showToast, ToastHost } from './ToastHost';

interface ImageViewerModalProps {
  visible: boolean;
  urls: string[];
  initialIndex: number;
  refererUrl?: string;
  onClose: () => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 3.5;
const DOUBLE_TAP_SCALE = 2.2;

function guessExtension(url: string): string {
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'png';
  if (clean.endsWith('.webp')) return 'webp';
  if (clean.endsWith('.gif')) return 'gif';
  return 'jpg';
}

interface ZoomableSlideProps {
  uri: string;
  headers?: Record<string, string>;
  width: number;
  height: number;
  isActive: boolean;
  zoomToggleToken: number;
  backdropOpacity: Animated.Value;
  onZoomStateChange: (zoomed: boolean) => void;
  onClose: () => void;
  onLongPress: () => void;
}

function ZoomableSlide({
  uri,
  headers,
  width,
  height,
  isActive,
  zoomToggleToken,
  backdropOpacity,
  onZoomStateChange,
  onClose,
  onLongPress,
}: ZoomableSlideProps) {
  const [loading, setLoading] = useState(false);
  const [hasError, setHasError] = useState(false);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const txAnim = useRef(new Animated.Value(0)).current;
  const tyAnim = useRef(new Animated.Value(0)).current;

  const scaleRef = useRef(1);
  const txRef = useRef(0);
  const tyRef = useRef(0);
  const panStartRef = useRef({ tx: 0, ty: 0 });

  const isPinchingRef = useRef(false);
  const pinchStartDistRef = useRef(0);
  const pinchStartScaleRef = useRef(1);
  const isDismissDragRef = useRef(false);

  const lastTapRef = useRef(0);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevToggleTokenRef = useRef(zoomToggleToken);

  const dimsRef = useRef({ width, height });
  dimsRef.current = { width, height };
  const naturalSizeRef = useRef<{ width: number; height: number } | null>(null);

  useEffect(() => {
    naturalSizeRef.current = null;
  }, [uri]);

  const onZoomStateChangeRef = useRef(onZoomStateChange);
  onZoomStateChangeRef.current = onZoomStateChange;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const clampOffset = useCallback((tx: number, ty: number, s: number) => {
    const containerW = dimsRef.current.width;
    const containerH = dimsRef.current.height;
    let fittedW = containerW;
    let fittedH = containerH;

    const natural = naturalSizeRef.current;
    if (natural && natural.width > 0 && natural.height > 0 && containerW > 0 && containerH > 0) {
      const fitScale = Math.min(containerW / natural.width, containerH / natural.height);
      fittedW = natural.width * fitScale;
      fittedH = natural.height * fitScale;
    }

    const maxX = Math.max(0, (fittedW * s - containerW) / 2);
    const maxY = Math.max(0, (fittedH * s - containerH) / 2);
    return {
      tx: Math.max(-maxX, Math.min(maxX, tx)),
      ty: Math.max(-maxY, Math.min(maxY, ty)),
    };
  }, []);

  const animateTo = useCallback(
    (nextScale: number, nextTx: number, nextTy: number) => {
      scaleRef.current = nextScale;
      txRef.current = nextTx;
      tyRef.current = nextTy;
      onZoomStateChangeRef.current(nextScale > 1.05);
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: nextScale,
          useNativeDriver: true,
          friction: 7,
          tension: 75,
        }),
        Animated.spring(txAnim, {
          toValue: nextTx,
          useNativeDriver: true,
          friction: 7,
          tension: 75,
        }),
        Animated.spring(tyAnim, {
          toValue: nextTy,
          useNativeDriver: true,
          friction: 7,
          tension: 75,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 160,
          useNativeDriver: true,
        }),
      ]).start();
    },
    [backdropOpacity, scaleAnim, txAnim, tyAnim]
  );

  // 切换页面后自动重置非当前页的缩放状态
  useEffect(() => {
    if (!isActive && scaleRef.current !== 1) {
      scaleRef.current = 1;
      txRef.current = 0;
      tyRef.current = 0;
      scaleAnim.setValue(1);
      txAnim.setValue(0);
      tyAnim.setValue(0);
    }
  }, [isActive, scaleAnim, txAnim, tyAnim]);

  // 响应底部「放大 / 还原」按钮
  useEffect(() => {
    if (prevToggleTokenRef.current === zoomToggleToken) return;
    prevToggleTokenRef.current = zoomToggleToken;
    if (!isActive) return;
    if (scaleRef.current > 1.05) {
      animateTo(1, 0, 0);
    } else {
      animateTo(DOUBLE_TAP_SCALE, 0, 0);
    }
  }, [animateTo, isActive, zoomToggleToken]);

  useEffect(() => {
    return () => {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
      }
    };
  }, []);

  const handleTap = useCallback(() => {
    const now = Date.now();
    if (now - lastTapRef.current < 260) {
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      lastTapRef.current = 0;
      if (scaleRef.current > 1.05) {
        animateTo(1, 0, 0);
      } else {
        animateTo(DOUBLE_TAP_SCALE, 0, 0);
      }
    } else {
      lastTapRef.current = now;
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
      }
      singleTapTimerRef.current = setTimeout(() => {
        singleTapTimerRef.current = null;
        if (scaleRef.current <= 1.05) {
          onCloseRef.current();
        }
      }, 260);
    }
  }, [animateTo]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: (evt) => evt.nativeEvent.touches.length >= 2,
      onMoveShouldSetPanResponder: (evt, gesture) => {
        if (evt.nativeEvent.touches.length >= 2) {
          return true;
        }
        if (scaleRef.current > 1.05) {
          return Math.hypot(gesture.dx, gesture.dy) > 4;
        }
        // 未放大时仅接管明显的垂直下滑手势（用于下滑关闭），水平滑动交由 FlatList 翻页
        return gesture.dy > 10 && Math.abs(gesture.dy) > Math.abs(gesture.dx) * 1.3;
      },
      onPanResponderTerminationRequest: () =>
        !isPinchingRef.current && scaleRef.current <= 1.05 && !isDismissDragRef.current,
      onPanResponderGrant: (evt) => {
        const touches = evt.nativeEvent.touches;
        panStartRef.current = { tx: txRef.current, ty: tyRef.current };
        if (touches.length >= 2) {
          isPinchingRef.current = true;
          isDismissDragRef.current = false;
          pinchStartDistRef.current = Math.hypot(
            touches[0].pageX - touches[1].pageX,
            touches[0].pageY - touches[1].pageY
          );
          pinchStartScaleRef.current = scaleRef.current;
          onZoomStateChangeRef.current(true);
        } else {
          isPinchingRef.current = false;
          isDismissDragRef.current = scaleRef.current <= 1.05;
        }
      },
      onPanResponderMove: (evt, gesture) => {
        const touches = evt.nativeEvent.touches;
        if (touches.length >= 2) {
          const dist = Math.hypot(
            touches[0].pageX - touches[1].pageX,
            touches[0].pageY - touches[1].pageY
          );
          if (!isPinchingRef.current || pinchStartDistRef.current <= 0) {
            isPinchingRef.current = true;
            isDismissDragRef.current = false;
            pinchStartDistRef.current = dist;
            pinchStartScaleRef.current = scaleRef.current;
          }
          const rawScale =
            pinchStartScaleRef.current * (dist / Math.max(1, pinchStartDistRef.current));
          const nextScale = Math.max(0.85, Math.min(MAX_SCALE + 0.5, rawScale));
          scaleRef.current = nextScale;
          scaleAnim.setValue(nextScale);
          onZoomStateChangeRef.current(nextScale > 1.05);
          return;
        }

        if (isPinchingRef.current) {
          return;
        }

        if (scaleRef.current > 1.05) {
          const clamped = clampOffset(
            panStartRef.current.tx + gesture.dx,
            panStartRef.current.ty + gesture.dy,
            scaleRef.current
          );
          txRef.current = clamped.tx;
          tyRef.current = clamped.ty;
          txAnim.setValue(clamped.tx);
          tyAnim.setValue(clamped.ty);
        } else if (isDismissDragRef.current) {
          const dragY = Math.max(0, gesture.dy);
          tyRef.current = dragY;
          tyAnim.setValue(dragY);
          const nextOpacity = Math.max(0.25, 1 - dragY / 320);
          backdropOpacity.setValue(nextOpacity);
        }
      },
      onPanResponderRelease: (_, gesture) => {
        if (isDismissDragRef.current && scaleRef.current <= 1.05) {
          isDismissDragRef.current = false;
          if (gesture.dy > 100 || gesture.vy > 0.7) {
            onCloseRef.current();
            return;
          }
          animateTo(1, 0, 0);
          return;
        }

        isPinchingRef.current = false;
        isDismissDragRef.current = false;

        const targetScale =
          scaleRef.current < 1.08
            ? MIN_SCALE
            : Math.min(MAX_SCALE, scaleRef.current);

        if (targetScale === MIN_SCALE) {
          animateTo(MIN_SCALE, 0, 0);
        } else {
          const clamped = clampOffset(txRef.current, tyRef.current, targetScale);
          animateTo(targetScale, clamped.tx, clamped.ty);
        }
      },
      onPanResponderTerminate: () => {
        isPinchingRef.current = false;
        isDismissDragRef.current = false;
        const targetScale = scaleRef.current < 1.08 ? MIN_SCALE : Math.min(MAX_SCALE, scaleRef.current);
        if (targetScale === MIN_SCALE) {
          animateTo(MIN_SCALE, 0, 0);
        } else {
          const clamped = clampOffset(txRef.current, tyRef.current, targetScale);
          animateTo(targetScale, clamped.tx, clamped.ty);
        }
      },
    })
  ).current;

  return (
    <View
      style={{ width, height, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' }}
      {...panResponder.panHandlers}
    >
      <Pressable onPress={handleTap} onLongPress={onLongPress} delayLongPress={420}>
        <Animated.View
          style={{
            width,
            height,
            transform: [
              { translateX: txAnim },
              { translateY: tyAnim },
              { scale: scaleAnim },
            ],
          }}
        >
          <Image
            source={{ uri, headers }}
            style={{ width, height }}
            contentFit="contain"
            cachePolicy="memory-disk"
            transition={120}
            onLoadStart={() => {
              setLoading(true);
              setHasError(false);
            }}
            onLoad={(event: ImageLoadEventData) => {
              const { width: natW, height: natH } = event.source;
              if (natW > 0 && natH > 0) {
                naturalSizeRef.current = { width: natW, height: natH };
              }
            }}
            onLoadEnd={() => setLoading(false)}
            onError={() => {
              setLoading(false);
              setHasError(true);
            }}
          />
        </Animated.View>
      </Pressable>

      {loading ? (
        <View style={styles.stateOverlay} pointerEvents="none">
          <ActivityIndicator size="large" color="#FFFFFF" />
        </View>
      ) : null}

      {hasError ? (
        <View style={styles.stateOverlay} pointerEvents="none">
          <Ionicons name="image-outline" size={40} color="rgba(255,255,255,0.65)" />
          <Text style={styles.errorHint}>图片加载失败，可点击下方「原图」查看</Text>
        </View>
      ) : null}
    </View>
  );
}

export function ImageViewerModal({
  visible,
  urls,
  initialIndex,
  refererUrl,
  onClose,
}: ImageViewerModalProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const pagerRef = useRef<FlatList<string>>(null);
  const backdropOpacity = useRef(new Animated.Value(1)).current;

  const safeInitialIndex = Math.max(0, Math.min(initialIndex, Math.max(urls.length - 1, 0)));
  const [index, setIndex] = useState(safeInitialIndex);
  const [zoomed, setZoomed] = useState(false);
  const [zoomToggleToken, setZoomToggleToken] = useState(0);
  const [saving, setSaving] = useState(false);
  const [measuredStageHeight, setMeasuredStageHeight] = useState(0);

  const imageHeaders = useMemo(
    () => (refererUrl ? { Referer: refererUrl } : undefined),
    [refererUrl]
  );

  useEffect(() => {
    const nextIdx = Math.max(0, Math.min(initialIndex, Math.max(urls.length - 1, 0)));
    setIndex(nextIdx);
    setZoomed(false);
    backdropOpacity.setValue(1);
    if (visible && urls.length > 0) {
      requestAnimationFrame(() => {
        pagerRef.current?.scrollToIndex({ index: nextIdx, animated: false });
      });
    }
  }, [backdropOpacity, initialIndex, urls, visible]);

  const currentUrl = urls[index] || '';
  const stageHeight = measuredStageHeight > 0 ? measuredStageHeight : Math.max(height - 160, 320);

  const jumpToIndex = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(nextIdx, urls.length - 1));
      setIndex(clamped);
      setZoomed(false);
      pagerRef.current?.scrollToIndex({ index: clamped, animated: true });
    },
    [urls.length]
  );

  const handleMomentumScrollEnd = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (width <= 0) return;
      const nextIdx = Math.round(e.nativeEvent.contentOffset.x / width);
      if (nextIdx >= 0 && nextIdx < urls.length && nextIdx !== index) {
        setIndex(nextIdx);
        setZoomed(false);
      }
    },
    [index, urls.length, width]
  );

  const handleCopyUrl = useCallback(async () => {
    if (!currentUrl) return;
    try {
      await Clipboard.setStringAsync(currentUrl);
      showToast('已复制图片链接');
    } catch {
      showToast('复制失败');
    }
  }, [currentUrl]);

  const handleShareUrl = useCallback(() => {
    if (!currentUrl) return;
    Share.share({
      title: '分享图片',
      message: Platform.OS === 'ios' ? '分享图片' : currentUrl,
      url: currentUrl,
    }).catch(() => {});
  }, [currentUrl]);

  const handleLongPressImage = useCallback(() => {
    if (!currentUrl) return;
    Alert.alert('图片操作', '选择要执行的操作', [
      { text: '保存到相册', onPress: () => handleSave() },
      { text: '复制图片链接', onPress: () => handleCopyUrl() },
      { text: '分享图片链接', onPress: () => handleShareUrl() },
      { text: '取消', style: 'cancel' },
    ]);
  }, [currentUrl, handleCopyUrl, handleShareUrl]);

  const handleSave = async () => {
    if (!currentUrl || saving) return;
    setSaving(true);
    let tempFile: File | null = null;
    try {
      const perm = await requestPermissionsAsync(true, ['photo']);
      if (!perm.granted) {
        Alert.alert('需要相册权限', '请在系统设置中允许「烧饼社区」保存图片到相册。');
        return;
      }

      const ext = guessExtension(currentUrl);
      tempFile = new File(Paths.cache, `lsb_img_${Date.now()}.${ext}`);
      const downloaded = await File.downloadFileAsync(currentUrl, tempFile, {
        idempotent: true,
        headers: imageHeaders,
      });

      await Asset.create(downloaded.uri);
      showToast('已保存到系统相册');
    } catch {
      Alert.alert('保存失败', '图片下载或写入相册失败，你也可以尝试在浏览器中打开保存。');
    } finally {
      try {
        if (tempFile?.exists) {
          tempFile.delete();
        }
      } catch {
        // ignore cleanup error
      }
      setSaving(false);
    }
  };

  if (!visible || !currentUrl) {
    return null;
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.container}>
        <Animated.View
          pointerEvents="none"
          style={[styles.backdrop, { opacity: backdropOpacity }]}
        />

        <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 12) }]}>
          <Text style={styles.counter}>
            {urls.length > 1 ? `${index + 1} / ${urls.length}` : '图片预览'}
            {zoomed ? ' · 双指缩放 / 双击还原' : ' · 下滑关闭 / 双指缩放'}
          </Text>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
            <Ionicons name="close" size={26} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <View
          style={styles.imageStage}
          onLayout={(e) => {
            const nextH = Math.floor(e.nativeEvent.layout.height);
            if (nextH > 0 && Math.abs(nextH - measuredStageHeight) > 1) {
              setMeasuredStageHeight(nextH);
            }
          }}
        >
          <FlatList
            ref={pagerRef}
            data={urls}
            keyExtractor={(item, i) => `${item}_${i}`}
            horizontal
            pagingEnabled
            scrollEnabled={!zoomed && urls.length > 1}
            showsHorizontalScrollIndicator={false}
            initialScrollIndex={safeInitialIndex}
            getItemLayout={(_, i) => ({
              length: width,
              offset: width * i,
              index: i,
            })}
            onMomentumScrollEnd={handleMomentumScrollEnd}
            renderItem={({ item, index: itemIdx }) => (
              <ZoomableSlide
                uri={item}
                headers={imageHeaders}
                width={width}
                height={stageHeight}
                isActive={itemIdx === index}
                zoomToggleToken={zoomToggleToken}
                backdropOpacity={backdropOpacity}
                onZoomStateChange={setZoomed}
                onClose={onClose}
                onLongPress={handleLongPressImage}
              />
            )}
          />

          {!zoomed && urls.length > 1 && index > 0 ? (
            <TouchableOpacity
              style={[styles.navArrow, styles.navLeft]}
              onPress={() => jumpToIndex(index - 1)}
            >
              <Ionicons name="chevron-back" size={26} color="#FFFFFF" />
            </TouchableOpacity>
          ) : null}

          {!zoomed && urls.length > 1 && index < urls.length - 1 ? (
            <TouchableOpacity
              style={[styles.navArrow, styles.navRight]}
              onPress={() => jumpToIndex(index + 1)}
            >
              <Ionicons name="chevron-forward" size={26} color="#FFFFFF" />
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => setZoomToggleToken((t) => t + 1)}
          >
            <Ionicons
              name={zoomed ? 'contract-outline' : 'expand-outline'}
              size={18}
              color="#FFFFFF"
            />
            <Text style={styles.actionText}>{zoomed ? '还原' : '放大'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            disabled={saving}
            onPress={handleSave}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="download-outline" size={18} color="#FFFFFF" />
            )}
            <Text style={styles.actionText}>{saving ? '保存中...' : '保存'}</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionBtn} onPress={handleCopyUrl}>
            <Ionicons name="copy-outline" size={18} color="#FFFFFF" />
            <Text style={styles.actionText}>复制</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionBtn} onPress={handleShareUrl}>
            <Ionicons name="share-social-outline" size={18} color="#FFFFFF" />
            <Text style={styles.actionText}>分享</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => Linking.openURL(currentUrl).catch(() => {})}
          >
            <Ionicons name="open-outline" size={18} color="#FFFFFF" />
            <Text style={styles.actionText}>原图</Text>
          </TouchableOpacity>
        </View>

        {visible ? <ToastHost palette={DARK_PALETTE} /> : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.95)',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  counter: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '600',
  },
  iconBtn: {
    padding: 6,
  },
  imageStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  errorHint: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 13,
  },
  navArrow: {
    position: 'absolute',
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  navLeft: {
    left: 14,
  },
  navRight: {
    right: 14,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingTop: 12,
    paddingHorizontal: 12,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderRadius: 999,
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
