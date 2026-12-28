import { PURE_SB_CSS } from './pureSbCss';
import type { FontScale, PureSbStyle } from '../storage/preferences';

export interface InjectedScriptOptions {
  isDark: boolean;
  enablePureSbTheme: boolean;
  pureSbStyle: PureSbStyle;
  hidePromo: boolean;
  fontScale: FontScale;
  enableEnhancements: boolean;
  forceWebDark: boolean;
}

const FONT_SCALE_MAP: Record<FontScale, string> = {
  small: '93%',
  normal: '100%',
  large: '112%',
};

function buildCombinedCss(options: InjectedScriptOptions): string {
  const {
    enablePureSbTheme,
    hidePromo,
    fontScale,
    enableEnhancements,
    forceWebDark,
  } = options;

  const fontSizePercent = FONT_SCALE_MAP[fontScale] || '100%';

  const mobileBaseCss = enableEnhancements
    ? `
      html {
        font-size: ${fontSizePercent} !important;
      }
      html, body {
        max-width: 100vw !important;
        overflow-x: hidden !important;
        -webkit-text-size-adjust: 100% !important;
        -webkit-tap-highlight-color: transparent;
      }
      img, video, iframe {
        max-width: 100% !important;
        height: auto;
      }
      pre, code {
        max-width: 100% !important;
        overflow-x: auto !important;
        -webkit-overflow-scrolling: touch;
      }
      footer,
      .footer,
      footer.footer,
      .mobile-bottom-nav,
      .bottom-nav,
      .mobile-tabbar,
      nav.mobile-nav {
        display: none !important;
        visibility: hidden !important;
        height: 0 !important;
        overflow: hidden !important;
      }
    `
    : '';

  const promoCss = hidePromo
    ? `
      .sidebar-promotions-wrap,
      .promotion-card,
      .ad-banner {
        display: none !important;
      }
    `
    : '';

  const darkFallbackCss =
    forceWebDark && !enablePureSbTheme
      ? `
        html {
          filter: invert(0.92) hue-rotate(180deg) !important;
          background-color: #111 !important;
        }
        img, video, picture, canvas, svg, [style*="background-image"] {
          filter: invert(1) hue-rotate(180deg) !important;
        }
      `
      : '';

  const themeCss = enablePureSbTheme ? PURE_SB_CSS : '';
  return `${themeCss}\n${mobileBaseCss}\n${promoCss}\n${darkFallbackCss}`.trim();
}

/**
 * 在页面首帧渲染之前注入（injectedJavaScriptBeforeContentLoaded）：
 * 防止切换菜单/页面时闪现站内自带底部导航栏、页脚或未应用主题的原始样式（FOUC）。
 */
export function buildBeforeLoadScript(options: InjectedScriptOptions): string {
  const { isDark, enablePureSbTheme, pureSbStyle } = options;
  const combinedCss = buildCombinedCss(options);

  return `
    (function() {
      var enablePureSb = ${JSON.stringify(enablePureSbTheme)};
      var pureSbStyle = ${JSON.stringify(pureSbStyle)};
      var appearance = ${JSON.stringify(isDark ? 'dark' : 'light')};
      var cssText = ${JSON.stringify(combinedCss)};

      function applyStyleEarly() {
        try {
          var root = document.documentElement;
          if (!root) return false;

          if (enablePureSb) {
            root.classList.add('lsb-apple-enabled');
            root.setAttribute('data-lsb-theme', pureSbStyle);
            root.setAttribute('data-lsb-appearance', appearance);
            root.setAttribute('data-lsb-glass', '1');
          } else {
            root.classList.remove('lsb-apple-enabled');
            root.removeAttribute('data-lsb-theme');
            root.removeAttribute('data-lsb-appearance');
          }

          var STYLE_ID = 'lsb-mobile-enhanced-style';
          var existing = document.getElementById(STYLE_ID);
          if (existing) {
            if (existing.textContent !== cssText) {
              existing.textContent = cssText;
            }
          } else if (cssText) {
            var style = document.createElement('style');
            style.id = STYLE_ID;
            style.type = 'text/css';
            style.appendChild(document.createTextNode(cssText));
            (document.head || root).appendChild(style);
          }
          return true;
        } catch (e) {
          return false;
        }
      }

      if (!applyStyleEarly()) {
        document.addEventListener('readystatechange', applyStyleEarly);
        document.addEventListener('DOMContentLoaded', applyStyleEarly);
      }
    })();
    true;
  `;
}

/**
 * 页面加载完成后及偏好变更时注入：
 * 1. 实时更新主题、字号、隐藏规则
 * 2. 拦截帖子内图片点击，唤起原生大图预览与保存
 * 3. 零额外请求的 DOM 同步：自动探测发帖/通知/搜索/个人主页链接与未读红点数
 */
