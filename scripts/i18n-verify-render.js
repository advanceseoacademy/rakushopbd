// node scripts/i18n-verify-render.js <file.ejs> ...
// Renders HEAD's version and the working-copy version in English mode and diffs the HTML.
const fs = require('fs'), path = require('path'), cp = require('child_process'), ejs = require('ejs');
const en = require('../locales/en.json');
const root = path.join(__dirname, '..');
const base = { t: (k, p) => (en[k] ?? k), lang: 'en', langPrefix: '', i18nEnabled: false, altLangUrl: null,
  seo: undefined, settings: {}, initialPage: 'home' };
let bad = 0;
for (const f of process.argv.slice(2)) {
  const abs = path.join(root, f);
  const old = cp.execSync(`git show HEAD:${f.replace(/\\/g, '/')}`, { cwd: root, encoding: 'utf8' });
  const render = (src) => ejs.render(src, base, { filename: abs, views: [path.join(root, 'views')] });
  let a, b;
  try { a = render(old); b = render(fs.readFileSync(abs, 'utf8')); } catch (e) { console.log(f, 'RENDER ERROR', e.message.split('\n')[0]); bad++; continue; }
  const norm = (s) => s.replace(/\r\n/g, '\n').replace(/&#39;/g, "'").replace(/&#34;/g, '&quot;').split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
  if (norm(a) === norm(b)) console.log(f, 'IDENTICAL English output (' + a.length + ' bytes)');
  else {
    bad++;
    const al = norm(a).split('\n'), bl = norm(b).split('\n');
    let n = 0; for (let i = 0; i < Math.max(al.length, bl.length) && n < 8; i++) if (al[i] !== bl[i]) { console.log(` L${i + 1}\n  - ${al[i]}\n  + ${bl[i]}`); n++; }
    console.log(f, 'DIFFERS');
  }
}
process.exit(bad ? 1 : 0);
