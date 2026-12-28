import { PURE_SB_CSS } from './pureSbCss';
import { getPureSbSkin } from './themes';
import type { PureSbStyle } from '../storage/preferences';

export interface InjectedScriptOptions {
  isDark: boolean;
  pureSbStyle: PureSbStyle;
}

/**
 * 移动端基础排版保护：
 * - 绝不隐藏站点自带的移动端顶栏、底栏或弹窗
 * - 修正帖子作者徽章在窄屏下的换行，防止右侧被裁切
 */
const MOBILE_SAFE_CSS = `
  html, body {
    max-width: 100vw !important;
    overflow-x: hidden !important;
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
  .post-header,
  .post-author-row,
  .post-meta,
  .topic-author-meta {
    flex-wrap: wrap !important;
    max-width: 100% !important;
  }
`;

function buildCombinedCss(options: InjectedScriptOptions): string {
  const { pureSbStyle } = options;
  if (pureSbStyle === 'native') {
    return MOBILE_SAFE_CSS.trim();
  }
  return `${PURE_SB_CSS}\n${MOBILE_SAFE_CSS}`.trim();
}

/**
 * 页面首帧渲染前注入（防止 PureSB 主题闪屏）
 */
export function buildBeforeLoadScript(options: InjectedScriptOptions): string {
  const { isDark, pureSbStyle } = options;
  const skin = getPureSbSkin(pureSbStyle);
  const enablePureSb = pureSbStyle !== 'native';
  const appearance = skin.darkOnly || isDark ? 'dark' : 'light';
  const combinedCss = buildCombinedCss(options);

  return `
    (function() {
      var enablePureSb = ${JSON.stringify(enablePureSb)};
      var pureSbStyle = ${JSON.stringify(pureSbStyle)};
      var appearance = ${JSON.stringify(appearance)};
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
            root.removeAttribute('data-lsb-glass');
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
 * 页面加载完成后及主题切换时注入：
 * 1. 实时切换 PureSB 皮肤（无需刷新页面）
 * 2. 拦截帖子正文图片点击，唤起原生大图预览与保存
 */
export function buildInjectedScript(options: InjectedScriptOptions): string {
  const { isDark, pureSbStyle } = options;
  const skin = getPureSbSkin(pureSbStyle);
  const enablePureSb = pureSbStyle !== 'native';
  const appearance = skin.darkOnly || isDark ? 'dark' : 'light';
  const combinedCss = buildCombinedCss(options);

  return `
    (function() {
      try {
        var root = document.documentElement;
        var enablePureSb = ${JSON.stringify(enablePureSb)};
        var pureSbStyle = ${JSON.stringify(pureSbStyle)};
        var appearance = ${JSON.stringify(appearance)};

        if (enablePureSb) {
          root.classList.add('lsb-apple-enabled');
          root.setAttribute('data-lsb-theme', pureSbStyle);
          root.setAttribute('data-lsb-appearance', appearance);
          root.setAttribute('data-lsb-glass', '1');
        } else {
          root.classList.remove('lsb-apple-enabled');
          root.removeAttribute('data-lsb-theme');
          root.removeAttribute('data-lsb-appearance');
          root.removeAttribute('data-lsb-glass');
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
