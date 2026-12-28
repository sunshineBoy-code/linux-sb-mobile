export interface InjectedScriptOptions {
  isDark: boolean;
}

/**
 * 移动端基础排版保护：
 * - 保持站点原生外观，绝不隐藏站点自带的移动端顶栏、底栏或弹窗
 * - 修正帖子作者信息行（.post-head 等）在窄屏下折行，防止称号/等级徽章在右侧被裁切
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
`.trim();

/**
 * 页面首帧渲染前注入：同步深浅色状态并注入移动端基础排版保护
 */
export function buildBeforeLoadScript(options: InjectedScriptOptions): string {
  const appearance = options.isDark ? 'dark' : 'light';

  return `
    (function() {
      var appearance = ${JSON.stringify(appearance)};
      var cssText = ${JSON.stringify(MOBILE_SAFE_CSS)};

      function applyStyleEarly() {
        try {
          var root = document.documentElement;
          if (!root) return false;

          try {
            localStorage.setItem('dark_mode_theme', appearance);
            localStorage.setItem('color_scheme_dark_mode_theme', appearance);
            document.cookie = 'dark_mode_theme=' + appearance + ';path=/;max-age=15552000;samesite=lax';
          } catch (e) {}
          root.setAttribute('data-color-scheme-mode', appearance);
          root.setAttribute('data-color-scheme-dark-mode-theme', appearance);
          root.setAttribute('data-dark-mode-theme', appearance);
          root.setAttribute('data-themes-color-mode', appearance);

          root.classList.remove('lsb-apple-enabled');
          root.removeAttribute('data-lsb-theme');
          root.removeAttribute('data-lsb-appearance');
          root.removeAttribute('data-lsb-glass');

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
 * 页面加载完成后及深浅色切换时注入：
 * 1. 同步站点原生深浅色模式
 * 2. 拦截帖子正文图片点击，唤起原生大图预览与保存
 */
export function buildInjectedScript(options: InjectedScriptOptions): string {
  const appearance = options.isDark ? 'dark' : 'light';

  return `
    (function() {
      try {
        var root = document.documentElement;
        var appearance = ${JSON.stringify(appearance)};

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

        root.classList.remove('lsb-apple-enabled');
        root.removeAttribute('data-lsb-theme');
        root.removeAttribute('data-lsb-appearance');
        root.removeAttribute('data-lsb-glass');

        var STYLE_ID = 'lsb-mobile-enhanced-style';
        var existing = document.getElementById(STYLE_ID);
        var cssText = ${JSON.stringify(MOBILE_SAFE_CSS)};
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
