#!/usr/bin/env node
/**
 * Build the browser language bundles: public/js/i18n-bn.js, public/js/i18n-en.js
 * Contains only the keys the client scripts actually use: rakuT('key', ...) in public/js/*.js
 * plus keys listed in locales/client-extra-keys.json (if present).
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const JS = path.join(ROOT, 'public', 'js');
const used = new Set();
for (const f of fs.readdirSync(JS)) {
  if (!f.endsWith('.js') || f.endsWith('.min.js') || /^i18n-(bn|en)\.js$/.test(f)) continue;
  const src = fs.readFileSync(path.join(JS, f), 'utf8');
  for (const m of src.matchAll(/rakuT\(\s*['"]([\w.]+)['"]/g)) used.add(m[1]);
}
try {
  for (const k of require(path.join(ROOT, 'locales', 'client-extra-keys.json'))) used.add(k);
} catch (_) {}
for (const lang of ['bn', 'en']) {
  const full = require(path.join(ROOT, 'locales', `${lang}.json`));
  const en = require(path.join(ROOT, 'locales', 'en.json'));
  const out = {};
  for (const k of [...used].sort()) out[k] = full[k] != null ? full[k] : en[k];
  const body = `window.RAKU_I18N=${JSON.stringify(out)};\n`;
  fs.writeFileSync(path.join(JS, `i18n-${lang}.js`), body);
  console.log(`i18n-${lang}.js: ${used.size} keys, ${Buffer.byteLength(body)} bytes`);
}
