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

// Message-like fields. `error/message/msg/hint` are matched at the top level; the extra display labels below
// (recommendation reason, reward-point events, stock label) may sit inside arrays/objects, so they are walked.
const FIELDS = ['error', 'message', 'msg', 'hint'];
const NESTED_FIELDS = new Set(['reasonLabel', 'reason_label', 'label', 'detail', 'stockLabel']);
function localizeBody(body, depth = 0) {
  if (!body || typeof body !== 'object' || depth > 4) return body;
  if (Array.isArray(body)) {
    let changed = false;
    const arr = body.map((v) => { const n = localizeBody(v, depth + 1); if (n !== v) changed = true; return n; });
    return changed ? arr : body;
  }
  let out = body;
  const put = (k, v) => { if (out === body) out = { ...body }; out[k] = v; };
  for (const [k, v] of Object.entries(body)) {
    if (typeof v === 'string') {
      if (depth === 0 ? FIELDS.includes(k) || NESTED_FIELDS.has(k) : NESTED_FIELDS.has(k)) {
        const t = translateMessage(v);
        if (t !== v) put(k, t);
      }
    } else if (v && typeof v === 'object' && depth < 4) {
      const n = localizeBody(v, depth + 1);
      if (n !== v) put(k, n);
    }
  }
  return out;
}

module.exports = { translateMessage, localizeBody };
