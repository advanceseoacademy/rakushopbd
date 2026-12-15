-- =====================================================================
-- RakuShopBD bilingual (Bengali + English) — Supabase/PostgreSQL migration
-- STATUS: DRAFT FOR REVIEW. NOT RUN. Do not run on production until:
--   1) the owner approves, 2) a fresh DB backup exists, 3) the developer has read developer_plan.md §6.
-- Idempotent: every statement uses IF NOT EXISTS, so it can be re-run safely.
-- All new columns are NULLable with no default (metadata-only change in Postgres, no table rewrite),
-- except the 'lang' columns which have a cheap constant default.
--
-- NAMING NOTE: the existing columns products.name_bn / products.description_bn / categories.name_bn
-- ALREADY EXIST and hold ENGLISH text (legacy misnomer). So the NEW Bengali columns use a "bn_" PREFIX
-- (bn_name, bn_description ...) to avoid a collision. Nothing existing is renamed or changed.
-- Fallback rule in code: if a bn_* column is NULL/empty, show the existing English value.
-- =====================================================================
BEGIN;

-- ---------- products ----------
ALTER TABLE products ADD COLUMN IF NOT EXISTS bn_name               VARCHAR(255);
ALTER TABLE products ADD COLUMN IF NOT EXISTS bn_description        TEXT;   -- full HTML, same h2 sections: Product Description / Ingredients / How To Use
ALTER TABLE products ADD COLUMN IF NOT EXISTS bn_short_description  TEXT;   -- Product specifications table (Bengali labels)
ALTER TABLE products ADD COLUMN IF NOT EXISTS bn_ingredients        TEXT;   -- OPTIONAL: only if admin gets a separate field (today it lives inside description HTML)
ALTER TABLE products ADD COLUMN IF NOT EXISTS bn_how_to_use         TEXT;   -- OPTIONAL: same note
ALTER TABLE products ADD COLUMN IF NOT EXISTS bn_seo_title          VARCHAR(255);
ALTER TABLE products ADD COLUMN IF NOT EXISTS bn_seo_description    TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS bn_seo_keywords       VARCHAR(255);
ALTER TABLE products ADD COLUMN IF NOT EXISTS bn_image_alt          VARCHAR(255);

-- ---------- categories ----------
ALTER TABLE categories ADD COLUMN IF NOT EXISTS bn_name VARCHAR(150);

-- ---------- blog_posts ----------
-- Existing title/excerpt/content are BENGALI (published posts are Bengali). English version is the new one.
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS en_title      VARCHAR(255);
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS en_excerpt    TEXT;
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS en_content    TEXT;
-- Existing seo_* / image_alt on blog_posts are English. Bengali SEO fields (use only after the Bengali SEO-field fix):
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS bn_seo_title       VARCHAR(255);
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS bn_seo_description TEXT;
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS bn_seo_keywords    VARCHAR(255);
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS bn_image_alt       VARCHAR(255);

-- ---------- faqs ----------
ALTER TABLE faqs ADD COLUMN IF NOT EXISTS bn_question VARCHAR(500);
ALTER TABLE faqs ADD COLUMN IF NOT EXISTS bn_answer   TEXT;

-- ---------- banners ----------
ALTER TABLE banners ADD COLUMN IF NOT EXISTS bn_title VARCHAR(255);

-- ---------- order_items (optional snapshot of the Bengali name shown on tracking/account pages) ----------
ALTER TABLE order_items ADD COLUMN IF NOT EXISTS product_name_bn VARCHAR(255);

-- ---------- language remembered per record (for emails / SMS / admin) ----------
-- Existing rows were all placed on the English-only site, so the backfill value is 'en'.
ALTER TABLE orders       ADD COLUMN IF NOT EXISTS lang VARCHAR(2) NOT NULL DEFAULT 'en';
ALTER TABLE users        ADD COLUMN IF NOT EXISTS lang VARCHAR(2) NOT NULL DEFAULT 'en';
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS lang VARCHAR(2) NOT NULL DEFAULT 'en';
-- (add CHECK (lang IN ('bn','en')) later if wanted; the app validates it)

