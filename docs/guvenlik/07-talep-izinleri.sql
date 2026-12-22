-- 07 · İade/iptal talebi tablosu: üye doğrudan satır ekleyemez (22 Ara 2026)
-- ÇALIŞTIRILDI: 22 Ara 2026 ~10.45, canlı veritabanı, BB onayıyla ("Evet").
--
-- KUSUR: "Users can insert own requests" politikası, üyenin veritabanı arayüzünden
-- kendi siparişine istediği DURUMDA talep eklemesine izin veriyordu. 14 gün, tek
-- açık talep ve durum sırası kuralları atlanıyor; "ürün teslim alındı" durumundaki
-- sahte kayıt panelde ve sabah postasında "parayı geri gönderin" diye görünüyordu.
--
-- NE ZAMAN: her an. Yayındaki kod da bu tabloya service_role ile yazıyor
-- (api/account/orders/[id]/requests, api/kargo-takip/iade).
-- ETKİ: üye kendi talebini okumayı sürdürür.
begin;

drop policy if exists "Users can insert own requests" on public.order_requests;
revoke insert, update, delete, truncate on public.order_requests from anon, authenticated;

commit;

-- Kontrol: "f" dönmeli.
select has_table_privilege('authenticated', 'public.order_requests', 'insert') as uye_ekleyebilir;

-- GERİ ALMA (önerilmez):
-- grant insert on public.order_requests to authenticated;
-- create policy "Users can insert own requests" on public.order_requests for insert to authenticated
--   with check (user_id = (select auth.uid()) and exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
