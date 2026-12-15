/**
 * Client language helpers. window.RAKU_LANG is '' when ENABLE_I18N is off (everything below is then
 * a no-op: rakuPath() returns its argument unchanged).
 */
(function (w) {
  var L = w.RAKU_LANG === 'bn' || w.RAKU_LANG === 'en' ? w.RAKU_LANG : '';
  var PREFIXED = /^\/(bn|en)(\/|$)/;
  var NEVER = /^\/(api|admin|uploads|images|css|js|fonts|media|locales)(\/|$)/;

  function strip(p) {
    return String(p || '/').replace(/^\/(bn|en)(?=\/|$)/, '') || '/';
  }
  /** '/cart' -> '/bn/cart' (only for internal storefront paths; idempotent). */
  function path(p) {
    if (!L || typeof p !== 'string' || p.charAt(0) !== '/') return p;
    if (PREFIXED.test(p) || NEVER.test(p)) return p;
    return '/' + L + (p === '/' ? '/' : p);
  }
  function other(l) {
    return l === 'bn' ? 'en' : 'bn';
  }
  function hrefFor(l) {
    return '/' + l + strip(w.location.pathname) + w.location.search + w.location.hash;
  }
  function setLang(l) {
    try {
      document.cookie = 'raku_lang=' + l + '; Path=/; Max-Age=31536000; SameSite=Lax' + (w.location.protocol === 'https:' ? '; Secure' : '');
      w.localStorage.setItem('raku_lang', l);
    } catch (_) {}
  }
  function refresh() {
    var nodes = document.querySelectorAll('.lang-switch a[data-lang]');
    for (var i = 0; i < nodes.length; i++) nodes[i].setAttribute('href', hrefFor(nodes[i].getAttribute('data-lang')));
  }

  /**
   * rakuT('key', params, 'English fallback'). window.RAKU_I18N is the per-language bundle
   * (/js/i18n-<lang>.js, only loaded when ENABLE_I18N=1). Without it the fallback is returned,
   * so with the flag off the site's text is exactly what the code always contained.
   */
  function interp(str, params) {
    if (!params) return str;
    return String(str).replace(/\{\{\s*(\w+)\s*\}\}/g, function (m, k) {
      return params[k] != null ? String(params[k]) : m;
    });
  }
  w.rakuT = function (key, params, fallback) {
    var d = w.RAKU_I18N;
    var s = d && d[key] != null ? d[key] : fallback != null ? fallback : key;
    return interp(s, params);
  };

  w.rakuLang = L;
  w.rakuPath = path;
  w.rakuStripLang = strip;
  w.rakuOtherLang = other;
  /** Current location.pathname without the language prefix. */
  w.rakuCurPath = function () {
    return L ? strip(w.location.pathname || '/') : w.location.pathname || '/';
  };

  if (!L) return;
  // Remember the choice before the browser follows the link.
  document.addEventListener(
    'click',
    function (e) {
      var a = e.target && e.target.closest ? e.target.closest('.lang-switch a[data-lang]') : null;
      if (a) setLang(a.getAttribute('data-lang'));
    },
    true
  );
  document.addEventListener('raku:navigate', refresh);
  w.addEventListener('popstate', refresh);
  document.addEventListener('DOMContentLoaded', refresh);
  w.addEventListener('pageshow', refresh);
})(window);