export function buildInjectedScript(options: InjectedScriptOptions): string {
  const { isDark, enablePureSbTheme, pureSbStyle } = options;
  const combinedCss = buildCombinedCss(options);

  return `
    (function() {
      try {
        var root = document.documentElement;
        var enablePureSb = ${JSON.stringify(enablePureSbTheme)};
        var pureSbStyle = ${JSON.stringify(pureSbStyle)};
        var appearance = ${JSON.stringify(isDark ? 'dark' : 'light')};

        if (enablePureSb) {
          root.classList.add('lsb-apple-enabled');
          root.setAttribute('data-lsb-theme', pureSbStyle);
          root.setAttribute('data-lsb-appearance', appearance);
          root.setAttribute('data-lsb-glass', '1');
        } else {
          root.classList.remove('lsb-apple-enabled');
          root.removeAttribute('data-lsb-theme');
          root.removeAttribute('data-lsb-appearance');
        }

        var STYLE_ID = 'lsb-mobile-enhanced-style';
        var existing = document.getElementById(STYLE_ID);
        var cssText = ${JSON.stringify(combinedCss)};
        if (existing) {
          if (existing.textContent !== cssText) {
            existing.textContent = cssText;
          }
        } else if (cssText) {
          var style = document.createElement('style');
          style.id = STYLE_ID;
          style.type = 'text/css';
          style.appendChild(document.createTextNode(cssText));
          (document.head || document.documentElement).appendChild(style);
        }

        function postMsg(payload) {
          if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
            window.ReactNativeWebView.postMessage(JSON.stringify(payload));
          }
        }

        function toAbsolute(href) {
          if (!href) return '';
          try {
            return new URL(href, window.location.origin).href;
          } catch (e) {
            return '';
          }
        }

        function syncSiteState() {
          var newPostEl =
            document.querySelector('a.btn-post:not(.notify-link)') ||
            document.querySelector('a[href*="/topic_edit"], a[href*="/post/create"], a[href*="/topic/create"], a[href*="/new"]');
          var notifyEl =
            document.querySelector('a.notify-link') ||
            document.querySelector('a[href*="tab=notifications"], a[href*="/notifications"]');
          var searchForm = document.querySelector('form.meilisearch-search-top-form, form[action*="search"]');
          var searchLink = document.querySelector('a[href*="/search"]');
          var profileEl =
            document.querySelector('.user-card a[href*="/user/"]') ||
            document.querySelector('.top a[href*="/user/"]');

          var unreadCount = 0;
          if (notifyEl) {
            var badge = notifyEl.querySelector('.badge, .count, .unread-count, .notify-count, sup, span');
            var rawText = (badge ? badge.textContent : notifyEl.textContent) || '';
            var match = rawText.match(/\\d+/);
            if (match) {
              unreadCount = parseInt(match[0], 10) || 0;
            }
          }

          postMsg({
            type: 'SITE_STATE',
            title: document.title || '',
            url: window.location.href || '',
            unreadCount: unreadCount,
            routes: {
              newPost: newPostEl ? toAbsolute(newPostEl.getAttribute('href')) : '',
              notifications: notifyEl ? toAbsolute(notifyEl.getAttribute('href')) : '',
              search: searchLink
                ? toAbsolute(searchLink.getAttribute('href'))
                : (searchForm ? toAbsolute(searchForm.getAttribute('action')) : ''),
              profile: profileEl ? toAbsolute(profileEl.getAttribute('href')) : ''
            }
          });
        }

        syncSiteState();

        // 零额外请求：通过轻量 MutationObserver 监听未读数和标题变化
        if (!window.__lsbStateObserverBound) {
          window.__lsbStateObserverBound = true;
          var syncTimer = null;
          var obs = new MutationObserver(function() {
            if (syncTimer) return;
            syncTimer = setTimeout(function() {
              syncTimer = null;
              syncSiteState();
            }, 600);
          });
          if (document.body) {
            obs.observe(document.body, { childList: true, subtree: true, characterData: true });
          }
        }

        // 拦截帖子正文图片点击，唤起原生大图预览与保存
        if (!window.__lsbImagePreviewBound) {
          window.__lsbImagePreviewBound = true;
          document.addEventListener('click', function(e) {
            var target = e.target;
            if (!target || target.tagName !== 'IMG') return;
            if (target.closest('.top, .avatar, .user-avatar-big, .avatar-profile-link, .emoji, .smiley')) return;
            var rect = target.getBoundingClientRect();
            if (rect.width < 48 && rect.height < 48) return;

            var src = target.getAttribute('data-original') || target.getAttribute('data-src') || target.currentSrc || target.src;
            if (!src) return;

            e.preventDefault();
            e.stopPropagation();

            var container = target.closest('.post-content, .markdown-body, .topic-content, article, main') || document.body;
            var imgs = Array.prototype.slice.call(container.querySelectorAll('img')).filter(function(img) {
              if (img.closest('.top, .avatar, .user-avatar-big, .avatar-profile-link, .emoji, .smiley')) return false;
              var r = img.getBoundingClientRect();
              return r.width >= 48 || r.height >= 48;
            });

            var urls = [];
            var activeIndex = 0;
            imgs.forEach(function(img) {
              var u = img.getAttribute('data-original') || img.getAttribute('data-src') || img.currentSrc || img.src;
              if (u) {
                if (img === target) activeIndex = urls.length;
                urls.push(u);
              }
            });

            if (urls.length === 0) {
              urls.push(src);
              activeIndex = 0;
            }

            postMsg({
              type: 'IMAGE_PREVIEW',
              urls: urls,
              index: activeIndex
            });
          }, true);
        }
      } catch (e) {}
    })();
    true;
  `;
}

export const SCROLL_TO_TOP_SCRIPT = `
  (function() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  })();
  true;
`;
