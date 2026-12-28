import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { AppPalette } from '../theme/colors';

interface ErrorViewProps {
  palette: AppPalette;
  message: string;
  currentUrl: string;
  onRetry: () => void;
  onOpenExternal: () => void;
}

export function ErrorView({
  palette,
  message,
  currentUrl,
  onRetry,
  onOpenExternal,
}: ErrorViewProps) {
  return (
    <View style={[styles.container, { backgroundColor: palette.background }]}>
      <Ionicons name="cloud-offline-outline" size={56} color={palette.textMuted} />
      <Text style={[styles.title, { color: palette.text }]}>页面加载失败</Text>
      <Text style={[styles.subtitle, { color: palette.textMuted }]}>
        {message || '请检查网络连接，或确认当前网络可正常访问该站点。'}
      </Text>
      <Text style={[styles.url, { color: palette.textMuted }]} numberOfLines={2}>
        {currentUrl}
      </Text>

      <View style={styles.actions}>
        <TouchableOpacity
          onPress={onRetry}
          style={[styles.primaryButton, { backgroundColor: palette.accent }]}
        >
          <Ionicons name="refresh" size={18} color="#FFFFFF" />
          <Text style={styles.primaryButtonText}>重新加载</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onOpenExternal}
          style={[
            styles.secondaryButton,
            { borderColor: palette.border, backgroundColor: palette.surface },
          ]}
        >
          <Ionicons name="open-outline" size={18} color={palette.text} />
          <Text style={[styles.secondaryButtonText, { color: palette.text }]}>
            系统浏览器打开
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    zIndex: 10,
  },
  title: {
    fontSize: 19,
    fontWeight: '600',
    marginTop: 14,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  url: {
    fontSize: 12,
    marginTop: 10,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '500',
  },
});
