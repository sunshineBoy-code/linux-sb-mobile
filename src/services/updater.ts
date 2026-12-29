import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { Directory, File, Paths, type DownloadTask } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';

export const GITHUB_REPO = 'sunshineBoy-code/linux-sb-mobile';
export const GITHUB_RELEASES_PAGE_URL = `https://github.com/${GITHUB_REPO}/releases`;
const GITHUB_MIRROR_PREFIX = 'https://gh-proxy.com/';

export function buildMirrorDownloadUrl(url: string): string {
  if (!url || !/^https:\/\/github\.com\//i.test(url)) {
    return url;
  }
  return `${GITHUB_MIRROR_PREFIX}${url}`;
}

export interface ReleaseInfo {
  version: string;
  tagName: string;
  title: string;
  changelog: string;
  publishedAt: string;
  htmlUrl: string;
  downloadUrl: string;
}

export interface UpdateCheckResult {
  hasUpdate: boolean;
  currentVersion: string;
  latestRelease: ReleaseInfo | null;
  error?: string;
}

/**
 * 本地内置更新日志（离线或尚未发布远程 Release 时兜底展示）
 */
export const LOCAL_CHANGELOG: ReleaseInfo[] = [
  {
    version: '0.0.8',
    tagName: 'v0.0.8',
    title: 'v0.0.8 — 代码块一键复制、草稿防丢、稍后再看、页内查找与大图双指缩放',
    changelog: [
      '- 帖子代码块右上角自动注入「一键复制」按钮，发帖/回帖输入框支持草稿自动暂存与恢复',
      '- 新增本地「稍后再看」收藏夹、最近浏览历史记录与长帖「页内查找」关键词高亮定位',
      '- 升级大图预览：双指自由捏合缩放（最高 3.5x）、放大平移、下滑渐隐关闭、长按快捷菜单与分享',
      '- 悬浮球静止自动半缩进贴边，支持自定义双击动作（回顶部/刷新/后退/关闭）与临时隐藏为边缘细条',
      '- 新增「保持屏幕常亮」开关与「站外链接弹窗确认」模式，设置快捷栏升级为 3×4 网格',
      '- 优化国内更新体验：识别 GitHub 限流提供 Releases 直达入口，APK 直连失败支持一键切换加速线路重试',
      '- 移除老旧 32 位 x86 架构，保留 arm64-v8a / armeabi-v7a / x86_64，兼顾瘦身与电脑模拟器兼容',
    ].join('\n'),
    publishedAt: '2026-12-29',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases`,
    downloadUrl: `https://github.com/${GITHUB_REPO}/releases`,
  },
  {
    version: '0.0.7',
    tagName: 'v0.0.7',
    title: 'v0.0.7 — 修复悬浮球白底与黑夜模式跳转回退，完善启动屏、导航栏融色与附件下载',
    changelog: [
      '- 修复网页内切换黑夜模式后点进帖子又变回日间模式的问题（新增网页 ↔ App 深浅色双向实时同步）',
      '- 修复 Android 悬浮球静止淡化时中间出现白色八边形及 Toast 阴影透底问题',
      '- 新增冷启动浅/深色自适应启动屏，消除深色模式冷启动闪白屏',
      '- 适配 Android 底部系统导航栏图标深浅色融色与发帖软键盘 resize 自适应布局',
      '- 新增站内常见附件下载链接自动转交系统浏览器下载，并扩展 /node/ 与 /tag/ Deep Link 路由',
      '- 显式递增 Android versionCode，规范后续覆盖升级体验',
    ].join('\n'),
    publishedAt: '2026-12-29',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases`,
    downloadUrl: `https://github.com/${GITHUB_REPO}/releases`,
  },
  {
    version: '0.0.6',
    tagName: 'v0.0.6',
    title: 'v0.0.6 — 交互体验全面打磨、字体缩放、复制链接与多项细节修复',
    changelog: [
      '- 修复大图保存与更新弹窗内的 Toast 提示被原生 Modal 遮挡的问题',
      '- 修复悬浮球拖动松手后吸附动画被打断的问题，并全面启用原生动画驱动提升跟手度',
      '- 修复 Android 更新弹窗缺少「忽略此版本」入口及冷启动 Deep Link 二次跳转竞态',
      '- 优化大图预览：附加防盗链 Referer 头、新增加载中与失败提示、支持单击关闭及复制图片链接',
      '- 设置面板新增「回首页」「复制链接」快捷操作、「网页字体大小（90%–120%）」调节与键盘避让、站点地址校验',
      '- 优化帖子图片点击拦截（放行带外链跳转的图片）、WebView 5xx 错误提示与 APK 原子下载复用',
    ].join('\n'),
    publishedAt: '2026-12-29',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases`,
    downloadUrl: `https://github.com/${GITHUB_REPO}/releases`,
  },
  {
    version: '0.0.5',
    tagName: 'v0.0.5',
    title: 'v0.0.5 — 稳定性优化、外链分流与一键分享',
    changelog: [
      '- 新增 WebView 渲染进程崩溃自动恢复，减少后台切回白屏问题',
      '- 优化外链分流：GitHub 仅保留 OAuth 登录路径在应用内打开，帖子中的 GitHub 仓库链接交由外部浏览器打开',
      '- 悬浮球升级为设置图标，支持记住停靠位置并在静止后自动淡化减少遮挡',
      '- 设置面板新增「分享」快捷操作，支持一键调用系统分享当前帖子链接',
      '- 大图保存相册时附加 Referer 防盗链头并在保存后自动清理临时缓存文件',
      '- 启动时自动清理旧版本残留 APK 缓存，并移除未使用的依赖包精简安装体积',
    ].join('\n'),
    publishedAt: '2026-12-28',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases`,
    downloadUrl: `https://github.com/${GITHUB_REPO}/releases`,
  },
  {
    version: '0.0.4',
    tagName: 'v0.0.4',
    title: 'v0.0.4 — 修复软件内更新安装报错并移除 PureSB 自定义主题',
    changelog: [
      '- 修复 Android 软件内更新唤起安装器时报 ExpoIntentLauncher.startActivity (ActivityAlreadyStartedException) 的问题',
      '- 优化软件内更新下载与调起安装阶段状态提示，防止重复唤起系统安装器',
      '- 暂时移除尚未完全适配移动端的 PureSB 自定义主题与 CSS 注入，恢复站点原汁原味排版与原生深浅色同步',
      '- 精简悬浮球设置抽屉并对齐站点原生浅/深色状态栏融色',
    ].join('\n'),
    publishedAt: '2026-12-28',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases`,
    downloadUrl: `https://github.com/${GITHUB_REPO}/releases`,
  },
  {
    version: '0.0.3',
    tagName: 'v0.0.3',
    title: 'v0.0.3 — 修复帖子作者信息与屏蔽设置弹窗遮挡，置顶软件内更新入口',
    changelog: [
      '- 修复 PureSB 浅色主题下未同步站点深浅色状态导致作者用户名隐身的问题',
      '- 修复帖子详情页作者行（.post-head）在窄屏下未折行导致「社区合伙人」等徽章右侧被裁切的问题',
      '- 修复 PureSB 主题下顶栏高 z-index 与毛玻璃层叠上下文导致「屏蔽设置」弹窗顶部与底部展示不全的问题',
      '- 将「软件内更新」入口置顶至悬浮球设置面板快捷操作下方，打开即自动检查更新并支持软件内下载安装',
    ].join('\n'),
    publishedAt: '2026-12-28',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases`,
    downloadUrl: `https://github.com/${GITHUB_REPO}/releases`,
  },
  {
    version: '0.0.2',
    tagName: 'v0.0.2',
    title: 'v0.0.2 — 沉浸全屏架构、边缘悬浮球与 7 套 PureSB 主题',
    changelog: [
      '- 改为方案 A 沉浸全屏布局：移除 App 原生顶栏与底栏，彻底消除双顶栏/双底栏与站内弹窗遮挡问题',
      '- 新增边缘半透明可拖动悬浮球，轻点打开极简设置与主题面板，松手自动贴靠屏幕边缘',
      '- 完整接入 7 套 PureSB 主题搭配：原生主题、Apple 极简、纸墨护眼、新粗野潮玩、莫兰迪 M3、极客暗黑、VS Code 终端，实时切换免刷新',
      '- 状态栏与底部安全区随当前主题自动融色，并修复帖子详情页作者徽章在窄屏下被裁切的问题',
      '- 精简设置抽屉，去除冗余开关，保留最常用的快捷操作、主题切换、深浅色与软件内更新',
    ].join('\n'),
    publishedAt: '2026-12-28',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases`,
    downloadUrl: `https://github.com/${GITHUB_REPO}/releases`,
  },
  {
    version: '0.0.1',
    tagName: 'v0.0.1',
    title: 'v0.0.1 — 烧饼社区移动端首个 WebView 增强版',
    changelog: [
      '- 采用系统原生 WebView 增强架构，使用真实浏览器内核与 UA，彻底规避 Cloudflare 520 / 风控拦截',
      '- 内置「烧饼主题 (PureSB)」首帧前注入美化，支持 4 套视觉风格（苹果 / 纸墨 / 极简 / 莫兰迪）与深浅色实时同步',
      '- 原生顶栏、底部 5 Tab 社区导航与零额外请求的未读红点实时同步',
      '- 原生大图浏览器：支持手势滑切、双击放大、expo-image 缓存与一键保存相册',
      '- 支持 Android 软件内带进度条下载 APK 与固定正式签名覆盖安装',
      '- 支持系统级 Deep Link（linux.sb/topic、linux.sb/user 与 linuxsb://）直接跳转',
    ].join('\n'),
    publishedAt: '2026-12-28',
    htmlUrl: `https://github.com/${GITHUB_REPO}/releases`,
    downloadUrl: `https://github.com/${GITHUB_REPO}/releases`,
  },
];

