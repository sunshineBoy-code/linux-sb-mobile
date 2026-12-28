import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AppPalette } from '../theme/colors';

export type CommunityTab = 'home' | 'search' | 'newPost' | 'notifications' | 'profile';

interface BottomBarProps {
  palette: AppPalette;
  activeTab: CommunityTab;
  unreadCount: number;
  onSelectTab: (tab: CommunityTab) => void;
}

export function BottomBar({
  palette,
  activeTab,
  unreadCount,
  onSelectTab,
}: BottomBarProps) {
  const insets = useSafeAreaInsets();

  const handlePress = (tab: CommunityTab) => {
    if (Platform.OS !== 'web') {
      Haptics.selectionAsync().catch(() => {});
    }
    onSelectTab(tab);
  };

  const renderTab = (
    tab: CommunityTab,
    label: string,
    icon: keyof typeof Ionicons.glyphMap,
    activeIcon: keyof typeof Ionicons.glyphMap,
    badgeCount = 0
  ) => {
    const active = activeTab === tab;
    const color = active ? palette.accent : palette.textMuted;
    return (
      <TouchableOpacity
        key={tab}
        accessibilityLabel={label}
        onPress={() => handlePress(tab)}
        style={styles.tabItem}
        activeOpacity={0.7}
      >
        <View style={styles.iconWrap}>
          <Ionicons name={active ? activeIcon : icon} size={22} color={color} />
          {badgeCount > 0 ? (
            <View style={[styles.badge, { backgroundColor: palette.danger }]}>
              <Text style={styles.badgeText}>
                {badgeCount > 99 ? '99+' : String(badgeCount)}
              </Text>
            </View>
          ) : null}
        </View>
        <Text style={[styles.label, { color }]}>{label}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: palette.surface,
          borderTopColor: palette.border,
          paddingBottom: Math.max(insets.bottom, 6),
        },
      ]}
    >
      {renderTab('home', '首页', 'home-outline', 'home')}
      {renderTab('search', '搜索', 'search-outline', 'search')}

      <TouchableOpacity
        accessibilityLabel="发帖"
        onPress={() => handlePress('newPost')}
        style={styles.postWrap}
        activeOpacity={0.85}
      >
        <View style={[styles.postBtn, { backgroundColor: palette.accent }]}>
          <Ionicons name="add" size={24} color="#FFFFFF" />
        </View>
      </TouchableOpacity>

      {renderTab(
        'notifications',
        '通知',
        'notifications-outline',
        'notifications',
        unreadCount
      )}
      {renderTab('profile', '我的', 'person-outline', 'person')}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
    paddingHorizontal: 4,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 2,
  },
  iconWrap: {
    position: 'relative',
  },
  label: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  postWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postBtn: {
    width: 44,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '700',
  },
});
