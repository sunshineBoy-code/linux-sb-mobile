import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ReadingEntry } from '../storage/readingList';
import type { AppPalette } from '../theme/colors';

export type ReadingTab = 'bookmarks' | 'history';

interface ReadingListModalProps {
  visible: boolean;
  initialTab: ReadingTab;
  palette: AppPalette;
  bookmarks: ReadingEntry[];
  history: ReadingEntry[];
  onClose: () => void;
  onSelectUrl: (url: string) => void;
  onRemoveBookmark: (url: string) => void;
  onClearHistory: () => void;
}

function formatRelativeTime(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return '刚刚';
  if (mins < 60) return `${mins} 分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} 天前`;
  const d = new Date(ts);
  return `${d.getMonth() + 1}-${d.getDate()}`;
}

export function ReadingListModal({
  visible,
  initialTab,
  palette,
  bookmarks,
  history,
  onClose,
  onSelectUrl,
  onRemoveBookmark,
  onClearHistory,
}: ReadingListModalProps) {
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<ReadingTab>(initialTab);

  useEffect(() => {
    if (visible) {
      setTab(initialTab);
    }
  }, [initialTab, visible]);

  const data = tab === 'bookmarks' ? bookmarks : history;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: palette.surfaceElevated,
              paddingBottom: Math.max(insets.bottom, 16),
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: palette.border }]} />

          <View style={styles.header}>
            <Text style={[styles.title, { color: palette.text }]}>阅读记录</Text>
            <View style={styles.headerActions}>
              {tab === 'history' && history.length > 0 ? (
                <TouchableOpacity onPress={onClearHistory} style={styles.clearBtn}>
                  <Text style={[styles.clearBtnText, { color: palette.danger }]}>清空</Text>
                </TouchableOpacity>
              ) : null}
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <Ionicons name="close" size={22} color={palette.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          <View style={[styles.tabRow, { backgroundColor: palette.surfaceSecondary }]}>
            <TouchableOpacity
              style={[
                styles.tabItem,
                tab === 'bookmarks' && { backgroundColor: palette.accent },
              ]}
              onPress={() => setTab('bookmarks')}
            >
              <Ionicons
                name="bookmark-outline"
                size={15}
                color={tab === 'bookmarks' ? '#FFFFFF' : palette.text}
              />
              <Text
                style={[
                  styles.tabText,
                  { color: tab === 'bookmarks' ? '#FFFFFF' : palette.text },
                ]}
              >
                稍后再看 ({bookmarks.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.tabItem,
                tab === 'history' && { backgroundColor: palette.accent },
              ]}
              onPress={() => setTab('history')}
            >
              <Ionicons
                name="time-outline"
                size={15}
                color={tab === 'history' ? '#FFFFFF' : palette.text}
              />
              <Text
                style={[
                  styles.tabText,
                  { color: tab === 'history' ? '#FFFFFF' : palette.text },
                ]}
              >
                最近浏览 ({history.length})
              </Text>
            </TouchableOpacity>
          </View>

          {data.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons
                name={tab === 'bookmarks' ? 'bookmark-outline' : 'time-outline'}
                size={34}
                color={palette.textMuted}
              />
              <Text style={[styles.emptyTitle, { color: palette.textMuted }]}>
                {tab === 'bookmarks'
                  ? '暂无「稍后再看」收藏'
                  : '暂无最近浏览的帖子'}
              </Text>
              <Text style={[styles.emptySub, { color: palette.textMuted }]}>
                {tab === 'bookmarks'
                  ? '在悬浮球设置面板点击「收藏」即可保存当前页面'
                  : '打开社区帖子后将自动记录在此处'}
              </Text>
            </View>
          ) : (
            <FlatList
              data={data}
              keyExtractor={(item) => `${tab}_${item.url}`}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.listContent}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[
                    styles.itemRow,
                    {
                      backgroundColor: palette.surfaceSecondary,
                      borderColor: palette.border,
                    },
                  ]}
                  onPress={() => {
                    onClose();
                    onSelectUrl(item.url);
                  }}
                >
                  <View style={styles.itemText}>
                    <Text
                      style={[styles.itemTitle, { color: palette.text }]}
                      numberOfLines={2}
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={[styles.itemMeta, { color: palette.textMuted }]}
                      numberOfLines={1}
                    >
                      {formatRelativeTime(item.updatedAt)} · {item.url.replace(/^https?:\/\//i, '')}
                    </Text>
                  </View>
                  {tab === 'bookmarks' ? (
                    <TouchableOpacity
                      onPress={() => onRemoveBookmark(item.url)}
                      style={styles.removeBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons name="trash-outline" size={17} color={palette.textMuted} />
                    </TouchableOpacity>
                  ) : (
                    <Ionicons name="chevron-forward" size={17} color={palette.textMuted} />
                  )}
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingTop: 10,
    height: '72%',
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  clearBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  clearBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  closeBtn: {
    padding: 4,
  },
  tabRow: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 4,
    marginBottom: 12,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    borderRadius: 8,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
  },
  listContent: {
    gap: 8,
    paddingBottom: 12,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  itemText: {
    flex: 1,
    marginRight: 10,
  },
  itemTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 19,
  },
  itemMeta: {
    fontSize: 11.5,
    marginTop: 4,
  },
  removeBtn: {
    padding: 4,
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingBottom: 40,
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginTop: 4,
  },
  emptySub: {
    fontSize: 12,
    textAlign: 'center',
  },
});