-- ---------- site_settings: NO schema change ----------
-- Bengali versions of admin-editable texts are stored as extra key/value rows named <key>_bn, e.g.
--   announcement_text_bn, footer_desc_bn, trust_1_title_bn, trust_1_sub_bn ... trust_4_sub_bn,
--   marketing_card1_title_bn, marketing_card1_desc_bn, marketing_card1_btn_bn, marketing_card2_*_bn,
--   legal_privacy_title_bn, legal_privacy_content_bn (and terms/return/preorder/points),
--   contact_address_bn, store_hours_bn, site_tagline_bn, homepage_videos_title_bn/_subtitle_bn,
--   today_deals_title_bn, today_selling_title_bn, messenger_chats_title_bn,
--   seo_home_title_bn, seo_meta_description_bn, seo_meta_keywords_bn (only after the SEO fix),
--   footer_quick_links_bn / footer_help_links_bn (JSON, same shape as the English ones).
-- Rows are created by the admin Settings screen on first save; nothing to insert here.
-- If the team prefers to pre-create them, uncomment (empty value = fall back to English):
-- INSERT INTO site_settings (setting_key, setting_value) VALUES
--   ('announcement_text_bn',''),('footer_desc_bn',''),('trust_1_title_bn',''),('trust_1_sub_bn','')
-- ON CONFLICT (setting_key) DO NOTHING;

COMMIT;

-- =====================================================================
-- VERIFY (read-only; run after the migration)
-- =====================================================================
-- SELECT table_name, column_name, data_type FROM information_schema.columns
--  WHERE table_schema='public' AND (column_name LIKE 'bn\_%' ESCAPE '\' OR column_name LIKE 'en\_%' ESCAPE '\' OR column_name IN ('lang','product_name_bn'))
--  ORDER BY table_name, column_name;
-- SELECT lang, COUNT(*) FROM orders GROUP BY lang;            -- expect all 'en'

-- =====================================================================
-- ROLLBACK (only if needed; drops the new, still-empty columns)
-- =====================================================================
-- BEGIN;
-- ALTER TABLE products DROP COLUMN IF EXISTS bn_name, DROP COLUMN IF EXISTS bn_description, DROP COLUMN IF EXISTS bn_short_description,
--   DROP COLUMN IF EXISTS bn_ingredients, DROP COLUMN IF EXISTS bn_how_to_use, DROP COLUMN IF EXISTS bn_seo_title,
--   DROP COLUMN IF EXISTS bn_seo_description, DROP COLUMN IF EXISTS bn_seo_keywords, DROP COLUMN IF EXISTS bn_image_alt;
-- ALTER TABLE categories DROP COLUMN IF EXISTS bn_name;
-- ALTER TABLE blog_posts DROP COLUMN IF EXISTS en_title, DROP COLUMN IF EXISTS en_excerpt, DROP COLUMN IF EXISTS en_content,
--   DROP COLUMN IF EXISTS bn_seo_title, DROP COLUMN IF EXISTS bn_seo_description, DROP COLUMN IF EXISTS bn_seo_keywords, DROP COLUMN IF EXISTS bn_image_alt;
-- ALTER TABLE faqs DROP COLUMN IF EXISTS bn_question, DROP COLUMN IF EXISTS bn_answer;
-- ALTER TABLE banners DROP COLUMN IF EXISTS bn_title;
-- ALTER TABLE order_items DROP COLUMN IF EXISTS product_name_bn;
-- ALTER TABLE orders DROP COLUMN IF EXISTS lang; ALTER TABLE users DROP COLUMN IF EXISTS lang; ALTER TABLE appointments DROP COLUMN IF EXISTS lang;
-- COMMIT;
