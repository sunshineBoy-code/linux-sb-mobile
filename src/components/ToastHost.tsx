import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AppPalette } from '../theme/colors';

type ToastListener = (message: string, durationMs: number) => void;

// 维护已挂载的 ToastHost 栈：始终由最顶层挂载的 Host（例如当前打开的 Modal 内 Host）展示，
// 避免原生 Modal 窗口遮挡主界面上的 Toast 提示。
const hostStack: ToastListener[] = [];

/**
 * 跨平台轻提示（Android & iOS 一致体验）
 */
export function showToast(message: string, durationMs = 2000): void {
  const text = message.trim();
  if (!text) return;
  const activeHost = hostStack[hostStack.length - 1];
  if (activeHost) {
    activeHost(text, durationMs);
  }
}

interface ToastHostProps {
  palette: AppPalette;
}

export function ToastHost({ palette }: ToastHostProps) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleToast: ToastListener = (msg, durationMs) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      setMessage(msg);
      Animated.timing(opacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }).start();

      timerRef.current = setTimeout(() => {
        Animated.timing(opacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) setMessage(null);
        });
      }, durationMs);
    };

    hostStack.push(handleToast);
    return () => {
      const idx = hostStack.lastIndexOf(handleToast);
      if (idx !== -1) {
        hostStack.splice(idx, 1);
      }
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [opacity]);

  if (!message) return null;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.wrapper,
        { bottom: Math.max(insets.bottom + 76, 86) },
      ]}
    >
      <Animated.View
        style={[
          styles.pill,
          {
            opacity,
            backgroundColor: palette.isDark
              ? 'rgba(44, 44, 46, 0.94)'
              : 'rgba(28, 28, 30, 0.88)',
          },
        ]}
      >
        <Text style={styles.text} numberOfLines={2}>
          {message}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
    zIndex: 9999,
  },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    maxWidth: '92%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  text: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '600',
    textAlign: 'center',
  },
});
