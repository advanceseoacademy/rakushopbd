/**
 * Content localization (products, categories, blog, FAQ, banners, site settings).
 * Content columns come from database/i18n-migration.sql:  bn_*  (Bengali) and blog en_* (English).
 * Caches stay language-neutral; this runs on a COPY of the data at response time (never mutates).
 * Missing Bengali => the English value is kept (fallback). SEO fields are intentionally NOT localized
 * (owner rule 7: title/description/keywords/image alt stay English until the Bengali SEO bug is fixed).
 */
const { query } = require('../config/db');

const BN_PAIRS = [
  ['name_bn', 'bn_name'], ['nameBn', 'bnName'], ['name', 'bn_name'],
  ['description_bn', 'bn_description'], ['descriptionBn', 'bnDescription'],
  ['short_description', 'bn_short_description'], ['shortDescription', 'bnShortDescription'],
  ['title', 'bn_title'],
];
const EN_PAIRS = [
  ['title', 'en_title'], ['excerpt', 'en_excerpt'], ['content', 'en_content'],
];
const CAMEL_DROP = new Set([
  'bnName', 'bnDescription', 'bnShortDescription', 'bnIngredients', 'bnHowToUse', 'bnSeoTitle', 'bnSeoDescription',
  'bnSeoKeywords', 'bnImageAlt', 'bnQuestion', 'bnAnswer', 'bnTitle', 'enTitle', 'enExcerpt', 'enContent',
]);
const isInternalKey = (k) => /^(bn|en)_/.test(k) || CAMEL_DROP.has(k);
/** Bengali SEO fields (bn_seo_title / description / keywords / image_alt) are used on /bn/ only when I18N_BN_SEO=1.
 *  Off (default): SEO stays English — see seo_name / seo_desc below, which keep client-side meta English too. */
const BN_SEO = ['1', 'true', 'on', 'yes'].includes(String(process.env.I18N_BN_SEO || '').trim().toLowerCase());
const has = (v) => typeof v === 'string' && v.trim() !== '';

/* ---- small lookup context (category + product Bengali names), cached 5 min ---- */
let ctxCache = { at: 0, categories: new Map(), products: new Map() };
async function loadContext() {
  if (Date.now() - ctxCache.at < 5 * 60 * 1000) return ctxCache;
  const next = { at: Date.now(), categories: new Map(), products: new Map() };
  try {
    for (const r of await query("SELECT slug, bn_name FROM categories WHERE bn_name IS NOT NULL AND bn_name <> ''")) next.categories.set(r.slug, r.bnName || r.bn_name);
  } catch (_) { /* columns not migrated yet: no Bengali names, everything stays English */ }
  try {
    for (const r of await query("SELECT id, bn_name FROM products WHERE bn_name IS NOT NULL AND bn_name <> ''")) next.products.set(Number(r.id), r.bnName || r.bn_name);
  } catch (_) {}
  ctxCache = next;
  return ctxCache;
}

