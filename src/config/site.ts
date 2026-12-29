export const DEFAULT_BASE_URL = 'https://linux.sb';

/**
 * 保持在 App 内 WebView 打开的域名白名单（含社区关联域名、常见认证与风控域名）
 */
export const INTERNAL_HOST_PATTERNS: RegExp[] = [
  /(^|\.)linux\.sb$/i,
  /(^|\.)sb\.sb$/i,
  /(^|\.)u\.sb$/i,
  /(^|\.)lz\.sb$/i,
  // Cloudflare / Turnstile / 常见人机验证与 OAuth 登录域名
  /(^|\.)cloudflare\.com$/i,
  /(^|\.)challenges\.cloudflare\.com$/i,
  /(^|\.)hcaptcha\.com$/i,
  /(^|\.)recaptcha\.net$/i,
  /(^|\.)gstatic\.com$/i,
  /(^|\.)accounts\.google\.com$/i,
];

const GITHUB_OAUTH_PATH_PATTERN = /^\/(login|sessions?|oauth)\b/i;

const DOWNLOADABLE_EXT_PATTERN =
  /\.(zip|rar|7z|tar|gz|tgz|bz2|xz|pdf|apk|ipa|dmg|exe|msi|deb|rpm|doc|docx|xls|xlsx|ppt|pptx|csv|epub)$/i;

export function isDownloadableAttachmentUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return DOWNLOADABLE_EXT_PATTERN.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function extractHostname(url: string): string | null {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function isInternalUrl(url: string, baseUrl: string = DEFAULT_BASE_URL): boolean {
  if (!url || url.startsWith('about:') || url.startsWith('blob:') || url.startsWith('data:')) {
    return true;
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  const hostname = parsed.hostname.toLowerCase();

  const baseHost = extractHostname(baseUrl);
  if (baseHost && (hostname === baseHost || hostname.endsWith(`.${baseHost}`))) {
    return true;
  }

  // GitHub 仅放行 OAuth 登录相关路径在应用内打开，其余仓库/Issue 链接交由外部浏览器
  if (hostname === 'github.com' || hostname.endsWith('.github.com')) {
    return GITHUB_OAUTH_PATH_PATTERN.test(parsed.pathname);
  }

  return INTERNAL_HOST_PATTERNS.some((pattern) => pattern.test(hostname));
}

export function parseSiteUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return DEFAULT_BASE_URL;
  }
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    return parsed.origin + (parsed.pathname === '/' ? '' : parsed.pathname);
  } catch {
    return null;
  }
}

export function normalizeSiteUrl(input: string): string {
  return parseSiteUrl(input) ?? DEFAULT_BASE_URL;
}
