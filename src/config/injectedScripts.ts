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
 * - 修正帖子作者信息行（.post-head 等）在窄屏下折行，防止称号/等级徽章在右侧被裁切
 * - 修正 PureSB 主题下 .top 的高 z-index 与 backdrop-filter 导致「屏蔽设置」等站内弹窗被遮挡/截断的问题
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

  /* 帖子详情页作者信息栏：允许折行，防止右侧徽章（社区合伙人/等级等）被裁切 */
  .post-entry {
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  .post-entry > :not(.post-avatar) {
    min-width: 0 !important;
    max-width: 100% !important;
  }
  .post-head,
  .post-head > div:not(.post-ops),
  .post-header,
  .post-author-row,
  .post-meta,
  .topic-author-meta {
    flex-wrap: wrap !important;
    max-width: 100% !important;
    min-width: 0 !important;
    row-gap: 4px !important;
  }
  .post-head a,
  .post-head span,
  .post-meta a,
  .post-meta span {
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  @media (max-width: 720px) {
    html.lsb-apple-enabled .home-shell {
      padding: 12px 10px !important;
    }
    html.lsb-apple-enabled .post-head .user-uid-badge,
    html.lsb-apple-enabled .post-head .topic-op-badge,
    html.lsb-apple-enabled .post-head .post-forum-badge {
      padding: 1px 6px !important;
      font-size: 11px !important;
    }
  }

  /* 修复 PureSB 主题下顶栏 z-index: 900 压住站内弹窗（如「屏蔽设置」）的问题 */
  html.lsb-apple-enabled .top {
    z-index: 20 !important;
  }

  /* 修复 PureSB 主题下「屏蔽设置」等弹窗因 backdrop-filter 与高度限制导致展示不全 */
  html.lsb-apple-enabled .home-keyword-filter-settings,
  html.lsb-apple-enabled .sidebar-promotions-lottery-reward-dialog,
  html.lsb-apple-enabled .bio-card-pop {
    background: var(--lsb-bg-solid) !important;
    -webkit-backdrop-filter: none !important;
    backdrop-filter: none !important;
    box-sizing: border-box !important;
  }
  html.lsb-apple-enabled .home-keyword-filter-settings {
    z-index: 1000 !important;
    max-height: calc(100dvh - 120px) !important;
    overflow-y: auto !important;
    -webkit-overflow-scrolling: touch !important;
    padding-bottom: 24px !important;
  }
  @media (max-width: 768px) {
    html.lsb-apple-enabled .home-keyword-filter-settings {
      max-height: calc(100dvh - 140px) !important;
      padding-bottom: 72px !important;
    }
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

          // 同步站点自身深浅色属性，避免浅色主题下用户名等元素沿用深色白色文字导致隐身
          try {
            localStorage.setItem('dark_mode_theme', appearance);
            localStorage.setItem('color_scheme_dark_mode_theme', appearance);
            document.cookie = 'dark_mode_theme=' + appearance + ';path=/;max-age=15552000;samesite=lax';
          } catch (e) {}
          root.setAttribute('data-color-scheme-mode', appearance);
          root.setAttribute('data-color-scheme-dark-mode-theme', appearance);
          root.setAttribute('data-dark-mode-theme', appearance);
          root.setAttribute('data-themes-color-mode', appearance);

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

        // 同步站点自身深浅色模式与 PureSB 保持一致，避免深浅色错配导致用户名隐身
        try {
          localStorage.setItem('dark_mode_theme', appearance);
          localStorage.setItem('color_scheme_dark_mode_theme', appearance);
          document.cookie = 'dark_mode_theme=' + appearance + ';path=/;max-age=15552000;samesite=lax';
        } catch (e) {}
        root.setAttribute('data-color-scheme-mode', appearance);
        root.setAttribute('data-color-scheme-dark-mode-theme', appearance);
        root.setAttribute('data-dark-mode-theme', appearance);
        root.setAttribute('data-themes-color-mode', appearance);
        if (typeof window.__colorSchemeApplyDarkMode === 'function') {
          try {
            window.__colorSchemeApplyDarkMode(appearance);
          } catch (e) {}
        }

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
