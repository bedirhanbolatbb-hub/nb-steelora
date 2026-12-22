-- 06 — Değerlendirme tablosunun dışarıdan okunması kapatılır (22 Ara 2026).
-- ÇALIŞTIRILDI: 22 Ara 2026 ~10.45, canlı veritabanı, BB onayıyla ("Evet").
--
-- SORUN: "Anyone can read approved reviews" kuralı onaylı satırı BÜTÜN
-- kolonlarıyla açıyor: yazanın e-postası (guest_email) ve tam adı dahil.
-- Site artık bu tabloyu yalnız sunucuda okuyor; dışarıya izin gerekmiyor.
--
-- NE ZAMAN: bu işin yayınından SONRA (eski sürüm tarayıcıdan okuyordu).
-- ETKİ: site ve panel service_role ile okur, etkilenmez.
-- GERİ ALMA: grant select on public.reviews to anon, authenticated;

begin;
revoke all on public.reviews from anon, authenticated;
commit;

-- Kontrol: iki satır da "f" dönmeli.
select r.rolname, has_table_privilege(r.rolname, 'public.reviews', 'select') as okuyabilir
from pg_roles r where r.rolname in ('anon', 'authenticated');
