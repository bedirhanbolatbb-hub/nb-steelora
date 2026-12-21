-- Güvenlik · ürünlere dışarıdan yazma izni (22 Ara 2026)
--
-- KUSUR: `products_display` görünümü tek tablodan (products) seçtiği için
-- PostgreSQL onu kendiliğinden YAZILABİLİR sayar ve görünüm SAHİBİNİN
-- yetkisiyle çalışır; products üzerindeki satır güvenliği (RLS) bu yolda
-- uygulanmaz. anon ve authenticated rollerinde INSERT/UPDATE/DELETE izni de
-- durduğu için sitedeki herkese açık anahtarla ürün adı, fiyatı ve satış
-- durumu değiştirilebiliyordu (yerel kopyada kanıtlandı, S4-02 / S9-01).
-- Sipariş uçları fiyatı bu görünümden okuyor.
--
-- UYGULANDI: 22 Ara 2026, BB'nin açık onayıyla canlı veritabanında. Sonra
-- doğrulandı: anon ve authenticated yalnız okuyabiliyor; service_role (panel
-- ve senkron) yazabiliyor; satıştaki ürün sayısı 411, fiyatlar 249,90–899,00.
-- Son 24 saatin istek kaydında dışarıdan yazma yok.
--
-- Sitede bu görünüme ya da products tablosuna anon/authenticated rolüyle yazan
-- kod YOK; bütün yazmalar sunucuda service_role ile yapılır.

begin;
revoke insert, update, delete, truncate, references, trigger on public.products_display from anon, authenticated;
revoke insert, update, delete, truncate, references, trigger on public.products from anon, authenticated;
commit;

-- Denetim: iki rolde de oku=true, diğerleri false olmalı.
-- select t, r, has_table_privilege(r, 'public.'||t, 'SELECT') oku,
--        has_table_privilege(r, 'public.'||t, 'UPDATE') degistir
-- from unnest(array['products_display','products']) t
-- cross join unnest(array['anon','authenticated']) r;

-- GERİ ALMA (gerekirse; önerilmez):
-- grant insert, update, delete on public.products_display to anon, authenticated;