function localizeObject(obj, lang, ctx) {
  let out = obj;
  const set = (k, v) => { if (out === obj) out = { ...obj }; out[k] = v; };
  if (lang === 'bn') {
    if ('bn_name' in obj || 'bn_seo_title' in obj) {
      if (BN_SEO) {
        for (const [t, s2] of [['seo_title', 'bn_seo_title'], ['seo_description', 'bn_seo_description'], ['seo_keywords', 'bn_seo_keywords'], ['image_alt', 'bn_image_alt']]) {
          if (t in obj && has(obj[s2])) set(t, obj[s2]);
        }
      } else if ('name_bn' in obj) {
        // keep the ENGLISH name/description available to the client-side SEO code (public/js/seo.js)
        set('seo_name', obj.name_bn);
        if (typeof obj.description_bn === 'string' && 'gallery_urls' in obj) set('seo_desc', obj.description_bn); // detail rows only (keeps list payloads small)
      }
    }
    for (const [target, src] of BN_PAIRS) {
      if (target in obj && has(obj[src]) && !(target === 'name' && ('productId' in obj))) set(target, obj[src]);
    }
    // product rows / cart items / category rows: look up by slug or id
    // FAQ: only when BOTH Bengali question and answer exist (no half-translated entries)
    if ('question' in obj && has(obj.bn_question) && has(obj.bn_answer)) { set('question', obj.bn_question); set('answer', obj.bn_answer); }
    // category rows (SELECT without bn_name): own slug -> Bengali name
    if ('name_bn' in obj && !('bn_name' in obj) && typeof obj.slug === 'string' && ('sort_order' in obj || 'sortOrder' in obj) && ctx.categories.has(obj.slug)) {
      set('name_bn', ctx.categories.get(obj.slug)); if ('nameBn' in obj) set('nameBn', ctx.categories.get(obj.slug));
    }
    // product rows selected without bn_name (e.g. cart lookups): id -> Bengali name
    if ('name_bn' in obj && !('bn_name' in obj) && typeof obj.id === 'number' && 'price' in obj && ctx.products.has(obj.id)) {
      set('name_bn', ctx.products.get(obj.id)); if ('nameBn' in obj) set('nameBn', ctx.products.get(obj.id));
    }
    const slug = obj.category_slug || obj.categorySlug;
    if (slug && ctx.categories.has(slug)) {
      if ('category_name' in obj) set('category_name', ctx.categories.get(slug));
      if ('categoryName' in obj) set('categoryName', ctx.categories.get(slug));
      if ('category' in obj && typeof obj.category === 'string') set('category', ctx.categories.get(slug));
    }
    const pslug = obj.parent_slug || obj.parentSlug;
    if (pslug && ctx.categories.has(pslug)) {
      if ('parent_name' in obj) set('parent_name', ctx.categories.get(pslug));
      if ('parentName' in obj) set('parentName', ctx.categories.get(pslug));
    }
    if ('productId' in obj && typeof obj.name === 'string' && ctx.products.has(Number(obj.productId))) set('name', ctx.products.get(Number(obj.productId)));
  } else if (lang === 'en') {
    for (const [target, src] of EN_PAIRS) {
      if (target in obj && has(obj[src])) set(target, obj[src]);
    }
  }
  for (const k of Object.keys(out)) {
    if (isInternalKey(k)) { if (out === obj) out = { ...obj }; delete out[k]; }
  }
  return out;
}

/** Settings: "<key>_bn" overrides "<key>" for Bengali requests (announcement_text_bn, footer_desc_bn, ...). */
function localizeSettings(settings, lang) {
  if (!settings || typeof settings !== 'object') return settings;
  let out = settings;
  for (const k of Object.keys(settings)) {
    if (!k.endsWith('_bn') || !has(settings[k])) continue;
    const base = k.slice(0, -3);
    if (lang === 'bn') { if (out === settings) out = { ...settings }; out[base] = settings[k]; }
  }
  return out;
}

function localizeContent(value, lang, ctx = ctxCache, depth = 0) {
  if (lang !== 'bn' && lang !== 'en') return value;
  if (!value || typeof value !== 'object' || depth > 8) return value;
  if (Array.isArray(value)) {
    let changed = false;
    const arr = value.map((v) => { const n = localizeContent(v, lang, ctx, depth + 1); if (n !== v) changed = true; return n; });
    return changed ? arr : value;
  }
  let out = localizeObject(value, lang, ctx);
  for (const k of Object.keys(out)) {
    const v = out[k];
    if (v && typeof v === 'object') {
      let n = k === 'settings' ? localizeSettings(v, lang) : v;
      n = localizeContent(n, lang, ctx, depth + 1);
      if (n !== v) { if (out === value) out = { ...value }; out[k] = n; }
    }
  }
  return out;
}

/** Bengali page is "complete" (indexable) only if the Bengali name + description exist (plan 6.3). */
function bnComplete(pageType, { product, category } = {}) {
  if (pageType === 'product') return !!product && has(product.bn_name || product.bnName) && has(product.bn_description || product.bnDescription);
  if (pageType === 'category') return !!category && has(category.bn_name || category.bnName);
  return true;
}

function clearContext() { ctxCache = { at: 0, categories: new Map(), products: new Map() }; }

module.exports = { BN_SEO, clearContext, localizeContent, localizeSettings, loadContext, bnComplete };
