-- 08 · Dışarıdan ve üye oturumuyla okuma/yazma: yalnız sitenin kullandığı kadar (22 Ara 2026)
-- ÇALIŞTIRILDI: 22 Ara 2026 ~10.45, canlı veritabanı, BB onayıyla ("Evet").
--
-- KUSUR 1: üye, siparişinin `metadata` alanını veritabanı arayüzünden okuyabiliyor;
--          orada mağazanın kendi sipariş notları ve ödeme izi duruyor.
-- KUSUR 2: her üye kampanya tablosunu, duyurulmamış kodlarıyla okuyabiliyor.
-- KUSUR 3: `products_display` görünümü ürünün "Yalnız panelde görünür" notunu
--          herkese açık anahtarla veriyor.
-- KUSUR 4: içerik ve günlük tablolarında yazma izni duruyor. Bugün satır
--          güvenliği (RLS) durduruyor; tek engel o kalmasın.
--
-- NE ZAMAN: 22 Ara yayınından SONRA. Önceki sürümün Hesabım sayfası siparişi
-- bütün alanlarıyla okuyordu; yayından önce çalıştırılırsa orası boş kalır.
-- ETKİ: site ve panel service_role ile okur ve yazar, etkilenmez.
begin;

-- 1) Sipariş: Hesabım'ın okuduğu alanlar (app/(store)/hesabim/page.tsx).
revoke select on public.orders from anon, authenticated;
grant select (id, order_number, status, total, created_at, items, shipping_address, tracking_number, user_id)
  on public.orders to authenticated;
revoke select on public.order_requests from anon;

-- 2) Kampanyalar.
revoke all on public.campaigns, public.campaign_targets, public.campaign_tiers from anon, authenticated;
drop policy if exists "Anyone can read active campaigns" on public.campaigns;
drop policy if exists "Aktif kampanya hedefleri okunur" on public.campaign_targets;
drop policy if exists "Aktif kampanya kademeleri okunur" on public.campaign_tiers;

-- 3) Görünüm: aynı kolonlar, aynı sıra; yalnız iç not boş döner. Panel notu
--    products tablosundan okur.
create or replace view public.products_display as
select
  id, slug, trendyol_id, trendyol_title, trendyol_description, trendyol_price, trendyol_stock,
  trendyol_images, trendyol_category, trendyol_barcode, override_title, override_description,
  override_price, override_images, collection_id, is_active, is_featured, badge, created_at,
  updated_at, last_synced_at, avg_rating, review_count, barcode,
  null::text as note,
  sales_count, material_type, gender,
  coalesce(override_title, trendyol_title) as display_title,
  coalesce(override_price, trendyol_price) as display_price,
  coalesce(nullif(override_images, '[]'::jsonb), nullif(trendyol_images, '[]'::jsonb)) as display_images,
  variant_label
from public.products p
where is_active = true;

-- 4) Sitenin yalnız okuduğu (ya da dışarıdan hiç dokunmadığı) tablolarda yazma.
revoke insert, update, delete, truncate on
  public.blog_posts, public.collections, public.homepage_settings, public.newsletter_subscribers,
  public.site_content, public.stock_sync_log, public.stock_sync_queue, public.sync_log
  from anon, authenticated;

commit;

-- Kontrol 1: satıştaki ürün sayısı değişmemeli, not hiç gelmemeli.
select count(*) as urun, count(note) as notlu from public.products_display;
-- Kontrol 2: hepsi "f" dönmeli.
select has_column_privilege('authenticated', 'public.orders', 'metadata', 'select') as siparis_notu,
       has_table_privilege('authenticated', 'public.campaigns', 'select') as kampanya,
       has_table_privilege('anon', 'public.site_content', 'update') as icerik_yazma;

-- GERİ ALMA (gerekirse):
-- grant select on public.orders to anon, authenticated;
-- grant select on public.campaigns, public.campaign_targets, public.campaign_tiers to authenticated;
-- create policy "Anyone can read active campaigns" on public.campaigns for select using (is_active = true);
-- görünüm: yukarıdaki tanımda "null::text as note" yerine "note".
