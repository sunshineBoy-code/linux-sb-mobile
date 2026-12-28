import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { File, Paths } from 'expo-file-system';
import { Image } from 'expo-image';
import * as Linking from 'expo-linking';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { showToast } from './ToastHost';

interface ImageViewerModalProps {
  visible: boolean;
  urls: string[];
  initialIndex: number;
  refererUrl?: string;
  onClose: () => void;
}

function guessExtension(url: string): string {
  const clean = url.split('?')[0].split('#')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'png';
  if (clean.endsWith('.webp')) return 'webp';
  if (clean.endsWith('.gif')) return 'gif';
  return 'jpg';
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
  const lastTapRef = useRef(0);
  const pagerRef = useRef<FlatList<string>>(null);

  const safeInitialIndex = Math.max(0, Math.min(initialIndex, Math.max(urls.length - 1, 0)));
  const [index, setIndex] = useState(safeInitialIndex);
  const [zoomed, setZoomed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const nextIdx = Math.max(0, Math.min(initialIndex, Math.max(urls.length - 1, 0)));
    setIndex(nextIdx);
    setZoomed(false);
    if (visible && urls.length > 0) {
      requestAnimationFrame(() => {
        pagerRef.current?.scrollToIndex({ index: nextIdx, animated: false });
      });
    }
  }, [initialIndex, urls, visible]);

  const currentUrl = urls[index] || '';
  const stageHeight = Math.max(height - 160, 320);

  const handleImageTap = useCallback(() => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      setZoomed((z) => !z);
      lastTapRef.current = 0;
    } else {
      lastTapRef.current = now;
    }
  }, []);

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
        headers: refererUrl ? { Referer: refererUrl } : undefined,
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
        <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 12) }]}>
          <Text style={styles.counter}>
            {urls.length > 1 ? `${index + 1} / ${urls.length}` : '图片预览'}
            {zoomed ? ' · 已放大 (双击还原)' : ' · 双击放大'}
          </Text>
          <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
            <Ionicons name="close" size={26} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.imageStage}>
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
            renderItem={({ item, index: itemIdx }) => {
              const isCurrentZoomed = zoomed && itemIdx === index;
              return (
                <View style={{ width, height: stageHeight, justifyContent: 'center' }}>
                  <ScrollView
                    horizontal={isCurrentZoomed}
                    maximumZoomScale={3}
                    minimumZoomScale={1}
                    bouncesZoom
                    showsHorizontalScrollIndicator={false}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.zoomContent}
                  >
                    <ScrollView
                      scrollEnabled={isCurrentZoomed}
                      showsVerticalScrollIndicator={false}
                      contentContainerStyle={styles.zoomContent}
                    >
                      <Pressable onPress={handleImageTap}>
                        <Image
                          source={{ uri: item }}
                          style={{
                            width: isCurrentZoomed ? width * 2.2 : width,
                            height: isCurrentZoomed ? stageHeight * 2.2 : stageHeight,
                          }}
                          contentFit="contain"
                          cachePolicy="memory-disk"
                          transition={120}
                        />
                      </Pressable>
                    </ScrollView>
                  </ScrollView>
                </View>
              );
            }}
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
            onPress={() => setZoomed((z) => !z)}
          >
            <Ionicons
              name={zoomed ? 'contract-outline' : 'expand-outline'}
              size={19}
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
              <Ionicons name="download-outline" size={19} color="#FFFFFF" />
            )}
            <Text style={styles.actionText}>{saving ? '保存中...' : '保存相册'}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => Linking.openURL(currentUrl).catch(() => {})}
          >
            <Ionicons name="open-outline" size={19} color="#FFFFFF" />
            <Text style={styles.actionText}>原图</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  zoomContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
    gap: 10,
    paddingTop: 12,
    paddingHorizontal: 16,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  actionText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '600',
  },
});
