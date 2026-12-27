# Otomatik fatura (Trendyol → e-Arşiv taslağı)

13 Kas 2026. BB'nin isteği: faturalar elle değil, birkaç günde bir otomatik
kesilsin; fatura başına yapay zekâ maliyeti sıfıra yakın olsun. Bu iş sunucuda
çalışır, Claude'u hiç çağırmaz; maliyeti sıfırdır.

## BUGÜNKÜ DÜZEN (27 Ara 2026) — aşağıdaki "sabah/akşam turu", "cron" ve "anahtar" anlatımları tarihçedir

BB: "ben panelden ne zaman neye basarsam onu yapsın, sadece imza bana kalsın,
otomatik hiçbir şey yapmasın, zamanlı olarak bir iş yapmasın."

- GİB'e yalnız paneldeki düğmeyle girilir. Tek kapı `gibGiris()`; iki şart
  (`gibAnahtari.ts`): düğmeler açık (`alert_state` `gib_giris` = `dugme`) VE iş
  `dugmeyle()` içinde, yani yönetici oturumlu POST'tan geliyor. Cron, GET ve
  sayfanın açılması GİB'e gidemez. Eski `acik` değeri hiçbir şey açmaz.
- Her düğme yalnız kendi işini yapar ve çıkar:
  `POST /api/fatura?islem=kes` (taslak) · `?islem=yukle` (imzalıları yükle) ·
  `POST /api/fatura/iade?islem=goster | taslak | iptal` ·
  `POST /api/fatura/trendyol?islem=onizle | kes | gonder`.
- İptal talebi taslak değildir: ekranda fatura fatura listelenir, ikinci onay
  istenir; sunucu yalnız onaylanan sipariş+belge çiftine yollar.
- Zamanlanmış tek iş 07.10 ve 18.10 hatırlatması: Trendyol'da ve sitede faturası
  görünmeyen siparişleri okur, liste değiştiyse posta atar. GİB'e girmez.
- 07.25 (iade) ve 07.35 (Trendyol talepleri) işleri, otomatik yükleme anahtarı ve
  `?pdf=` önizlemesi kaldırıldı. Yükleme denetimlerinin hepsi aynen duruyor.
- Test: `src/lib/fatura/__testler__/gibKapisi.test.mts` (sahte ağ).

## Ne yapar

