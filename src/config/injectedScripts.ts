export interface InjectedScriptOptions {
  isDark: boolean;
  /** 仅在非 Android 平台通过 CSS 生效（Android 使用 WebView 原生 textZoom） */
  cssFontScale?: number;
}

/**
 * 移动端基础排版保护 + 代码块一键复制按钮 + 页内搜索高亮样式：
 * - 保持站点原生外观，绝不隐藏站点自带的移动端顶栏、底栏或弹窗
 * - 修正帖子作者信息行（.post-head 等）在窄屏下折行，防止称号/等级徽章在右侧被裁切
 */
function buildMobileSafeCss(isDark: boolean, cssFontScale?: number): string {
  const fontScaleCss =
    cssFontScale && cssFontScale !== 100
      ? `
  html {
    -webkit-text-size-adjust: ${cssFontScale}% !important;
    text-size-adjust: ${cssFontScale}% !important;
  }`
      : '';

  const copyBtnBg = isDark ? 'rgba(30, 41, 59, 0.88)' : 'rgba(255, 255, 255, 0.9)';
  const copyBtnColor = isDark ? '#E2E8F0' : '#334155';
  const copyBtnBorder = isDark ? 'rgba(148, 163, 184, 0.3)' : 'rgba(100, 116, 139, 0.25)';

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

  /* 代码块一键复制按钮 */
  pre.lsb-code-enhanced {
    position: relative !important;
    padding-top: 30px !important;
  }
  .lsb-code-copy-btn {
    position: absolute !important;
    top: 6px !important;
    right: 6px !important;
    z-index: 4 !important;
    padding: 2px 8px !important;
    font-size: 11px !important;
    line-height: 18px !important;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif !important;
    border-radius: 6px !important;
    border: 1px solid ${copyBtnBorder} !important;
    background: ${copyBtnBg} !important;
    color: ${copyBtnColor} !important;
    cursor: pointer !important;
    user-select: none !important;
    -webkit-user-select: none !important;
  }
  .lsb-code-copy-btn[data-copied="1"] {
    background: #10B981 !important;
    color: #FFFFFF !important;
    border-color: #10B981 !important;
  }

  /* 页内查找高亮 */
  mark.lsb-find-hit {
    background: #FDE047 !important;
    color: #111827 !important;
    padding: 0 1px !important;
    border-radius: 2px !important;
  }
  mark.lsb-find-hit.lsb-find-active {
    background: #F97316 !important;
    color: #FFFFFF !important;
    outline: 2px solid #F97316 !important;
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
  const cssText = buildMobileSafeCss(options.isDark, options.cssFontScale);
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
 * 2. 拦截帖子正文图片点击，唤起原生大图预览与保存
 * 3. 为代码块注入一键复制按钮
 * 4. 为发帖/回帖输入框自动暂存草稿与恢复
 * 5. 注册页内查找高亮与跳转方法 window.__lsbFind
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

        /* 1. 站点深浅色双向同步 */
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

        /* 2. 帖子图片点击拦截 → 原生大图预览 */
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

        /* 3. 代码块一键复制按钮 */
        function enhanceCodeBlocks() {
          var pres = document.querySelectorAll('pre');
          for (var i = 0; i < pres.length; i++) {
            var pre = pres[i];
            if (pre.getAttribute('data-lsb-code') === '1') continue;
            var codeEl = pre.querySelector('code');
            var rawText = ((codeEl ? codeEl.innerText : pre.innerText) || '').trim();
            if (!rawText || rawText.length < 2) continue;

            pre.setAttribute('data-lsb-code', '1');
            pre.classList.add('lsb-code-enhanced');

            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'lsb-code-copy-btn';
            btn.textContent = '复制';
            (function(targetPre, targetBtn) {
              targetBtn.addEventListener('click', function(ev) {
                ev.preventDefault();
                ev.stopPropagation();
                var codeNode = targetPre.querySelector('code');
                var text = '';
                if (codeNode) {
                  text = codeNode.innerText || codeNode.textContent || '';
                } else {
                  var clone = targetPre.cloneNode(true);
                  var copyBtns = clone.querySelectorAll('.lsb-code-copy-btn');
                  for (var j = 0; j < copyBtns.length; j++) {
                    copyBtns[j].parentNode && copyBtns[j].parentNode.removeChild(copyBtns[j]);
                  }
                  text = clone.innerText || clone.textContent || '';
                }
                text = text.replace(/^\\n+|\\n+$/g, '');
                if (!text) return;
                postMsg({ type: 'COPY_CODE', text: text });
                targetBtn.setAttribute('data-copied', '1');
                targetBtn.textContent = '已复制';
                setTimeout(function() {
                  targetBtn.removeAttribute('data-copied');
                  targetBtn.textContent = '复制';
                }, 1600);
              });
            })(pre, btn);

            pre.appendChild(btn);
          }
        }

        /* 4. 发帖/回帖草稿防丢失（localStorage 自动暂存与恢复） */
        var DRAFT_PREFIX = 'lsb_draft_v1:';
        var DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

        function pruneOldDrafts() {
          try {
            var now = Date.now();
            var toRemove = [];
            for (var i = 0; i < localStorage.length; i++) {
              var k = localStorage.key(i);
              if (!k || k.indexOf(DRAFT_PREFIX) !== 0) continue;
              try {
                var parsed = JSON.parse(localStorage.getItem(k) || 'null');
                if (!parsed || typeof parsed.ts !== 'number' || now - parsed.ts > DRAFT_TTL_MS) {
                  toRemove.push(k);
                }
              } catch (e) {
                toRemove.push(k);
              }
            }
            for (var j = 0; j < toRemove.length; j++) {
              localStorage.removeItem(toRemove[j]);
            }
          } catch (e) {}
        }

        function getDraftKey(ta, index) {
          var idPart = ta.id || ta.name || ('idx_' + index);
          return DRAFT_PREFIX + location.pathname + '::' + idPart;
        }

        function bindDraftProtection() {
          var textareas = document.querySelectorAll('textarea');
          var restoredAny = false;
          for (var i = 0; i < textareas.length; i++) {
            var ta = textareas[i];
            if (ta.getAttribute('data-lsb-draft') === '1') continue;
            if (ta.readOnly || ta.disabled) continue;
            var key = getDraftKey(ta, i);
            ta.setAttribute('data-lsb-draft', '1');

            try {
              var savedRaw = localStorage.getItem(key);
              if (savedRaw && !ta.value.trim()) {
                var saved = JSON.parse(savedRaw);
                if (saved && typeof saved.text === 'string' && saved.text.trim()) {
                  ta.value = saved.text;
                  ta.dispatchEvent(new Event('input', { bubbles: true }));
                  restoredAny = true;
                }
              }
            } catch (e) {}

            (function(targetTa, draftKey) {
              var saveTimer = null;
              targetTa.addEventListener('input', function() {
                if (saveTimer) clearTimeout(saveTimer);
                saveTimer = setTimeout(function() {
                  try {
                    var val = targetTa.value || '';
                    if (val.trim().length > 0) {
                      localStorage.setItem(
                        draftKey,
                        JSON.stringify({ text: val, ts: Date.now() })
                      );
                    } else {
                      localStorage.removeItem(draftKey);
                    }
                  } catch (e) {}
                }, 350);
              });

              var form = targetTa.closest('form');
              if (form && form.getAttribute('data-lsb-draft-submit') !== '1') {
                form.setAttribute('data-lsb-draft-submit', '1');
                form.addEventListener('submit', function() {
                  try {
                    var formTextareas = form.querySelectorAll('textarea');
                    for (var j = 0; j < formTextareas.length; j++) {
                      localStorage.removeItem(getDraftKey(formTextareas[j], j));
                    }
                  } catch (e) {}
                });
              }
            })(ta, key);
          }

          if (restoredAny && !window.__lsbDraftToastShown) {
            window.__lsbDraftToastShown = true;
            postMsg({ type: 'DRAFT_RESTORED' });
          }
        }

        enhanceCodeBlocks();
        if (!window.__lsbDraftPruned) {
          window.__lsbDraftPruned = true;
          pruneOldDrafts();
        }
        bindDraftProtection();

        if (!window.__lsbDomObserverBound && typeof MutationObserver === 'function' && document.body) {
          window.__lsbDomObserverBound = true;
          var domTimer = null;
          var domObserver = new MutationObserver(function() {
            if (domTimer) clearTimeout(domTimer);
            domTimer = setTimeout(function() {
              enhanceCodeBlocks();
              bindDraftProtection();
            }, 300);
          });
          domObserver.observe(document.body, { childList: true, subtree: true });
        }

        /* 5. 页内查找高亮与跳转 */
        if (!window.__lsbFind) {
          var findHits = [];
          var findIndex = -1;

          function clearHighlights() {
            var marks = document.querySelectorAll('mark.lsb-find-hit');
            for (var i = 0; i < marks.length; i++) {
              var mark = marks[i];
              var parent = mark.parentNode;
              if (!parent) continue;
              parent.replaceChild(document.createTextNode(mark.textContent || ''), mark);
              parent.normalize();
            }
            findHits = [];
            findIndex = -1;
          }

          function focusHit(nextIdx) {
            if (findHits.length === 0) {
              postMsg({ type: 'FIND_RESULT', current: 0, total: 0 });
              return;
            }
            for (var i = 0; i < findHits.length; i++) {
              findHits[i].classList.remove('lsb-find-active');
            }
            findIndex = ((nextIdx % findHits.length) + findHits.length) % findHits.length;
            var active = findHits[findIndex];
            active.classList.add('lsb-find-active');
            try {
              active.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } catch (e) {
              active.scrollIntoView();
            }
            postMsg({
              type: 'FIND_RESULT',
              current: findIndex + 1,
              total: findHits.length
            });
          }

          window.__lsbFind = {
            search: function(keyword) {
              clearHighlights();
              var query = (keyword || '').trim();
              if (!query || !document.body) {
                postMsg({ type: 'FIND_RESULT', current: 0, total: 0 });
                return;
              }
              var lowerQuery = query.toLowerCase();
              var maxHits = 300;
              var walker = document.createTreeWalker(
                document.body,
                NodeFilter.SHOW_TEXT,
                {
                  acceptNode: function(node) {
                    if (!node.nodeValue || !node.nodeValue.trim()) {
                      return NodeFilter.FILTER_REJECT;
                    }
                    var p = node.parentNode;
                    if (!p || !p.tagName) return NodeFilter.FILTER_REJECT;
                    var tag = p.tagName.toUpperCase();
                    if (
                      tag === 'SCRIPT' ||
                      tag === 'STYLE' ||
                      tag === 'NOSCRIPT' ||
                      tag === 'TEXTAREA' ||
                      tag === 'INPUT' ||
                      tag === 'BUTTON'
                    ) {
                      return NodeFilter.FILTER_REJECT;
                    }
                    if (p.classList && p.classList.contains('lsb-code-copy-btn')) {
                      return NodeFilter.FILTER_REJECT;
                    }
                    return NodeFilter.FILTER_ACCEPT;
                  }
                }
              );

              var textNodes = [];
              var currentNode = walker.nextNode();
              while (currentNode) {
                if (currentNode.nodeValue.toLowerCase().indexOf(lowerQuery) !== -1) {
                  textNodes.push(currentNode);
                }
                currentNode = walker.nextNode();
              }

              for (var i = 0; i < textNodes.length && findHits.length < maxHits; i++) {
                var textNode = textNodes[i];
                var text = textNode.nodeValue || '';
                var lowerText = text.toLowerCase();
                var startIdx = 0;
                var matchIdx = lowerText.indexOf(lowerQuery, startIdx);
                if (matchIdx === -1) continue;

                var frag = document.createDocumentFragment();
                while (matchIdx !== -1 && findHits.length < maxHits) {
                  if (matchIdx > startIdx) {
                    frag.appendChild(document.createTextNode(text.slice(startIdx, matchIdx)));
                  }
                  var mark = document.createElement('mark');
                  mark.className = 'lsb-find-hit';
                  mark.textContent = text.slice(matchIdx, matchIdx + query.length);
                  frag.appendChild(mark);
                  findHits.push(mark);
                  startIdx = matchIdx + query.length;
                  matchIdx = lowerText.indexOf(lowerQuery, startIdx);
                }
                if (startIdx < text.length) {
                  frag.appendChild(document.createTextNode(text.slice(startIdx)));
                }
                if (textNode.parentNode) {
                  textNode.parentNode.replaceChild(frag, textNode);
                }
              }

              focusHit(0);
            },
            next: function() {
              focusHit(findIndex + 1);
            },
            prev: function() {
              focusHit(findIndex - 1);
            },
            clear: function() {
              clearHighlights();
              postMsg({ type: 'FIND_RESULT', current: 0, total: 0 });
            }
          };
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

export function buildFindSearchScript(keyword: string): string {
  return `window.__lsbFind && window.__lsbFind.search(${JSON.stringify(keyword)}); true;`;
}

export const FIND_NEXT_SCRIPT = `window.__lsbFind && window.__lsbFind.next(); true;`;
export const FIND_PREV_SCRIPT = `window.__lsbFind && window.__lsbFind.prev(); true;`;
export const FIND_CLEAR_SCRIPT = `window.__lsbFind && window.__lsbFind.clear(); true;`;
