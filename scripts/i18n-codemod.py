#!/usr/bin/env python3
"""
Convert hard-coded English text in EJS views to t('key') using locales/en.json (exact match only)
and prefix internal storefront links with the language prefix.

  python scripts/i18n-codemod.py [--write] [--prefer nav,header] views/partials/storefront-header.ejs ...

Without --write it prints a summary (dry run). Exact matches only, so the English output of the
site is byte-for-byte unchanged (t('en', key) === the original text).
"""
import json, re, sys, html, collections, os

args = sys.argv[1:]
write = '--write' in args
prefer = []
files = []
i = 0
while i < len(args):
    a = args[i]
    if a == '--write': pass
    elif a == '--prefer': i += 1; prefer = args[i].split(',')
    else: files.append(a)
    i += 1

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
en = json.load(open(os.path.join(ROOT, 'locales', 'en.json'), encoding='utf-8'))
by_text = collections.defaultdict(list)
for k, v in en.items():
    if '{{' in v or '<' in v: continue          # placeholders / rich text: manual
    if len(v.strip()) < 2: continue
    by_text[v.strip()].append(k)

def pick(keys):
    for p in prefer:
        for k in keys:
            if k.split('.')[0] == p: return k
    return keys[0]

SPA_EXACT = {'/account','/cart','/checkout','/wishlist','/success','/appointment','/faq','/blog','/about','/about-us','/contact','/track','/privacy-policy','/terms-and-conditions','/return-policy','/pre-order-policy','/reward-point-policy'}
def is_spa(p):
    p = p.split('?')[0].split('#')[0]
    return p == '/' or p in SPA_EXACT or re.match(r'^/(product|category|blog)/[^/]+$', p) is not None

LP = "<%= locals.langPrefix || '' %>"
stats = collections.Counter()

PROTECT = re.compile(r'<%[\s\S]*?%>|<script\b[\s\S]*?</script>|<style\b[\s\S]*?</style>|<!--[\s\S]*?-->', re.I)

def process(src):
    # Never touch EJS tags, <script>/<style> bodies or comments: swap them for placeholders.
    held = []
    def hold(m):
        held.append(m.group(0)); return f'\x00{len(held)-1}\x00'
    out = PROTECT.sub(hold, src)
    return restore(transform(out), held)

def restore(txt, held):
    return re.sub(r'\x00(\d+)\x00', lambda m: held[int(m.group(1))], txt)

def transform(out):
    # 1) internal links
    def href(m):
        q, path = m.group(1), m.group(2)
        if '<%' in path or not is_spa(path): return m.group(0)
        stats['links'] += 1
        return f'href={q}{LP}{path}{q}'
    out = re.sub(r'href=(["\'])(/[^"\']*)\1', href, out)
    # 2) attribute text
    def attr(m):
        name, q, text = m.group(1), m.group(2), m.group(3)
        key = by_text.get(html.unescape(text).strip())
        if not key or '<%' in text: return m.group(0)
        stats['attrs'] += 1
        return f"{name}={q}<%= t('{pick(key)}') %>{q}"
    out = re.sub(r'\b(placeholder|aria-label|alt|title)=(["\'])([^"\'<>]+)\2', attr, out)
    # 3) text nodes  >  Text  <
    def node(m):
        pre, text, post = m.group(1), m.group(2), m.group(3)
        key = by_text.get(html.unescape(text).strip())
        if not key: return m.group(0)
        stats['text'] += 1
        return f"{pre}<%= t('{pick(key)}') %>{post}"
    out = re.sub(r'(>\s*)([^<>%\n][^<>%]*?)(\s*<)', node, out)
    return out

for f in files:
    p = os.path.join(ROOT, f) if not os.path.isabs(f) else f
    raw = open(p, encoding='utf-8', newline='').read()
    new = process(raw)
    print(f"{f}: {'changed' if new != raw else 'no change'}")
    if write and new != raw:
        open(p, 'w', encoding='utf-8', newline='').write(new)
print(dict(stats))
