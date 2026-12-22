# Veri güvenliği olay kaydı — Aralık 2026

Kişisel Verileri Koruma Kurulu'nun 24.01.2019 tarihli ve 2019/10 sayılı kararı, veri
ihlallerinin, etkilerinin ve alınan önlemlerin kayda geçirilmesini istiyor. Bu kayıt
bir ihlal tespiti değil, kapatılan bir açığın ve yapılan kontrolün belgesidir.
Müşteri verisi içermez.

## Olay

| | |
|---|---|
| Ne | `orders` tablosunun okuma kuralı, oturum açmış kişinin e-postası siparişteki e-postayla eşleştiğinde siparişi gösteriyordu. 18 Aralık 2026'dan itibaren üyelik e-posta onayı istemeden açıldığı için, başkasının adresiyle üyelik açan biri o adrese ait misafir siparişini okuyabilirdi. |
| Ne zaman fark edildi | 21 Aralık 2026, site denetimi sırasında |
| Ne zaman kapatıldı | 22 Aralık 2026 (`docs/guvenlik/04-siparis-izinleri.sql`): okuma yalnız siparişin bağlı olduğu üyeye açık |
| Etkilenebilecek veri | Misafir siparişindeki ad, adres, telefon, e-posta, sipariş içeriği |

## Kontrol (22 Aralık 2026, canlı veritabanı, salt okuma)

1. 18 Aralık'tan sonra açılan üyeliklerden, adresi başka bir misafir siparişiyle eşleşen: **0**
   ```sql
   select u.created_at, count(*) from auth.users u
   join public.orders o on lower(o.guest_email) = lower(u.email)
   where u.created_at >= '2026-12-18' and o.user_id is distinct from u.id group by 1;
   ```
2. Aynı sürede silinen hesap (iz silinmiş olabilir mi): **0**
   ```sql
   select count(*) from public.consent_logs
   where source = 'hesap_silme' and occurred_at >= '2026-12-18';
   ```
3. Aynı sürede açılan üyelik sayısı: 2 (ikisi de hiçbir misafir siparişiyle eşleşmiyor).

## Sonuç

Açık bu yoldan kullanılmadı; kişisel verinin yetkisiz kişilerce elde edildiğine dair bir
bulgu yok. Bu nedenle Kurula ve ilgili kişilere bildirim gerekmedi (72 saatlik süre, elde
edilme öğrenildiğinde işler). Kurallar değişirse aynı iki sorgu yeniden çalıştırılır.