Her gün iki kez (vercel.json: 04:10 UTC = 07:10 TR ve 15:10 UTC = 18:10 TR; akşam turu 14 Kas 2026'da, imzadan sonra yükleme beklemesin diye eklendi) `/api/fatura`:

1. Trendyol'dan son 13 günün sipariş paketlerini okur (salt okuma).
2. GİB e-Arşiv Portal'a girer, son 21 günün belgelerini okur. Notunda sipariş
   numarası geçen her sipariş "faturası var" sayılır.
3. Faturası olmayan ve durumu yeni / işleme alınan / taşımada / teslim edilmiş
   olan siparişlere **taslak** fatura açar (imzasız, "Onaylanmadı").
4. BB'nin imzaladığı faturaları denetleyip Trendyol'da kendi siparişine
   yükler (14 Kas 2026'dan; yükleme anahtarı açıksa — aşağıda).
5. BB'ye özet maili atar: açılan taslaklar, yüklenenler, elle bakılacaklar,
   uyarılar.

İmza BB'de: e-Arşiv Portal, Düzenlenen Belgeler, taslakları seç, GİB İmza
(tek SMS). İmzadan sonraki ilk turda fatura Trendyol'a kendiliğinden gider.

## Fatura biçimi

BB'nin elle kestiği örneklerden birebir (GIB2026000000001 ve 003):

| | Normal satış | Mikro ihracat |
|---|---|---|
| Tip | SATIS | ISTISNA |
| Alıcı | TCKN 11111111111, ad soyad, adres | aynı, ülke yabancı |
| Kalem | Trendyol'daki ürün adı ("… NBB094, Standart") | aynı + GTİP 711719009029 |
| Birim fiyat | faturalanacak tutar / 1,2 | faturalanacak tutar |
| KDV | %20 | %0 |
| Not | `YALNIZ: <yazıyla>` + `SİPARİŞ NO:<no>` | 3065 s. KDV K. 11/1-a ve 12 istisna metni, İstisna Kodu 301, Sipariş No, Toplam Tutar yazıyla |

Kurumsal fatura isteyen siparişte alıcının vergi numarası ve vergi dairesi
kullanılır (10 hane VKN için unvan; 11 hane için ad soyad).

Tutar Trendyol'un "Faturalanacak Tutar"ıdır. Bunun için satış fiyatından hem
satıcı indirimi hem de Trendyol'un karşıladığı indirim düşülür. Trendyol'un
karşıladığı kısım Trendyol'a ayrıca faturalanır; bu sistem onu kesmez.

%20 KDV'de bazı tutarlar kuruşu kuruşuna kurulamıyor (391,65 için
326,38 + 65,28 = 391,66). Bu durumda satır başına 1 kuruşa kadar farka
izin verilir.

## Kesmediği durumlar

Bu durumlarda sistem fatura açmaz, siparişi mailde "elle" olarak bildirir:

- siparişin birden çok paketi var;
- siparişte iptal ya da iade edilmiş satır var;
- para birimi TL değil;
- satır tutarları faturalanacak tutarı tutmuyor;
- kurumsal fatura istenmiş ama vergi numarası ya da vergi dairesi eksik;
- GİB taslağı reddetti (örneğin alıcı e-Fatura mükellefi).

Mikro ihracatın ISTISNA taslağı BB'nin GIB…001 faturasının alan yapısıyla
kuruldu, ancak sistem henüz canlıda bir mikro ihracat taslağı açmadı. İlk
mikro ihracat siparişinde taslağın gerçekten açıldığı ve doğru göründüğü
mailden ve portaldan kontrol edilmeli.

## Mükerrer koruması

- GİB'deki her belge (taslak, imzalı, silinmiş, iptal) sayılır. BB'nin sildiği
  bir taslak geri açılmaz.
- Kesme turu kalıcı kilitle tekleşir: `alert_state` tablosundaki
  `fatura_kilit` satırı, ömrü 10 dakika. Kilit taramadan önce alınır.
- Bir belgenin notu okunamazsa tur hiç kesmeden biter.
- Bir turda en fazla 20 taslak açılır.

## Kurulum (BB)

Vercel → nb-steelora → Settings → Environment Variables (Production):

| Değişken | Değer |
|---|---|
| `GIB_KULLANICI` | e-Arşiv Portal (İnteraktif Vergi Dairesi) kullanıcı kodu |
| `GIB_SIFRE` | aynı girişin şifresi |
| `FATURA_OTOMATIK` | `evet` — her sabahki tur açılır; silinirse ya da başka bir değer girilirse tur kapanır |

Şifre yalnız sunucuda durur; hiçbir yere yazılmaz, loglanmaz. Vercel hesabına
erişen herkes bu bilgiyle fatura kesebilir; Vercel hesabının iki adımlı
doğrulaması açık olmalı.

## Deneme

- Önizleme: panel oturumu açıkken `GET /api/fatura`. Neyin kesileceğini JSON
  olarak gösterir, hiçbir şey açmaz. GİB bilgisi girilmişse girişi de dener;
  bağlantının çalıştığı buradan anlaşılır.
- Şimdi kes: panel oturumuyla `POST /api/fatura`. Sabahki turla aynı işi
  yapar, anahtar kapalı olsa da çalışır.

Panel karşılığı (30 Kas 2026): `/panel/fatura` — üç adım: "Faturaları kes" (POST /api/fatura), "GİB'i aç" (imza BB'de), "Trendyol'a yükle" (POST /api/fatura?yukle=evet). Açılışta önizleme okunur (kesilecek / imza bekleyen / yüklenecek sayıları). Ekranda kişi adı yok; sonuç ayrıca maille gelir. Masaüstünde `NB Fatura.webloc` kısayolu bu sayfayı açar.

## Trendyol'a yükleme (14 Kas 2026)

BB'nin isteği: imzadan sonra Trendyol'a yüklemeyi de sistem yapsın; ama
yanlış siparişe yanlış fatura yüklemek başkasının kimlik ve adres bilgisini
üçüncü kişiye vermek demek, cezası ağır. Bu yüzden yükleme şüphede durur:
bir denetim bile geçmezse fatura yüklenmez, mailde "elle" olarak yazılır.

### Yol: PDF dosyası (14 Kas 2026, BB'nin kararı)

İlk kurulumda fatura bağlantısı yolu yazıldı (fatura sayfası sitede, bağlantı
Trendyol'a). Aynı gün BB PDF'yi sordu; değerlendirme: yanlış eşleşme riski
biçimden bağımsız (aşağıdaki denetimler ikisinde de aynı), PDF'de Trendyol
dosyayı kendisi saklar ve "bağlantı 8 yıl açık kalmalı" yükümlülüğü doğmaz;
BB'nin elle yaptığıyla da aynı. Bağlantı yoluyla hiçbir fatura gönderilmedi
(anahtar o arada hiç imzalı faturayla çalışmadı); o kod kaldırıldı.

- Görüntü GİB'in kendi HTML'idir (`EARSIV_PORTAL_FATURA_GOSTER`, portalın
  "Görüntüle" düğmesi), hiç değiştirilmez.
- Sunucuda başsız Chromium'da açılıp A4 PDF'ye yazdırılır (`lib/fatura/pdf.ts`,
  `@sparticuz/chromium` + `puppeteer-core`; next.config'de paket dışı ve
  ikilileri yalnız `/api/fatura` işlevinde). Sayfa dışarıya istek atamaz.
- PDF denetimi: karekod çizilmiş, yazdırılan sayfanın görünen metninde belge
  numarası ve ETTN var, Trendyol'a gidecekse GİB'in "İMZASIZ" filigranı yok,
  çıktı gerçekten PDF, 5 KB–9,5 MB, 1–3 sayfa. (GİB filigranı istekteki onay
  durumuna göre basıyor; asıl güvence listede belgenin "Onaylandı" olması.)
- Dosya adı sipariş numarası (`11808648857.pdf`), BB'nin elle yüklerken
  kullandığı gibi.
- `POST /integration/sellers/{id}/seller-invoice-file` (multipart:
  shipmentPackageId + file; mikro ihracatta invoiceDateTime ve invoiceNumber
  da). Trendyol dosyayı saklar ve müşteriye kendisi iletir.
- **Geri alınamaz**: Trendyol'da gönderilen dosyayı silen bir uç yok. Yanlış
  yükleme şüphesinde tek yol Trendyol satıcı desteği; bu yüzden denetimler
  şüphede yüklemeyi durdurur.

### Denetimler (hepsi geçmeli; lib/fatura/eslesme.ts, yukleme.ts)

1. Siparişi anan TEK bir GİB belgesi var ve imzalı ("Onaylandı"). Birden
   çok belge (silinmiş taslak dahil) varsa elle.
2. Sipariş tek paketli.
3. Belge numarası Trendyol biçiminde (3 harf/rakam + 13 rakam); listedeki
   numara ve ETTN ile ayrıntıdaki aynı.
4. Belgenin notunda tek bir sipariş numarası var ve o, bu sipariş.
5. Paketten şimdi yeniden hazırlanan fatura ile GİB'deki belge alan alan
   aynı: fatura tipi, para birimi, alıcı VKN/TCKN, adı, soyadı, unvanı
   (listedeki Alıcı sütunu da), kalem sayısı, her kalemin adı ve miktarı,
   ödenecek tutar (kuruşu kuruşuna), Trendyol'un faturalanacak tutarı.
   Ad karşılaştırmasında yalnız boşluk, büyük/küçük harf ve I/İ farkı yok
   sayılır.
6. Fatura tarihi siparişten önce değil, gelecekte değil.
7. GİB görüntüsünde belge numarası ve ETTN geçiyor.
8. Yüklemeden hemen önce Trendyol'dan sipariş taze okunur: tek paket, aynı
   paket no, faturası yok, durumu uygun; 5–6 taze paketle yeniden yapılır.
9. PDF denetimi (yukarıda); geçmezse yüklenmez.
10. Trendyol "pakete daha önce fatura gönderilmiş" derse elle; ret → hata.
    Cevap belirsizse (zaman aşımı) mailde yazılır; sonraki tur pakete bakar.
11. Gönderimden sonra paket yeniden okunur: faturası görünüyor mu.
12. Trendyol'un SAKLADIĞI dosya geri okunur (`lib/fatura/dosyaDogrula.ts`,
    14 Kas 2026): paketin `invoiceLink` adresindeki PDF indirilir, görünür
    metni çözülür; içinde TEK bir GİB belge numarası olmalı ve o, yüklenen
    belge olmalı; ETTN görünüyorsa yüklenenin ETTN'i; 1–3 sayfa; "İMZASIZ"
    yok. Ağ hatasında bir kez yeniden denenir. Doğrulanamazsa ya da tutmazsa
    o turda başka yükleme yapılmaz, otomatik yükleme KAPANIR ve özet maili
    "Fatura yükleme durduruldu: kontrol gerekiyor" başlığıyla gider.
    Neden: pakette fatura görünmesi, doğru dosyanın doğru pakete gittiğini
    kanıtlamaz. Elle günlük denetimin (token maliyeti fatura başına ~10–30
    TL) yerini aldı; sunucuda fatura başına birkaç yüz milisaniye.

Tur başına en çok 10 yükleme; rotanın 60 sn sınırı yüzünden 40. saniyeden
sonra yeni yükleme başlatılmaz, kalan sonraki tura kalır.

### Anahtar ve önizleme (panel oturumuyla)

- Önizleme `GET /api/fatura`: `yuklenecek` (imzalı ve denetimden geçen),
  `imzaDenetimi` (imza bekleyen her taslak imzalansa geçer mi), `elle`
  nedenleri, `otomatikYukleme` (anahtarın durumu). Hiçbir şey yazmaz.
- Bir siparişin Trendyol'a gidecek PDF'si: `GET /api/fatura?pdf=<sipariş no>`
  (aynı denetimler; imzasız taslağınki de gösterilir).
- Sabah turunun yüklemesi: `POST /api/fatura?yukleme=ac` / `?yukleme=kapat`.
  Anahtar veritabanında (`alert_state`, `fatura_yukle`); kapatmak o an
  etkilidir. Satır yoksa kapalıdır.
- Şimdi yükle: `POST /api/fatura?yukle=evet` (anahtara bakmaz).
- Trendyol'daki dosyanın içeriği: `GET /api/fatura?dosya=<sipariş no>` →
  belge numaraları, ETTN, sayfa, filigran (kişisel veri dönmez). Sipariş son
  13 gün içinde olmalı.

Panel karşılığı: buton yok; sonuç maille gelir.

## Trendyol'a kesilen faturalar (26 Kas 2026)

Trendyol bazen satıcıdan kendi adına fatura ister (Finans → Fatura Listeleme →
"Trendyol'a Kesmem Gereken Faturalar"): kupon/promosyon fatura farkı, kargo
tazmini. Ekran bir **Fatura Kodu**, KDV oranı ve KDV dahil tutar verir; kural
"faturayı kendi sisteminizden kesin, notuna Fatura Kodunu yazın, belge
yüklemeyin — e-fatura sisteminden otomatik okunur". Yukarıdaki otomatik iş
bunları kesmez; bunlar için ayrı, yalnız panel oturumuyla çağrılan yol var:

- Önizleme `GET /api/fatura/trendyol?kod=…&tutar=…&oran=…&kalem=…&kaynak=…&kaynakTarih=gg/aa/yyyy`
  — hiçbir şey yazmaz. Taslak `POST` aynı parametreler + `onay=evet`.
- **Alıcı elle yazılmaz:** daha önce Trendyol'a kesilmiş imzalı bir belgeden
  (`kaynak`, ör. Haziran 2026'nın GIB2026000000429'u) sunucuda kopyalanır.
  Kaynak imzalı değilse, alıcısı 10 haneli vergi numaralı ve unvanında
  TRENDYOL geçen bir şirket değilse, vergi dairesi ya da adres boşsa durur.
- Tip SATIS, tek kalem, 1 adet; KDV %1/%10/%20 (istisnalı %0 bu yoldan
  kesilmez). Tutar matrah + KDV'ye kuruşu kuruşuna bölünmezse durur
  (22,97 → 19,14 + 3,83).
- Not: `Fatura Kodu: <kod>` + `YALNIZ: <yazıyla tutar>`. Notta sipariş
  numarası olmadığı için otomatik işin sipariş eşlemesine girmez.
- Çift kesim yok: kodun tarihinden bugüne GİB'deki her belgenin notu okunur;
  kod bir belgede (taslak, imzalı, silinmiş) varsa ikinci kez kesilmez.
  Otomatik işle aynı kilit kullanılır.
- Taslak imzasız açılır; BB GİB İmza ile imzalar. Yükleme adımı yoktur.
- **Kaynak belge şimdiki GİB hesabında olmalı.** Haziran 2026'nın
  GIB2026000000429'u eski firmanın hesabında kaldı (şirket devri, Kasım 2026;
  yeni hesabın numaraları GIB2026000000001'den başlıyor) — 26 Kas'ta 5 Mayıs –
  28 Temmuz aralığında arandı, yok. Bu yüzden ilk fatura (KRM_1181208_251126,
  22,97 TL) BB tarafından portalda elle kesilir; alıcı Trendyol ekranındaki
  "Şirket Bilgilerini Gör"den. Sonrakilerde kaynak olarak o belge verilir.

Kod: `lib/fatura/trendyolaFatura.ts` (saf, testli),
`lib/fatura/trendyolaFaturaIsi.ts`, `app/api/fatura/trendyol/route.ts`.

## Sonraki adımlar (henüz yok)

- İmza: portalın SMS imzası (kodu BB girer) panelden toplu yapılabilir.
- Siparişten 13 gün sonra imzalanan fatura sabah turunun penceresinin
  dışında kalır (Trendyol tek sorguda 2 hafta veriyor); o durumda elle
  yüklenir. Gerekirse pencere ikiye bölünerek genişletilir.

## nbsteelora.com siparişleri (30 Kas 2026)

BB: "nbsteelora.com siparişi varsa onu da otomatik kesip imza sonrası
yüklesin (hem sabah akşam, hem panelden)". Aynı tur, aynı kilit, aynı düğmeler.

- Kaynak: sitenin `orders` tablosu (`lib/fatura/siteSiparis.ts`). Yalnız
  **1 Ara 2026 00.00'dan** sonra verilen, son 13 günün siparişleri; durumu
  paid / preparing / shipped / delivered, iadesi yok, test numarası değil.
  Daha eski siparişler otomatik kesilmez (elle kesildi ya da eski şirkette).
- Taslak Trendyol'la aynı kodla (`taslak.ts`): SATIS, %20 KDV, alıcı
  11111111111 + teslimat adındaki ad soyad, adres = mahalle + açık adres;
  kurumsal fatura isteyen siparişte `metadata.fatura` (firma, vergi dairesi,
  vergi no). Not `YALNIZ: … / SİPARİŞ NO:NBS-…` — Trendyol numaralarıyla
  karışmaz (`eslesme.ts` iki biçimi de okur). Tutar siparişin `total`ı;
  indirim kalemlere oranla, kargo ücreti varsa ayrı kalem.
- "Yükleme"nin karşılığı (`lib/fatura/siteTeslim.ts`): imzalı fatura,
  Trendyol yüklemesiyle aynı denetimlerden geçerse (tek belge, imzalı, nottaki
  tek no, alıcı/kalem/tutar alan alan, görüntüde belge no + ETTN; gönderimden
  önce sipariş veritabanından taze okunup yeniden denetlenir) PDF'i müşterinin
  sipariş e-postasına **tek bir yasal teslim maili** olarak gider ("Faturanız —
  NBS-…", pazarlama satırı yok). Siparişe `metadata.e_arsiv`
  (gonderiliyor → gonderildi, belge, ettn) yazılır; bir siparişe bir kez gider.
  Yarıda kalan ('gonderiliyor') ya da müşteri adresi olmayan / mağazanın kendi
  adresi olan sipariş elle bildirilir. Trendyol tarafı doğrulama hatasıyla
  durduysa o tur site gönderimi de yapılmaz.
- İptal ya da iade edilen site siparişinin GİB'de belgesi varsa özet maildeki
  uyarılarda çıkar (iptal faturası BB'de).
- Testler: `lib/fatura/__testler__/siteSiparis.test.mts`.

## İade belgeleri (7 Ara 2026)

BB'nin kararı: iade edilen ürün için **e-Arşiv İADE faturası** (portalda fatura
tipi İADE, alıcı asıl faturanın alıcısı, `iadeTable`'da asıl faturanın numarası
ve tarihi). Kod: `lib/fatura/iadeFatura.ts` (saf, testli), `iadeIsi.ts`,
`app/api/fatura/iade/route.ts`; panelde `/panel/fatura` → "İade belgeleri".

- Kaynak: Trendyol'da kabul edilmiş iade talepleri (claims, `Accepted`, son 42
  gün; talep başına bir belge) ve sitede ödemesi iade edilmiş siparişler
  (tamamı; kısmi görünen elle).
- Asıl fatura GİB'de notundaki `SİPARİŞ NO` ile bulunur: TEK, imzalı, SATIS
  tipinde olmalı. Kalemler, birim fiyat ve KDV asıl faturadan kopyalanır —
  tutar tahmin edilmez. Kalem adı birebir bulunamazsa, adet fazlaysa, asılda
  iskonto/ek vergi varsa ya da kısmi tutar kuruşa kurulamazsa elle.
- Not: `İADE: <asıl belge> …` / `İADE EDİLEN SİPARİŞ: …` / işaret
  (`İADE TALEBİ: <talep no>`) / `YALNIZ: …`. "SİPARİŞ NO" geçmez: iade belgesi
  satış eşlemesine girmez. İşaret GİB'de bir belgede (silinmiş dahil) varsa
  ikinci kez açılmaz.
- Cron günde bir (`/api/fatura/iade`, 04:25 UTC) taslak açar; panelde "Göster"
  önizler, "Kesilmemiş iade belgelerini kes" hemen açar. İmza BB'de.
- Eski şirketin GİB hesabında kalan faturaların iadesi "asıl satış faturası
  bulunamadı" diye elle düşer.

## Trendyol'a kesilecek faturalar — 7 Ara 2026 eki

- **Alıcı** artık Trendyol'un "Şirket Bilgilerini Gör" ekranından okunmuş
  sabit kayıt (`TRENDYOL_ALICI`, DSM Grup, VKN 3130557669, Maslak VD); kaynak
  belge parametresi isteğe bağlı kaldı.
- **%0 KDV** yalnız Trendyol ekranındaki istisna koduyla (bilinen: 351 –
  İstisna Olmayan Diğer; tazmin faturası). Taslak ISTISNA tipinde, istisna
  kodu notta (mikro ihracat taslağıyla aynı yol). İlk %0 taslakta portalın
  yanıtı doğrulanacak.
- **Neden KRM %20, TZM %0?** KRM (kupon/promosyon kurumsal fatura farkı)
  satışın bir parçası: KDV'ye tabi, %20. TZM (kargo tazmini) mal bedelinin
  tazmini, satış değil: Trendyol %0 + 351 istiyor. İkisi de doğru.
- **Liste** sunucunun okuyabileceği bir Trendyol ucu olmadığı için satıcı
  panelinden okunup kaydedilir (`trendyolTalepleri.ts`, alert_state'te tek
  satır; KDV hariç ve dahil tutar birbirini tutmazsa kayıt reddedilir).
- **Gönderim** (`trendyolaGonder.ts`): imzalı, tek, alıcısı DSM, tutarı talep
  kadar belge → PDF → ebelge@trendyol.com; kod başına bir kez.


## İadeler ve Trendyol'a kesilecekler — otomatik (7 Ara 2026)

- 8 Ara 2026 00.00'dan önce sonuçlanan iadelere sistem dokunmaz (BB bunları GİB'de iptal talebiyle kapattı).
- Siparişin tamamı iade: asıl faturaya GİB iptal talebi (`iptalTalebiOlustur`, gib.ts). İşaret: alert_state `iade_iptal:<isaret>`. GİB reddederse işaret silinir, iade "elle" listesine düşer.
- Kısmi iade: e-Arşiv İADE taslağı (iadeFatura.ts), imza BB'de.
- İptal komutu açık kaynak istemcilerden alındı (EARSIV_PORTAL_IPTAL_TALEBI_OLUSTUR / RG_IPTALITIRAZTASLAKLARI); ilk gerçek kullanımda doğrulanacak.
- Trendyol'a kesilecekler: cron 04.35 UTC. Kayıtlı ve durumu "…Bekleniyor" olan talep için belge yoksa taslak açılır; imzalıysa ve kod TZM ise PDF ebelge@trendyol.com'a gider. KRM'de e-posta yok (Trendyol okur). Talep listesi API'de yok; günlük işte panelden okunup "Talep ekle" ile kaydedilir.
