-- 04 · Sipariş tablosu izinleri (22 Ara 2026)
--
-- KUSUR 1: "Users can view own orders" politikası siparişi yalnız üye kimliğiyle
-- değil, oturumdaki E-POSTA ile de açıyordu. 18 Ara'dan beri üyelik e-posta
-- doğrulaması olmadan açılıyor (api/hesap/kayit) → başkasının e-postasıyla üye
-- olan biri, o adresle verilmiş üyeliksiz siparişin ad, adres ve telefonunu
-- veritabanı arayüzünden okuyabiliyordu.
-- KUSUR 2: "allow_insert_orders" politikası herkese sipariş satırı ekletiyordu
-- (tutar ve "paid" durumu dahil). Site siparişi zaten service role ile yazıyor.
--
-- Uygulama etkisi: yok. Tarayıcı oturumuyla okunan tek yer Hesabım sayfası ve o
-- zaten user_id ile süzüyor. Diğer bütün okuma ve yazmalar service role.
begin;

alter policy "Users can view own orders" on public.orders
  using ((select auth.uid()) = user_id);

drop policy if exists "allow_insert_orders" on public.orders;

revoke insert, update, delete, truncate on public.orders from anon, authenticated;

commit;

-- Geri alma (gerekirse):
-- alter policy "Users can view own orders" on public.orders
--   using (((select auth.uid()) = user_id) or (guest_email = ((select auth.jwt()) ->> 'email')));
-- create policy "allow_insert_orders" on public.orders for insert to public with check (true);
-- grant insert, update, delete, truncate on public.orders to anon, authenticated;
