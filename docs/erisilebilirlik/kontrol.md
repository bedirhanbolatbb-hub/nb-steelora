# Erişilebilirlik: yayın öncesi beş dakikalık kontrol

Yasal süre **21 Haziran 2027** (Ulaşım ve Altyapı Bakanlığı genelgesi; istenen
düzey WCAG 2.2 A). Elle ve engelli kullanıcıyla sınama da yapılıyor, o yüzden
otomatik tarama yetmez. Sepet, ödeme ya da ortak bileşen değiştiren her yayından
önce aşağıdaki yol bir kez yürünür.

## 1 · Yalnız klavye

Fareye dokunmadan, Tab / Shift+Tab / Enter / boşluk / Escape ile:

1. Ürün sayfasını aç, seçenekli üründe (yüzük, harf) seçenek seç.
2. Sepete ekle. Sepet açılınca odak içine girer.
3. `+` düğmesine iki kez bas, ürünü kaldır, "Geri al"a bas.
4. Escape ile kapat; odak sepeti açan düğmeye döner.
5. Sepetten ödemeye geç, formu boş gönder: odak ilk hatalı alana gider, hata okunur.
6. Havaleyle sipariş ver (yalnız yerel kopyada).

Her adımda odak **görünür** olmalı ve kaybolmamalı.

## 2 · Yazı büyük, ekran dar

- Tarayıcı yazısı %200: ürün sayfasında "Sepete ekle", sepette "Ödemeye geç" ekranda.
- 320 px genişlik: yana kayma yok.
- "Hareketi azalt" açık: sepet ve slayt kaymadan değişir.

## 3 · Yavaş bağlantı

Geliştirici araçlarında "Slow 4G" + "4x slowdown": sayfa görünür görünmez basılan
"Sepete ekle", menü ve arama düğmesi soluklaşır ve betikler inince çalışır
(`src/lib/ui/erkenDokunus.ts`). **React ya da Next sürümü yükselince mutlaka
sınanır:** betik React'in iç alan adına bakar.

## 4 · Ekran okuyucu

En az bir kez, Haziran 2027'den önce, gerçek iPhone'da VoiceOver ile 1. bölümdeki
yol. Sonuç tarihiyle bu dosyanın sonuna yazılır.

## Sonuçlar

| tarih | sınanan | sonuç |
|---|---|---|
| 22 Ara 2026 | klavye yolu, %200 yazı, 320 px, yavaş bağlantı | geçti; ekran okuyucu henüz denenmedi (son gün Haziran 2027) |
