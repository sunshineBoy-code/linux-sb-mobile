import React, { useEffect, useRef } from 'react';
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
import type { AppPalette } from '../theme/colors';

const BUTTON_SIZE = 42;
const EDGE_MARGIN = 12;

interface FloatingMenuButtonProps {
  palette: AppPalette;
  hasUpdateBadge: boolean;
  onPress: () => void;
}

/**
 * 极简边缘半透明悬浮球：
 * - 支持自由拖动，松手自动吸附到屏幕左侧或右侧边缘
 * - 轻点打开设置与 PureSB 主题面板
 */
export function FloatingMenuButton({
  palette,
  hasUpdateBadge,
  onPress,
}: FloatingMenuButtonProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const minY = insets.top + 64;
  const maxY = Math.max(minY + 40, height - insets.bottom - 132);
  const initialX = Math.max(EDGE_MARGIN, width - BUTTON_SIZE - EDGE_MARGIN);
  const initialY = Math.min(maxY, Math.max(minY, height - insets.bottom - 156));

  const boundsRef = useRef({ width, minY, maxY });
  boundsRef.current = { width, minY, maxY };

  const posRef = useRef({ x: initialX, y: initialY });
  const dragStartRef = useRef({ x: initialX, y: initialY });
  const pan = useRef(new Animated.ValueXY({ x: initialX, y: initialY })).current;
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;

  useEffect(() => {
    const clampedX =
      posRef.current.x > width / 2
        ? Math.max(EDGE_MARGIN, width - BUTTON_SIZE - EDGE_MARGIN)
        : EDGE_MARGIN;
    const clampedY = Math.min(maxY, Math.max(minY, posRef.current.y));
    posRef.current = { x: clampedX, y: clampedY };
    pan.setValue({ x: clampedX, y: clampedY });
  }, [maxY, minY, pan, width]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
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
        if (moved < 6) {
          if (Platform.OS !== 'web') {
            Haptics.selectionAsync().catch(() => {});
          }
          onPressRef.current();
          return;
        }
        const snapX =
          posRef.current.x + BUTTON_SIZE / 2 < b.width / 2
            ? EDGE_MARGIN
            : Math.max(EDGE_MARGIN, b.width - BUTTON_SIZE - EDGE_MARGIN);
        const snapY = Math.max(b.minY, Math.min(b.maxY, posRef.current.y));
        posRef.current = { x: snapX, y: snapY };
        Animated.spring(pan, {
          toValue: { x: snapX, y: snapY },
          useNativeDriver: false,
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
              ? 'rgba(28, 28, 30, 0.78)'
              : 'rgba(255, 255, 255, 0.84)',
            borderColor: palette.border,
          },
        ]}
      >
        <Ionicons name="color-palette-outline" size={20} color={palette.accent} />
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
