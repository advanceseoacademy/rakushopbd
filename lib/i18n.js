/**
 * Tiny i18n helper (bn / en). Flat dotted keys in /locales/<lang>.json, {{placeholders}}.
 * Fallback chain: requested language -> en -> the key itself.
 */
const fs = require('fs');
const path = require('path');

const LANGS = ['bn', 'en'];
const DEFAULT_LANG = 'bn';
const dict = {};
for (const l of LANGS) {
  try {
    dict[l] = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'locales', `${l}.json`), 'utf8'));
  } catch (err) {
    console.error(`i18n: cannot load locales/${l}.json`, err.message);
    dict[l] = {};
  }
}

function isLang(v) {
  return LANGS.includes(v);
}

function interpolate(str, params) {
  if (!params) return str;
  return str.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => (params[k] != null ? String(params[k]) : m));
}

function t(lang, key, params) {
  const s = (dict[lang] && dict[lang][key]) ?? dict.en[key];
  if (s == null) {
    if (process.env.NODE_ENV !== 'production') console.warn(`i18n: missing key "${key}"`);
    return key;
  }
  return interpolate(s, params);
}

// Flag-off (ENABLE_I18N unset): the site must render exactly as before. English-source keys -> en.json;
// "vb." keys (text that was Bengali in the views) -> the ORIGINAL text from vb_source.json, else bn.json.
let vbSource = {};
try { vbSource = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'locales', 'vb_source.json'), 'utf8')); } catch (_) {}
function tLegacy(key, params) {
  if (key.startsWith('vb.')) {
    const s = vbSource[key] ?? dict.bn[key];
    if (s != null) return interpolate(s, params);
  }
  return t('en', key, params);
}

/** Dictionary for the browser bundle (see scripts/build-i18n.js). */
function getDictionary(lang) {
  return dict[isLang(lang) ? lang : 'en'];
}

module.exports = {
  tLegacy, LANGS, DEFAULT_LANG, isLang, t, getDictionary };
