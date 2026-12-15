#!/usr/bin/env node
/**
 * Second pass: translatable TEXT NODES inside HTML built in JS strings / template literals WITH expressions,
 * e.g.  `<button><i class="ti"></i> Add to Cart</button>`  ->  `<button><i class="ti"></i> ${rakuT('product.add_to_cart', null, 'Add to Cart')}</button>`
 *   node scripts/i18n-codemod-js2.js [--write] [--all-keys] public/js/a.js ...
 * Text node = the characters between '>' and '<' (inside one template quasi / one string), trimmed, that exactly equals
 *  - an en.json value (limited to keys listed for the file in i18n-file-map.json unless --all-keys), or
 *  - an entry of scripts/i18n-extra-text.json  { "English text": "key" }  (keys must exist in locales/en.json + bn.json).
 * rakuT() returns its 3rd argument when i18n is off, so flag-off output is unchanged.
 */
const fs = require('fs');
const path = require('path');
const acorn = require('acorn');
const ROOT = path.join(__dirname, '..');
const en = require(path.join(ROOT, 'locales', 'en.json'));
const fileMap = require('./i18n-file-map.json');
let extra = {};
try { extra = require('./i18n-extra-text.json'); } catch (_) {}
const write = process.argv.includes('--write');
const allKeys = process.argv.includes('--all-keys');
const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));

const textToKeys = new Map();
for (const [k, v] of Object.entries(en)) {
  if (/\{\{/.test(v) || v.length < 2 || /['"`\\$]/.test(v)) continue;
  if (k.startsWith('seo.') || k.startsWith('product.spec_') || ['category.brand', 'checkout.purchase'].includes(k)) continue;
  if (!textToKeys.has(v)) textToKeys.set(v, []);
  textToKeys.get(v).push(k);
}
function walk(node, visit) {
  if (!node || typeof node.type !== 'string') return;
  visit(node);
  for (const k of Object.keys(node)) {
    if (k === 'type' || k === 'start' || k === 'end') continue;
    const v = node[k];
    if (Array.isArray(v)) v.forEach((c) => c && typeof c.type === 'string' && walk(c, visit));
    else if (v && typeof v.type === 'string') walk(v, visit);
  }
}
let total = 0;
for (const f of files) {
  const p = path.isAbsolute(f) ? f : path.join(ROOT, f);
  const rel = path.relative(ROOT, p).replace(/\\/g, '/');
  const allowed = new Set(Object.entries(fileMap).filter(([, fl]) => fl.includes(rel)).map(([k]) => k));
  const src = fs.readFileSync(p, 'utf8');
  let ast;
  try { ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true }); }
  catch (e) { console.log(rel, 'PARSE ERROR', e.message); continue; }
  const edits = []; // {at, len, key, text, tpl}
  const handleRange = (start, end, tpl, quote) => {
    const raw = src.slice(start, end);
    const re = />([^<>`$]*?)(?=<|$)/g;   // text after a '>' up to the next '<' or the end of this chunk
    let m;
    while ((m = re.exec(raw))) {
      const seg = m[1];
      const text = seg.trim();
      if (!text || /[\\\n]/.test(text)) continue;
      // only whole segments that end at a '<' (not at a chunk boundary that continues with an expression)
      const after = raw[m.index + 1 + seg.length];
      if (after !== '<') continue;
      let key = extra[text];
      if (!key) {
        const ks = (textToKeys.get(text) || []).filter((k) => allKeys || allowed.has(k));
        key = ks[0];
      }
      if (!key) continue;
      const lead = seg.length - seg.trimStart().length;
      edits.push({ at: start + m.index + 1 + lead, len: text.length, key, text, tpl, quote });
    }
  };
  walk(ast, (node) => {
    if (node.type === 'TemplateLiteral') {
      for (const q of node.quasis) handleRange(q.start, q.end, true);
    } else if (node.type === 'Literal' && typeof node.value === 'string' && node.value.includes('<')) {
      const raw = src.slice(node.start, node.end);
      if (raw.includes('\\')) return;
      handleRange(node.start + 1, node.end - 1, false, raw[0]);
    }
  });
  // drop overlaps (string literal nested inside template expression etc.)
  edits.sort((a, b) => b.at - a.at);
  const uniq = [];
  for (const e of edits) if (!uniq.length || uniq[uniq.length - 1].at >= e.at + e.len || uniq[uniq.length - 1].at !== e.at) uniq.push(e);
  let out = src;
  for (const e of uniq) {
    const call = `rakuT('${e.key}', null, '${e.text.replace(/'/g, "\\'")}')`;
    const ins = e.tpl ? '${' + call + '}' : `${e.quote} + ${call} + ${e.quote}`;
    out = out.slice(0, e.at) + ins + out.slice(e.at + e.len);
  }
  if (uniq.length) {
    try { acorn.parse(out, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true }); }
    catch (e) { console.log(rel, 'OUTPUT DOES NOT PARSE — not written', e.message); continue; }
  }
  console.log(`${rel}: ${uniq.length} text nodes`);
  if (process.argv.includes('--verbose')) uniq.slice().reverse().forEach((e) => console.log(`   ${e.key}  "${e.text}"`));
  total += uniq.length;
  if (write && uniq.length) fs.writeFileSync(p, out, 'utf8');
}
console.log('total', total);
