/**
 * Localizes the human-readable `error` / `message` fields of JSON API responses for Bengali requests.
 * It matches the EXACT English text (or a "{{placeholder}}" pattern) against locales/en.json and returns
 * the bn.json text, so the ~100 existing `res.json({ ok:false, error:'...' })` call-sites stay unchanged.
 * Unknown messages stay English (fallback). Only active when ENABLE_I18N=1 and the request language is bn.
 */
const en = require('../locales/en.json');
const bn = require('../locales/bn.json');

const exact = new Map();
const patterns = [];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
for (const [k, v] of Object.entries(en)) {
  if (!bn[k] || v === bn[k]) continue;
  if (/\{\{\s*\w+\s*\}\}/.test(v)) {
    const names = [];
    const src = esc(v).replace(/\\\{\\\{\s*(\w+)\s*\\\}\\\}/g, (m, n) => { names.push(n); return '(.+?)'; });
    patterns.push({ re: new RegExp(`^${src}$`), names, bn: bn[k] });
  } else if (!exact.has(v)) {
    exact.set(v, bn[k]);
  }
}

function translateMessage(text) {
  if (typeof text !== 'string' || !text) return text;
  if (exact.has(text)) return exact.get(text);
  for (const p of patterns) {
    const m = text.match(p.re);
    if (m) return p.bn.replace(/\{\{\s*(\w+)\s*\}\}/g, (x, n) => { const i = p.names.indexOf(n); return i >= 0 ? m[i + 1] : x; });
  }
  return text;
}

const FIELDS = ['error', 'message', 'msg', 'hint'];
function localizeBody(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return body;
  let out = body;
  for (const f of FIELDS) {
    if (typeof body[f] === 'string') {
      const t = translateMessage(body[f]);
      if (t !== body[f]) { if (out === body) out = { ...body }; out[f] = t; }
    }
  }
  return out;
}

module.exports = { translateMessage, localizeBody };