export function getCurrentVersion(): string {
  return Constants.expoConfig?.version || '0.0.8';
}

/**
 * 启动时清理缓存目录中已安装或更旧版本的残留 APK 文件
 */
export function cleanupOldCachedApks(): void {
  if (Platform.OS !== 'android') return;
  try {
    const currentVersion = getCurrentVersion();
    const cacheDir = new Directory(Paths.cache);
    const entries = cacheDir.list();
    for (const entry of entries) {
      if (!(entry instanceof File)) continue;
      if (/^linux-sb-.+\.apk\.part$/i.test(entry.name)) {
        try {
          entry.delete();
        } catch {
          // ignore
        }
        continue;
      }
      const match = entry.name.match(/^linux-sb-(.+)\.apk$/i);
      if (!match) continue;
      const cachedVer = match[1].replace(/_/g, '.');
      if (compareSemver(cachedVer, currentVersion) <= 0) {
        try {
          entry.delete();
        } catch {
          // ignore
        }
      }
    }
  } catch {
    // ignore
  }
}

export function normalizeVersion(v: string): string {
  return v.trim().replace(/^v/i, '');
}

/**
 * 比较语义化版本号：返回 1 (a > b), -1 (a < b), 0 (a === b)
 */
export function compareSemver(a: string, b: string): number {
  const pa = normalizeVersion(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = normalizeVersion(b).split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

interface GithubReleaseAsset {
  name?: string;
  browser_download_url?: string;
}

interface GithubReleaseResponse {
  tag_name?: string;
  name?: string;
  body?: string;
  published_at?: string;
  html_url?: string;
  assets?: GithubReleaseAsset[];
}

function mapGithubRelease(data: GithubReleaseResponse): ReleaseInfo {
  const tagName = data.tag_name || 'v1.0.0';
  const version = normalizeVersion(tagName);
  const assets = Array.isArray(data.assets) ? data.assets : [];

  const targetExt = Platform.OS === 'ios' ? '.ipa' : '.apk';
  const matchedAsset = assets.find((a) =>
    (a.name || '').toLowerCase().endsWith(targetExt)
  );

  const dateStr = data.published_at ? data.published_at.slice(0, 10) : '';

  return {
    version,
    tagName,
    title: data.name || tagName,
    changelog: (data.body || '').trim() || '包含常规体验优化与问题修复。',
    publishedAt: dateStr,
    htmlUrl: data.html_url || `https://github.com/${GITHUB_REPO}/releases`,
    downloadUrl:
      matchedAsset?.browser_download_url ||
      data.html_url ||
      `https://github.com/${GITHUB_REPO}/releases`,
  };
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'linux-sb-mobile',
      },
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function checkForUpdates(): Promise<UpdateCheckResult> {
  const currentVersion = getCurrentVersion();
  try {
    const res = await fetchWithTimeout(
      `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`
    );

    if (res.status === 404) {
      // 仓库尚无正式 Release
      return {
        hasUpdate: false,
        currentVersion,
        latestRelease: LOCAL_CHANGELOG[0] ?? null,
      };
    }

    if (res.status === 403 || res.status === 429) {
      const remaining = res.headers.get('x-ratelimit-remaining');
      const isRateLimit = res.status === 429 || remaining === '0';
      return {
        hasUpdate: false,
        currentVersion,
        latestRelease: null,
        error: isRateLimit
          ? 'GitHub API 触发匿名频率限制，可点击下方直接访问 Releases 页面查看。'
          : `检查更新失败（HTTP ${res.status}）`,
      };
    }

    if (!res.ok) {
      return {
        hasUpdate: false,
        currentVersion,
        latestRelease: null,
        error: `检查更新失败（HTTP ${res.status}）`,
      };
    }

    const data = (await res.json()) as GithubReleaseResponse;
    const latestRelease = mapGithubRelease(data);
    const hasUpdate = compareSemver(latestRelease.version, currentVersion) > 0;

    return {
      hasUpdate,
      currentVersion,
      latestRelease,
    };
  } catch {
    return {
      hasUpdate: false,
      currentVersion,
      latestRelease: null,
      error: '无法连接 GitHub 检查更新，请检查网络环境。',
    };
  }
}

export interface ApkDownloadProgress {
  progress: number;
  bytesWritten: number;
  totalBytes: number;
  stage?: 'downloading' | 'installing';
}

export interface ApkDownloadHandle {
  promise: Promise<void>;
  cancel: () => void;
}

// 防止重复调用 IntentLauncher.startActivityAsync 触发 ActivityAlreadyStartedException
let installerInFlight = false;

/**
 * Android 应用内下载 APK 并直接唤起系统安装器（需固定签名证书以支持覆盖安装）
 */
export function startInAppApkUpdate(
  downloadUrl: string,
  version: string,
  onProgress?: (info: ApkDownloadProgress) => void,
  options?: { useMirror?: boolean }
): ApkDownloadHandle {
  let task: DownloadTask | null = null;
  let cancelled = false;

  const actualUrl = options?.useMirror
    ? buildMirrorDownloadUrl(downloadUrl)
    : downloadUrl;

  const promise = (async () => {
    if (Platform.OS !== 'android') {
      throw new Error('仅 Android 支持应用内安装 APK');
    }

    if (installerInFlight) {
      throw new Error('系统安装界面已在运行中，请先完成或关闭当前安装页面');
    }

    const safeVer = normalizeVersion(version).replace(/[^0-9A-Za-z._-]/g, '_') || 'latest';
    const targetFile = new File(Paths.cache, `linux-sb-${safeVer}.apk`);
    const partFile = new File(Paths.cache, `linux-sb-${safeVer}.apk.part`);

    const cleanupPartFile = () => {
      try {
        if (partFile.exists) {
          partFile.delete();
        }
      } catch {
        // ignore
      }
    };

    // 若同版本已完成下载并重命名为正式 APK，则直接复用免重复下载
    let readyFile = targetFile;
    if (!targetFile.exists || targetFile.size <= 0) {
      cleanupPartFile();
      task = File.createDownloadTask(actualUrl, partFile, {
        onProgress: ({ bytesWritten, totalBytes }) => {
          if (cancelled) return;
          const progress =
            totalBytes > 0 ? Math.min(1, Math.max(0, bytesWritten / totalBytes)) : 0;
          onProgress?.({ progress, bytesWritten, totalBytes, stage: 'downloading' });
        },
      });

      let downloaded: File | null = null;
      try {
        downloaded = await task.downloadAsync();
      } catch (err) {
        cleanupPartFile();
        throw err;
      }

      if (cancelled || !downloaded || !partFile.exists) {
        cleanupPartFile();
        throw new Error('下载已取消');
      }

      if (targetFile.exists) {
        targetFile.delete();
      }
      partFile.move(targetFile);
      readyFile = targetFile;
    }

    onProgress?.({
      progress: 1,
      bytesWritten: readyFile.size,
      totalBytes: readyFile.size,
      stage: 'installing',
    });

    // 仅传递 FLAG_GRANT_READ_URI_PERMISSION (0x00000001)。
    // 不可附加 FLAG_ACTIVITY_NEW_TASK (0x10000000)，因为 Expo IntentLauncher 底层使用
    // startActivityForResult；附带 NEW_TASK 会导致系统安装器脱离当前任务栈，
    // onActivityResult 无法正常回调，从而使后续调用一直报 ActivityAlreadyStartedException。
    installerInFlight = true;
    try {
      await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
        data: readyFile.contentUri,
        type: 'application/vnd.android.package-archive',
        flags: 0x00000001,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/already started/i.test(msg)) {
        throw new Error('系统安装界面仍在后台运行，请先关闭安装页面');
      }
      throw err;
    } finally {
      installerInFlight = false;
    }
  })();

  return {
    promise,
    cancel: () => {
      cancelled = true;
      try {
        task?.cancel();
      } catch {
        // ignore
      }
    },
  };
}

export async function fetchReleaseHistory(): Promise<ReleaseInfo[]> {
  try {
    const res = await fetchWithTimeout(
      `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=10`
    );
    if (!res.ok) {
      return LOCAL_CHANGELOG;
    }
    const list = (await res.json()) as GithubReleaseResponse[];
    if (!Array.isArray(list) || list.length === 0) {
      return LOCAL_CHANGELOG;
    }
    return list.map(mapGithubRelease);
  } catch {
    return LOCAL_CHANGELOG;
  }
}
