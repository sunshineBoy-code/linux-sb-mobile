import AsyncStorage from '@react-native-async-storage/async-storage';

export interface ReadingEntry {
  url: string;
  title: string;
  updatedAt: number;
}

export interface ReadingListState {
  history: ReadingEntry[];
  bookmarks: ReadingEntry[];
}

const HISTORY_KEY = 'linux_sb_mobile_history_v1';
const BOOKMARKS_KEY = 'linux_sb_mobile_bookmarks_v1';

const MAX_HISTORY_ITEMS = 25;
const MAX_BOOKMARK_ITEMS = 80;

export function normalizeTopicUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    u.hash = '';
    return u.toString();
  } catch {
    return rawUrl.split('#')[0];
  }
}

export function isTopicUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    return /^\/topic\/\d+/i.test(u.pathname);
  } catch {
    return /\/topic\/\d+/i.test(rawUrl);
  }
}

function sanitizeEntries(raw: unknown, max: number): ReadingEntry[] {
  if (!Array.isArray(raw)) return [];
  const result: ReadingEntry[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const url = typeof (item as ReadingEntry).url === 'string' ? (item as ReadingEntry).url.trim() : '';
    const title = typeof (item as ReadingEntry).title === 'string' ? (item as ReadingEntry).title.trim() : '';
    const updatedAt =
      typeof (item as ReadingEntry).updatedAt === 'number' && Number.isFinite((item as ReadingEntry).updatedAt)
        ? (item as ReadingEntry).updatedAt
        : Date.now();
    if (!url || seen.has(url)) continue;
    seen.add(url);
    result.push({ url, title: title || url, updatedAt });
    if (result.length >= max) break;
  }
  return result;
}

export async function loadReadingList(): Promise<ReadingListState> {
  try {
    const [rawHistory, rawBookmarks] = await Promise.all([
      AsyncStorage.getItem(HISTORY_KEY),
      AsyncStorage.getItem(BOOKMARKS_KEY),
    ]);
    return {
      history: rawHistory ? sanitizeEntries(JSON.parse(rawHistory), MAX_HISTORY_ITEMS) : [],
      bookmarks: rawBookmarks ? sanitizeEntries(JSON.parse(rawBookmarks), MAX_BOOKMARK_ITEMS) : [],
    };
  } catch {
    return { history: [], bookmarks: [] };
  }
}

export async function saveHistory(entries: ReadingEntry[]): Promise<void> {
  try {
    await AsyncStorage.setItem(
      HISTORY_KEY,
      JSON.stringify(entries.slice(0, MAX_HISTORY_ITEMS))
    );
  } catch {
    // ignore storage errors
  }
}

export async function saveBookmarks(entries: ReadingEntry[]): Promise<void> {
  try {
    await AsyncStorage.setItem(
      BOOKMARKS_KEY,
      JSON.stringify(entries.slice(0, MAX_BOOKMARK_ITEMS))
    );
  } catch {
    // ignore storage errors
  }
}

export function upsertHistory(
  current: ReadingEntry[],
  url: string,
  title: string
): ReadingEntry[] {
  const normalized = normalizeTopicUrl(url);
  const cleanTitle = title.replace(/\s*[-–—|]\s*烧饼社区.*$/i, '').trim() || normalized;
  const filtered = current.filter((item) => normalizeTopicUrl(item.url) !== normalized);
  return [
    { url: normalized, title: cleanTitle, updatedAt: Date.now() },
    ...filtered,
  ].slice(0, MAX_HISTORY_ITEMS);
}

export function toggleBookmarkEntry(
  current: ReadingEntry[],
  url: string,
  title: string
): { next: ReadingEntry[]; added: boolean } {
  const normalized = normalizeTopicUrl(url);
  const exists = current.some((item) => normalizeTopicUrl(item.url) === normalized);
  if (exists) {
    return {
      next: current.filter((item) => normalizeTopicUrl(item.url) !== normalized),
      added: false,
    };
  }
  const cleanTitle = title.replace(/\s*[-–—|]\s*烧饼社区.*$/i, '').trim() || normalized;
  return {
    next: [
      { url: normalized, title: cleanTitle, updatedAt: Date.now() },
      ...current,
    ].slice(0, MAX_BOOKMARK_ITEMS),
    added: true,
  };
}
