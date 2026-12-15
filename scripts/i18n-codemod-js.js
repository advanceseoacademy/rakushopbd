#!/usr/bin/env node
/**
 * Convert display string literals in client JS to  rakuT('key', null, 'English original').
 *   node scripts/i18n-codemod-js.js [--write] public/js/a.js public/js/b.js
 * - Exact match against locales/en.json, limited to keys whose strings_review.csv "file" lists this file.
 * - Uses an AST (acorn): never touches object keys, comparisons, case labels, selectors, attribute
 *   names, classList/dataset, etc. Flag-off behaviour is identical: rakuT returns the 3rd arg.
 */
const fs = require('fs');
const path = require('path');
const acorn = require('acorn');

const ROOT = path.join(__dirname, '..');
const en = require(path.join(ROOT, 'locales', 'en.json'));
const fileMap = require('./i18n-file-map.json');
const write = process.argv.includes('--write');
const files = process.argv.slice(2).filter((a) => !a.startsWith('--'));

const textToKeys = new Map();
for (const [k, v] of Object.entries(en)) {
  if (/\{\{/.test(v) || v.length < 2) continue;
  if (!textToKeys.has(v)) textToKeys.set(v, []);
  textToKeys.get(v).push(k);
}

const SKIP_FIRST_ARG = new Set([
  'querySelector', 'querySelectorAll', 'getElementById', 'getElementsByClassName', 'getElementsByTagName',
  'includes', 'indexOf', 'lastIndexOf', 'startsWith', 'endsWith', 'test', 'match', 'matchAll', 'replace', 'replaceAll',
  'split', 'setAttribute', 'getAttribute', 'removeAttribute', 'hasAttribute', 'toggleAttribute',
  'addEventListener', 'removeEventListener', 'dispatchEvent', 'closest', 'matches', 'contains', 'add', 'remove', 'toggle',
  'getItem', 'setItem', 'removeItem', 'hasOwnProperty', 'get', 'set', 'has', 'delete', 'append', 'localeCompare',
  'createElement', 'createElementNS', 'on', 'off', 'emit', 'trigger', 'require', 'postMessage', 'sendBeacon',
]);
// Never translate: SEO strings (owner rule 7), spec-table parser labels (match English product data),
// schema.org types, analytics event names.
const EXCLUDE_KEY = (k) => k.startsWith('seo.') || k.startsWith('product.spec_') || ['category.brand', 'checkout.purchase'].includes(k);
const SKIP_CALLEES = new Set(['trackFacebookConversion', 'fbq', 'gtag', 'push', 'trackEvent', 'fetch', 'require', 'import', 'apiFetch', 'rakuCategoryHref', 'rakuShopUrl', 'showPage', 'openCategory', 'logVisitorEvent']);

function walk(node, parent, visit) {
  if (!node || typeof node.type !== 'string') return;
  visit(node, parent);
  for (const k of Object.keys(node)) {
    if (k === 'type' || k === 'start' || k === 'end') continue;
    const v = node[k];
    if (Array.isArray(v)) v.forEach((c) => c && typeof c.type === 'string' && walk(c, node, visit));
    else if (v && typeof v.type === 'string') walk(v, node, visit);
  }
}

function skipByContext(node, parent) {
  if (!parent) return true;
  switch (parent.type) {
    case 'Property': if (parent.key === node && !parent.computed) return true; if (parent.value === node && parent.key && (parent.key.value === '@type' || parent.key.name === 'type' || parent.key.name === 'event')) return true; break;
    case 'PropertyDefinition': case 'MethodDefinition': if (parent.key === node) return true; break;
    case 'BinaryExpression': if (['==', '===', '!=', '!==', 'in'].includes(parent.operator)) return true; break;
    case 'SwitchCase': if (parent.test === node) return true; break;
    case 'MemberExpression': if (parent.property === node) return true; break;
    case 'ImportDeclaration': case 'ExportAllDeclaration': case 'ExportNamedDeclaration': return true;
    case 'ExpressionStatement': if (parent.directive) return true; break;
    case 'TaggedTemplateExpression': return true;
    case 'CallExpression': case 'NewExpression': {
      const c = parent.callee;
      const name = c.type === 'MemberExpression' && !c.computed ? c.property.name : c.type === 'Identifier' ? c.name : '';
      if (parent.arguments[0] === node && (SKIP_FIRST_ARG.has(name) || SKIP_CALLEES.has(name))) return true;
      if (name === 'rakuT') return true;
      break;
    }
    default: break;
  }
  return false;
}

let total = 0;
for (const f of files) {
  const p = path.isAbsolute(f) ? f : path.join(ROOT, f);
  const rel = path.relative(ROOT, p).replace(/\\/g, '/');
  const allowed = new Set(Object.entries(fileMap).filter(([, fl]) => fl.includes(rel)).map(([k]) => k));
  const src = fs.readFileSync(p, 'utf8');
  let ast;
  try {
    ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true });
  } catch (e) { console.log(rel, 'PARSE ERROR', e.message); continue; }
  const edits = [];
  walk(ast, null, (node, parent) => {
    let text = null;
    if (node.type === 'Literal' && typeof node.value === 'string') text = node.value;
    else if (node.type === 'TemplateLiteral' && node.expressions.length === 0) text = node.quasis[0].value.cooked;
    if (text == null) return;
    const keys = (textToKeys.get(text) || []).filter((k) => allowed.has(k) && !EXCLUDE_KEY(k));
    if (!keys.length) {
      // HTML snippet: '<option>Text</option>' or `<button>Text</button>` -> splice rakuT() around the text
      if (text.includes('<') && !skipByContext(node, parent)) {
        const raw = src.slice(node.start, node.end);
        const q = raw[0];
        const isTpl = q === '`';
        const spots = [];
        for (const [t, ks] of textToKeys) {
          const k = ks.find((x) => allowed.has(x) && !EXCLUDE_KEY(x));
          if (!k || /['"`\\&<>$]/.test(t)) continue;
          for (const form of [`>${t}<`, `="${t}"`]) {
            let i = raw.indexOf(form);
            while (i !== -1) { spots.push({ at: i + 1, len: t.length, key: k, text: t }); i = raw.indexOf(form, i + 1); }
          }
        }
        if (spots.length) {
          spots.sort((a, b) => b.at - a.at);
          let r = raw;
          for (const sp of spots) {
            const call = `rakuT('${sp.key}', null, '${sp.text}')`;
            const ins = isTpl ? '${' + call + '}' : `${q} + ${call} + ${q}`;
            r = r.slice(0, sp.at) + ins + r.slice(sp.at + sp.len);
          }
          edits.push({ start: node.start, end: node.end, key: spots.map((x) => x.key).join(','), orig: raw, replacement: r, keys: [] });
        }
      }
      return;
    }
    if (skipByContext(node, parent)) return;
    edits.push({ start: node.start, end: node.end, key: keys[0], orig: src.slice(node.start, node.end), keys });
  });
  edits.sort((a, b) => b.start - a.start);
  let out = src;
  for (const e of edits) out = out.slice(0, e.start) + (e.replacement || `rakuT('${e.key}', null, ${e.orig})`) + out.slice(e.end);
  if (edits.length) {
    try { acorn.parse(out, { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true, allowAwaitOutsideFunction: true }); }
    catch (e) { console.log(rel, 'OUTPUT DOES NOT PARSE — not written', e.message); continue; }
  }
  console.log(`${rel}: ${edits.length} replacements (${allowed.size} candidate keys)`);
  if (process.argv.includes('--verbose')) edits.slice().reverse().forEach((e) => console.log(`   ${e.key}  ${e.orig.slice(0, 70)}`));
  total += edits.length;
  if (write && edits.length) fs.writeFileSync(p, out, 'utf8');
}
console.log('total', total);
