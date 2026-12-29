export interface InjectedScriptOptions {
  isDark: boolean;
  /** 仅在非 Android 平台通过 CSS 生效（Android 使用 WebView 原生 textZoom） */
  cssFontScale?: number;
}

/**
 * 移动端基础排版保护：
 * - 保持站点原生外观，绝不隐藏站点自带的移动端顶栏、底栏或弹窗
 * - 修正帖子作者信息行（.post-head 等）在窄屏下折行，防止称号/等级徽章在右侧被裁切
 */
function buildMobileSafeCss(cssFontScale?: number): string {
  const fontScaleCss =
    cssFontScale && cssFontScale !== 100
      ? `
  html {
    -webkit-text-size-adjust: ${cssFontScale}% !important;
    text-size-adjust: ${cssFontScale}% !important;
  }`
      : '';

  return `
  html, body {
    max-width: 100vw !important;
    overflow-x: hidden !important;
    -webkit-tap-highlight-color: transparent;
  }${fontScaleCss}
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
}

function buildAppearanceAndStyleSnippet(
  options: InjectedScriptOptions,
  applySiteHook: boolean
): string {
  const appearance = options.isDark ? 'dark' : 'light';
  const cssText = buildMobileSafeCss(options.cssFontScale);
  const siteHook = applySiteHook
    ? `
          if (typeof window.__colorSchemeApplyDarkMode === 'function') {
            try {
              window.__colorSchemeApplyDarkMode(appearance);
            } catch (e) {}
          }`
    : '';

  return `
          var appearance = ${JSON.stringify(appearance)};
          var cssText = ${JSON.stringify(cssText)};

          window.__lsbApplyingTheme = true;
          window.__lsbLastTheme = appearance;
          try {
            localStorage.setItem('dark_mode_theme', appearance);
            localStorage.setItem('color_scheme_dark_mode_theme', appearance);
            document.cookie = 'dark_mode_theme=' + appearance + ';path=/;max-age=15552000;samesite=lax';
          } catch (e) {}
          root.setAttribute('data-color-scheme-mode', appearance);
          root.setAttribute('data-color-scheme-dark-mode-theme', appearance);
          root.setAttribute('data-dark-mode-theme', appearance);
          root.setAttribute('data-themes-color-mode', appearance);${siteHook}
          setTimeout(function() {
            window.__lsbApplyingTheme = false;
          }, 0);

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
  `;
}

/**
 * 页面首帧渲染前注入：同步深浅色状态并注入移动端基础排版保护
 */
export function buildBeforeLoadScript(options: InjectedScriptOptions): string {
  return `
    (function() {
      function applyStyleEarly() {
        try {
          var root = document.documentElement;
          if (!root) return false;
          ${buildAppearanceAndStyleSnippet(options, false)}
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
 * 页面加载完成后及深浅色/字体切换时注入：
 * 1. 同步站点原生深浅色模式与基础样式
 * 2. 拦截帖子正文图片点击，唤起原生大图预览与保存（不拦截带普通跳转链接的图片）
 */
export function buildInjectedScript(options: InjectedScriptOptions): string {
  return `
    (function() {
      try {
        var root = document.documentElement;
        if (root) {
          ${buildAppearanceAndStyleSnippet(options, true)}
        }

        function postMsg(payload) {
          if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
            window.ReactNativeWebView.postMessage(JSON.stringify(payload));
          }
        }

        function detectRootTheme() {
          var el = document.documentElement;
          if (!el) return null;
          var attrs = [
            'data-dark-mode-theme',
            'data-color-scheme-mode',
            'data-color-scheme-dark-mode-theme',
            'data-themes-color-mode'
          ];
          for (var i = 0; i < attrs.length; i++) {
            var val = (el.getAttribute(attrs[i]) || '').toLowerCase().trim();
            if (val === 'dark' || val === 'light') {
              return val;
            }
          }
          if (el.classList && el.classList.contains('dark')) return 'dark';
          return null;
        }

        if (!window.__lsbThemeObserverBound && typeof MutationObserver === 'function' && document.documentElement) {
          window.__lsbThemeObserverBound = true;
          var themeObserver = new MutationObserver(function(mutations) {
            if (window.__lsbApplyingTheme) return;
            var detected = null;
            for (var i = mutations.length - 1; i >= 0; i--) {
              var m = mutations[i];
              if (m.type === 'attributes' && m.attributeName && m.attributeName !== 'class') {
                var attrVal = (document.documentElement.getAttribute(m.attributeName) || '').toLowerCase().trim();
                if (attrVal === 'dark' || attrVal === 'light') {
                  detected = attrVal;
                  break;
                }
              }
            }
            if (!detected) {
              detected = detectRootTheme();
            }
            if (detected && detected !== window.__lsbLastTheme) {
              window.__lsbLastTheme = detected;
              try {
                localStorage.setItem('dark_mode_theme', detected);
                localStorage.setItem('color_scheme_dark_mode_theme', detected);
                document.cookie = 'dark_mode_theme=' + detected + ';path=/;max-age=15552000;samesite=lax';
              } catch (e) {}
              postMsg({
                type: 'SITE_THEME_CHANGE',
                theme: detected
              });
            }
          });
          themeObserver.observe(document.documentElement, {
            attributes: true,
            attributeFilter: [
              'data-color-scheme-mode',
              'data-color-scheme-dark-mode-theme',
              'data-dark-mode-theme',
              'data-themes-color-mode',
              'class'
            ]
          });
        }

        function isImageHref(href) {
          if (!href) return true;
          var trimmed = href.trim();
          if (!trimmed || trimmed === '#' || /^javascript:/i.test(trimmed)) return true;
          return /\\.(png|jpe?g|webp|gif|bmp|avif)(\\?|#|$)/i.test(trimmed);
        }

        function isPreviewableImg(img) {
          if (!img || img.tagName !== 'IMG') return false;
          if (img.closest('.top, .avatar, .user-avatar-big, .avatar-profile-link, .emoji, .smiley')) return false;
          var link = img.closest('a[href]');
          if (link && !isImageHref(link.getAttribute('href'))) return false;
          var r = img.getBoundingClientRect();
          return r.width >= 48 || r.height >= 48;
        }

        if (!window.__lsbImagePreviewBound) {
          window.__lsbImagePreviewBound = true;
          document.addEventListener('click', function(e) {
            var target = e.target;
            if (!isPreviewableImg(target)) return;

            var src = target.getAttribute('data-original') || target.getAttribute('data-src') || target.currentSrc || target.src;
            if (!src) return;

            e.preventDefault();
            e.stopPropagation();

            var container = target.closest('.post-content, .markdown-body, .topic-content, article, main') || document.body;
            var imgs = Array.prototype.slice.call(container.querySelectorAll('img')).filter(isPreviewableImg);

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
