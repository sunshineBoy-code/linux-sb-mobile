import React from 'react';
import { Image, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import type { AppPalette } from '../theme/colors';

const APP_LOGO = require('../../assets/icon.png');

interface TopBarProps {
  palette: AppPalette;
  title: string;
  canGoBack: boolean;
  isLoading: boolean;
  hasUpdateBadge: boolean;
  onGoBack: () => void;
  onTitlePress: () => void;
  onReloadOrStop: () => void;
  onOpenSettings: () => void;
}

export function TopBar({
  palette,
  title,
  canGoBack,
  isLoading,
  hasUpdateBadge,
  onGoBack,
  onTitlePress,
  onReloadOrStop,
  onOpenSettings,
}: TopBarProps) {
  const trigger = (action: () => void) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    action();
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: palette.surface,
          borderBottomColor: palette.border,
        },
      ]}
    >
      <View style={styles.leftSlot}>
        {canGoBack ? (
          <TouchableOpacity
            accessibilityLabel="返回上一页"
            onPress={() => trigger(onGoBack)}
            style={styles.iconBtn}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="chevron-back" size={23} color={palette.text} />
          </TouchableOpacity>
        ) : (
          <View style={styles.brandBadge}>
            <Image source={APP_LOGO} style={styles.brandLogo} />
          </View>
        )}
      </View>

      <TouchableOpacity
        style={styles.titleWrap}
        activeOpacity={0.7}
        onPress={() => trigger(onTitlePress)}
      >
        <Text style={[styles.title, { color: palette.text }]} numberOfLines={1}>
          {title || '烧饼社区'}
        </Text>
      </TouchableOpacity>

      <View style={styles.rightSlot}>
        <TouchableOpacity
          accessibilityLabel={isLoading ? '停止加载' : '刷新'}
          onPress={() => trigger(onReloadOrStop)}
          style={styles.iconBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons
            name={isLoading ? 'close' : 'refresh'}
            size={20}
            color={palette.text}
          />
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityLabel="设置与主题"
          onPress={() => trigger(onOpenSettings)}
          style={styles.iconBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="settings-outline" size={20} color={palette.text} />
          {hasUpdateBadge ? (
            <View style={[styles.updateDot, { backgroundColor: palette.danger }]} />
          ) : null}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  leftSlot: {
    width: 68,
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandBadge: {
    paddingLeft: 4,
  },
  brandLogo: {
    width: 24,
    height: 24,
    borderRadius: 6,
  },
  titleWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  title: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  rightSlot: {
    width: 68,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
  },
  iconBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  updateDot: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
});
