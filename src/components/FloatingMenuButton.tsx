import React, { useCallback, useEffect, useRef } from 'react';
import {
  Animated,
  PanResponder,
  Platform,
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
const IDLE_OPACITY = 0.48;
const IDLE_DELAY_MS = 3200;

interface FloatingMenuButtonProps {
  palette: AppPalette;
  hasUpdateBadge: boolean;
  side: FloatingBallSide;
  yRatio: number;
  onPositionChange: (side: FloatingBallSide, yRatio: number) => void;
  onPress: () => void;
}

/**
 * 极简边缘半透明悬浮球：
 * - 支持自由拖动，松手自动吸附到屏幕左侧或右侧边缘并记住位置
 * - 静止片刻自动降低透明度减少阅读遮挡，触碰立即恢复
 * - 轻点打开设置面板
 */
export function FloatingMenuButton({
  palette,
  hasUpdateBadge,
  side,
  yRatio,
  onPositionChange,
  onPress,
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

  const posRef = useRef({ x: targetX, y: targetY });
  const dragStartRef = useRef({ x: targetX, y: targetY });
  const lastCommittedRef = useRef<{ side: FloatingBallSide; yRatio: number } | null>(null);
  const hasUpdateBadgeRef = useRef(hasUpdateBadge);
  hasUpdateBadgeRef.current = hasUpdateBadge;

  const pan = useRef(new Animated.ValueXY({ x: targetX, y: targetY })).current;
  const idleOpacity = useRef(new Animated.Value(1)).current;
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;
  const onPositionChangeRef = useRef(onPositionChange);
  onPositionChangeRef.current = onPositionChange;

  const scheduleIdleDim = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
    }
    if (hasUpdateBadgeRef.current) {
      Animated.timing(idleOpacity, {
        toValue: 1,
        duration: 120,
        useNativeDriver: true,
      }).start();
      return;
    }
    idleTimerRef.current = setTimeout(() => {
      if (hasUpdateBadgeRef.current) return;
      Animated.timing(idleOpacity, {
        toValue: IDLE_OPACITY,
        duration: 280,
        useNativeDriver: true,
      }).start();
    }, IDLE_DELAY_MS);
  }, [idleOpacity]);

  const wakeUp = useCallback(() => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
    }
    Animated.timing(idleOpacity, {
      toValue: 1,
      duration: 120,
      useNativeDriver: true,
    }).start();
  }, [idleOpacity]);

  useEffect(() => {
    scheduleIdleDim();
    return () => {
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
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
          onPressRef.current();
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

  return (
    <Animated.View
      style={[
        styles.wrapper,
        {
          opacity: idleOpacity,
          transform: pan.getTranslateTransform(),
        },
      ]}
      {...panResponder.panHandlers}
    >
      <View
        style={[
          styles.circle,
          {
            backgroundColor: palette.isDark
              ? 'rgba(28, 28, 30, 0.80)'
              : 'rgba(255, 255, 255, 0.86)',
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
    elevation: 5,
  },
  badgeDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
