import React, { useCallback, useEffect, useRef } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { FloatingBallSide } from '../storage/preferences';
import type { AppPalette } from '../theme/colors';

const BUTTON_SIZE = 42;
const EDGE_MARGIN = 12;
const IDLE_OPACITY = 0.52;
const IDLE_TUCK_OFFSET = 18;
const IDLE_DELAY_MS = 3200;
const DOUBLE_TAP_WINDOW_MS = 230;

interface FloatingMenuButtonProps {
  palette: AppPalette;
  hasUpdateBadge: boolean;
  hidden?: boolean;
  side: FloatingBallSide;
  yRatio: number;
  onPositionChange: (side: FloatingBallSide, yRatio: number) => void;
  onPress: () => void;
  onDoublePress?: () => void;
  onRestoreFromHidden?: () => void;
}

/**
 * 极简边缘半透明悬浮球：
 * - 支持自由拖动，松手自动吸附到屏幕左侧或右侧边缘并记住位置
 * - 静止片刻自动降低透明度并半缩进边缘减少阅读遮挡，触碰立即恢复
 * - 轻点打开设置面板，双击快速返回顶部
 */
export function FloatingMenuButton({
  palette,
  hasUpdateBadge,
  hidden = false,
  side,
  yRatio,
  onPositionChange,
  onPress,
  onDoublePress,
  onRestoreFromHidden,
}: FloatingMenuButtonProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const minY = insets.top + 64;
  const maxY = Math.max(minY + 40, height - insets.bottom - 132);
  const clampedRatio = Math.min(1, Math.max(0, Number.isFinite(yRatio) ? yRatio : 0.78));
  const targetX =
    side === 'left' ? EDGE_MARGIN : Math.max(EDGE_MARGIN, width - BUTTON_SIZE - EDGE_MARGIN);
  const targetY = minY + (maxY - minY) * clampedRatio;

  const boundsRef = useRef({ width, minY, maxY });
  boundsRef.current = { width, minY, maxY };

  const sideRef = useRef<FloatingBallSide>(side);
  sideRef.current = side;
  const posRef = useRef({ x: targetX, y: targetY });
  const dragStartRef = useRef({ x: targetX, y: targetY });
  const lastCommittedRef = useRef<{ side: FloatingBallSide; yRatio: number } | null>(null);
  const hasUpdateBadgeRef = useRef(hasUpdateBadge);
  hasUpdateBadgeRef.current = hasUpdateBadge;

  const pan = useRef(new Animated.ValueXY({ x: targetX, y: targetY })).current;
  const idleOpacity = useRef(new Animated.Value(1)).current;
  const idleTuckX = useRef(new Animated.Value(0)).current;
  const combinedTranslateX = useRef(Animated.add(pan.x, idleTuckX)).current;
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTapRef = useRef(0);
  const singleTapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;
  const onDoublePressRef = useRef(onDoublePress);
  onDoublePressRef.current = onDoublePress;
  const onPositionChangeRef = useRef(onPositionChange);
  onPositionChangeRef.current = onPositionChange;

  const scheduleIdleDim = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
    }
    if (hasUpdateBadgeRef.current) {
      Animated.parallel([
        Animated.timing(idleOpacity, {
          toValue: 1,
          duration: 120,
          useNativeDriver: true,
        }),
        Animated.spring(idleTuckX, {
          toValue: 0,
          useNativeDriver: true,
          friction: 7,
          tension: 80,
        }),
      ]).start();
      return;
    }
    idleTimerRef.current = setTimeout(() => {
      if (hasUpdateBadgeRef.current) return;
      const tuckDir = sideRef.current === 'left' ? -IDLE_TUCK_OFFSET : IDLE_TUCK_OFFSET;
      Animated.parallel([
        Animated.timing(idleOpacity, {
          toValue: IDLE_OPACITY,
          duration: 280,
          useNativeDriver: true,
        }),
        Animated.timing(idleTuckX, {
          toValue: tuckDir,
          duration: 280,
          useNativeDriver: true,
        }),
      ]).start();
    }, IDLE_DELAY_MS);
  }, [idleOpacity, idleTuckX]);

  const wakeUp = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
    }
    Animated.parallel([
      Animated.timing(idleOpacity, {
        toValue: 1,
        duration: 120,
        useNativeDriver: true,
      }),
      Animated.spring(idleTuckX, {
        toValue: 0,
        useNativeDriver: true,
        friction: 7,
        tension: 90,
      }),
    ]).start();
  }, [idleOpacity, idleTuckX]);

  useEffect(() => {
    scheduleIdleDim();
    return () => {
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
      }
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
      }
    };
  }, [hasUpdateBadge, scheduleIdleDim]);

  useEffect(() => {
    // 如果是自身拖动松手触发的 props 回流，跳过 setValue，避免打断正在执行的弹簧吸附动画
    const committed = lastCommittedRef.current;
    if (
      committed &&
      committed.side === side &&
      Math.abs(committed.yRatio - clampedRatio) < 0.0001
    ) {
      lastCommittedRef.current = null;
      return;
    }
    posRef.current = { x: targetX, y: targetY };
    pan.setValue({ x: targetX, y: targetY });
  }, [clampedRatio, pan, side, targetX, targetY]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        wakeUp();
        dragStartRef.current = { ...posRef.current };
      },
      onPanResponderMove: (_, gesture) => {
        const b = boundsRef.current;
        const nextX = Math.max(
          EDGE_MARGIN,
          Math.min(b.width - BUTTON_SIZE - EDGE_MARGIN, dragStartRef.current.x + gesture.dx)
        );
        const nextY = Math.max(
          b.minY,
          Math.min(b.maxY, dragStartRef.current.y + gesture.dy)
        );
        posRef.current = { x: nextX, y: nextY };
        pan.setValue({ x: nextX, y: nextY });
      },
      onPanResponderRelease: (_, gesture) => {
        const b = boundsRef.current;
        const moved = Math.hypot(gesture.dx, gesture.dy);
        scheduleIdleDim();
        if (moved < 6) {
          if (Platform.OS !== 'web') {
            Haptics.selectionAsync().catch(() => {});
          }
          if (!onDoublePressRef.current) {
            onPressRef.current();
            return;
          }
          const now = Date.now();
          if (now - lastTapRef.current < DOUBLE_TAP_WINDOW_MS) {
            if (singleTapTimerRef.current) {
              clearTimeout(singleTapTimerRef.current);
              singleTapTimerRef.current = null;
            }
            lastTapRef.current = 0;
            onDoublePressRef.current();
          } else {
            lastTapRef.current = now;
            if (singleTapTimerRef.current) {
              clearTimeout(singleTapTimerRef.current);
            }
            singleTapTimerRef.current = setTimeout(() => {
              singleTapTimerRef.current = null;
              onPressRef.current();
            }, DOUBLE_TAP_WINDOW_MS);
          }
          return;
        }
        const nextSide: FloatingBallSide =
          posRef.current.x + BUTTON_SIZE / 2 < b.width / 2 ? 'left' : 'right';
        const snapX =
          nextSide === 'left'
            ? EDGE_MARGIN
            : Math.max(EDGE_MARGIN, b.width - BUTTON_SIZE - EDGE_MARGIN);
        const snapY = Math.max(b.minY, Math.min(b.maxY, posRef.current.y));
        const span = Math.max(1, b.maxY - b.minY);
        const nextRatio = Math.min(1, Math.max(0, (snapY - b.minY) / span));

        sideRef.current = nextSide;
        posRef.current = { x: snapX, y: snapY };
        lastCommittedRef.current = { side: nextSide, yRatio: nextRatio };
        onPositionChangeRef.current(nextSide, nextRatio);
        Animated.spring(pan, {
          toValue: { x: snapX, y: snapY },
          useNativeDriver: true,
          friction: 7,
          tension: 70,
        }).start();
      },
    })
  ).current;

  if (hidden) {
    return (
      <Pressable
        onPress={() => {
          if (Platform.OS !== 'web') {
            Haptics.selectionAsync().catch(() => {});
          }
          onRestoreFromHidden?.();
        }}
        hitSlop={{ top: 14, bottom: 14, left: 12, right: 12 }}
        style={[
          styles.hiddenHandle,
          side === 'left' ? styles.hiddenHandleLeft : styles.hiddenHandleRight,
          {
            top: targetY,
            backgroundColor: palette.accent,
          },
        ]}
      />
    );
  }

  return (
    <Animated.View
      needsOffscreenAlphaCompositing
      style={[
        styles.wrapper,
        {
          opacity: idleOpacity,
          transform: [
            { translateX: combinedTranslateX },
            { translateY: pan.y },
          ],
        },
      ]}
      {...panResponder.panHandlers}
    >
      <View
        style={[
          styles.circle,
          {
            backgroundColor: palette.surface,
            borderColor: palette.border,
          },
        ]}
      >
        <Ionicons name="settings-outline" size={20} color={palette.accent} />
        {hasUpdateBadge ? (
          <View style={[styles.badgeDot, { backgroundColor: palette.danger }]} />
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    top: 0,
    zIndex: 30,
  },
  circle: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  badgeDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  hiddenHandle: {
    position: 'absolute',
    zIndex: 30,
    width: 6,
    height: 44,
    opacity: 0.45,
  },
  hiddenHandleLeft: {
    left: 0,
    borderTopRightRadius: 6,
    borderBottomRightRadius: 6,
  },
  hiddenHandleRight: {
    right: 0,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
  },
});
