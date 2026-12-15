/**
 * Language routing for the storefront: /bn/... and /en/... (see developer_plan.md §3, §4).
 *
 * Feature flag ENABLE_I18N (off by default). When OFF the site behaves exactly as before:
 * English, no prefixes, no redirects, req.langPrefix === ''.
 *
 * When ON:
 *   - /bn/x and /en/x set req.lang and the prefix is STRIPPED from req.url so every existing
 *     route keeps working. req.originalUrl keeps the full URL (canonical / hreflang).
 *   - Old un-prefixed storefront URLs redirect: crawlers -> 301 /en/..., humans -> 302 to the
 *     detected language with Cache-Control: private, no-store (never cached by Cloudflare).
 */
const { isStorefrontSpaPath } = require('./storefrontSpa');
const { isLang, t, DEFAULT_LANG } = require('./i18n');

const ENABLED = ['1', 'true', 'on', 'yes'].includes(String(process.env.ENABLE_I18N || '').trim().toLowerCase());
const COOKIE = 'raku_lang';

const BOT_RE =
  /googlebot|google-inspectiontool|adsbot-google|mediapartners-google|bingbot|bingpreview|msnbot|applebot|yandex|baiduspider|duckduckbot|slurp|facebookexternalhit|facebot|twitterbot|linkedinbot|pinterest|whatsapp|telegrambot|ahrefsbot|semrushbot|petalbot|bytespider|gptbot|ccbot/i;

function readCookie(req, name) {
  const raw = String(req.headers.cookie || '');
  const m = raw.match(new RegExp('(?:^|;\\s*)' + name + '=([^;]*)'));
  return m ? decodeURIComponent(m[1]) : '';
}

/** Parse Accept-Language into [{tag, q}] sorted by q. */
function parseAcceptLanguage(header) {
  return String(header || '')
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';');
      const qp = params.find((p) => p.trim().startsWith('q='));
      return { tag: tag.trim().toLowerCase(), q: qp ? Number(qp.trim().slice(2)) || 0 : 1 };
    })
    .filter((x) => x.tag)
    .sort((a, b) => b.q - a.q);
}

/**
 * Detection order (owner decision 2): cookie -> Accept-Language lists bn -> Cloudflare
 * CF-IPCountry = BD -> Accept-Language lists en -> default bn.
 */
function detectLang(req) {
  const c = readCookie(req, COOKIE);
  if (isLang(c)) return c;
  const al = parseAcceptLanguage(req.headers['accept-language']);
  if (al.some((x) => x.tag === 'bn' || x.tag.startsWith('bn-'))) return 'bn';
  if (String(req.headers['cf-ipcountry'] || '').toUpperCase() === 'BD') return 'bn';
  if (al.some((x) => x.tag === 'en' || x.tag.startsWith('en-'))) return 'en';
  return DEFAULT_LANG;
}

function isBot(req) {
  return BOT_RE.test(String(req.headers['user-agent'] || ''));
}

function otherLang(lang) {
  return lang === 'bn' ? 'en' : 'bn';
}

/** Swap/add the language prefix of a full original URL (keeps path, query). */
function swapLangUrl(originalUrl, toLang) {
  const u = String(originalUrl || '/');
  const stripped = u.replace(/^\/(bn|en)(?=\/|\?|$)/, '') || '/';
  const withSlash = stripped.startsWith('/') ? stripped : `/${stripped}`;
  return `/${toLang}${withSlash === '/' ? '/' : withSlash}`.replace(/^\/(bn|en)\/\?/, '/$1/?');
}

function langMiddleware(req, res, next) {
  req.lang = 'en';
  req.langPrefix = '';
  res.locals.i18nEnabled = ENABLED;
  res.locals.lang = 'en';
  res.locals.langPrefix = '';
  res.locals.altLangUrl = null;
  res.locals.langUrls = null;
  res.locals.t = (key, params) => t('en', key, params);

  if (!ENABLED) return next();

  const p = req.path || '/';
  const isApi = p.startsWith('/api/');

  // API: language comes from the X-Lang header (set by api.js) or the cookie.
  if (isApi) {
    const h = String(req.headers['x-lang'] || '').toLowerCase();
    req.lang = isLang(h) ? h : isLang(readCookie(req, COOKIE)) ? readCookie(req, COOKIE) : 'en';
    return next();
  }

  const isRead = req.method === 'GET' || req.method === 'HEAD';
  const m = p.match(/^\/(bn|en)(\/.*)?$/);
  if (m && isRead && !req.isResellerHost) {
    // "/bn" -> "/bn/"
    if (!m[2]) {
      const q = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
      return res.redirect(301, `/${m[1]}/${q}`);
    }
    req.lang = m[1];
    req.langPrefix = `/${m[1]}`;
    const q = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    req.url = (m[2] || '/') + q;
    res.locals.lang = req.lang;
    res.locals.langPrefix = req.langPrefix;
    res.locals.t = (key, params) => t(req.lang, key, params);
    res.locals.altLangUrl = swapLangUrl(req.originalUrl, otherLang(req.lang));
    res.locals.langUrls = { bn: swapLangUrl(req.originalUrl, 'bn'), en: swapLangUrl(req.originalUrl, 'en') };
    res.set('Content-Language', req.lang === 'bn' ? 'bn-BD' : 'en-BD');
    return next();
  }

  // Old un-prefixed storefront URL -> language URL.
  if (isRead && !req.isResellerHost && isStorefrontSpaPath(p)) {
    const q = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
    const tail = p === '/' ? '/' : p.replace(/\/+$/, '');
    if (isBot(req)) {
      return res.redirect(301, `/en${tail}${q}`);
    }
    const lang = detectLang(req);
    res.set('Cache-Control', 'private, no-store');
    res.set('Vary', 'Accept-Language, Cookie');
    return res.redirect(302, `/${lang}${tail}${q}`);
  }

  return next();
}

module.exports = {
  I18N_ENABLED: ENABLED,
  COOKIE,
  langMiddleware,
  detectLang,
  isBot,
  swapLangUrl,
  parseAcceptLanguage,
};
