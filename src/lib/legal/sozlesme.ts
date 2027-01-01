/**
 * Mesafeli satış onayının tek kaynağı (Faz 19).
 *
 * Mesafeli Sözleşmeler Yönetmeliği m.5 ve m.6: tüketici, sipariş vermeden
 * ÖNCE ön bilgilendirmeyi okuduğunu ve sözleşmeyi kabul ettiğini açıkça
 * beyan etmeli; satıcı bu beyanı ispatlamakla yükümlüdür. Bu yüzden onayın
 * kendisi de, onay anındaki metin SÜRÜMÜ de siparişe damgalanıyor — "müşteri
 * neyi onayladı" sorusunun cevabı yıllar sonra da elimizde olsun.
 *
 * SÜRÜM KURALI: /mesafeli-satis-sozlesmesi ya da /on-bilgilendirme-formu
 * metinlerinde ESASA ilişkin bir değişiklik yapıldığında bu tarih güncellenir.
 * Yazım düzeltmesi için değiştirmeye gerek yok.
 */
// 27.08.2026 — ESASA İLİŞKİN: "5. Teslimat" maddesi. Eski metin "Teslimat
// süresi: Sipariş onayından itibaren 1-5 iş günü" diyerek taşıma süresini
// toplam gibi sunuyordu; hazırlık (1–2 iş günü) ve taşıma (1–5 iş günü) ayrı
// ve sıralı yazıldı. Banka yansıma süresi de tek değere (3–7) oturtuldu.
// 07.11.2026 — ESASA İLİŞKİN: ödeme yöntemi. Kart ödemesi (iyzico) kapatıldı;
// ödeme, sipariş sonrası bildirilen satıcı hesabına havale/EFT ile yapılır.
// 16.11.2026 — ESASA İLİŞKİN: kartla ödeme (Tosla / Aköde) eklendi; ödeme
// maddesi iki yolu birlikte anlatır, kart seçeneği kapalıyken de doğru kalır.
// Yalnız bir yönteme tanınan indirimin o yöntemde uygulandığı yazıldı.
// (Kod 12.11.2026'da hazırlandı; canlıya alındığı gün 16.11.2026 — sürüm ve
// lib/legal/surum.ts'deki iki yürürlük tarihi bu güne çekildi, docs/tosla/PLAN.md.)
// 25.11.2026 — ESASA İLİŞKİN: cayma hakkının istisnaları. Küpe ve piercing için
// yazılan m.15/1(ç) bendi (koruyucu unsuru açılmış, iadesi hijyen açısından
// uygun olmayan ürün) metinden çıkarıldı. Metin "hijyen mührü veya koruyucu
// bantla gönderilir" diyordu; mühür hiç kullanılmadı, ürünler kapalı hediye
// kutusunda gidiyor. Ürün sayfalarındaki "14 gün içinde sebep göstermeden
// iade" vaadiyle de çelişiyordu (BB kararı, 24 Kas 2026). Tek istisna kişiye
// özel hazırlanan ürünler (m.15/1-b). Değişiklik tüketici LEHİNE olduğu için
// eski sürümü onaylamış siparişlerde de küpe/piercing iadesi reddedilmez.
// 22.12.2026 — ESASA İLİŞKİN, hepsi tüketici LEHİNE: (1) "SATICI, sipariş
// onaylanmadan önce fiyat değişikliği yapma hakkını saklı tutar" cümlesi kalktı —
// havalede para yoldayken fiyat artırılabilir diye okunuyordu, sistem de bunu hiç
// yapmıyor (Haksız Şartlar Yön. Ek-1/i). (2) İade taşıyıcıları adlarıyla yazıldı
// (MSY m.5/1-g). (3) Üye olmadan cayma yolu (kargo takip sayfası) eklendi.
// (4) "Görseller temsilidir" yerine yapay zekâ görsellerinin işaretlendiği yazıldı.
// Onaylanan her sürümün değişmeyen kopyası public/sozlesme/<sürüm>.html dosyasıdır.
// 01.01.2027 — tüketici hakem heyeti sınırı (237.000 TL, 2027). Yasal sınırın yıllık
// güncellemesi; tarafların hak ve borçları değişmedi. Metindeki sayı değiştiği için
// onaylanan kopya da yenilendi.
export const SOZLESME_SURUMU = '2027-01-01.1'

/**
 * Yasal süreler ve eşikler — TEK KAYNAK (Faz 20'de mevzuattan doğrulandı).
 *
 * Metin sayfalarında sayı ELLE YAZILMAZ; üç sayfada üç farklı süre yazılı
 * olması tam da Faz 20'de bulunan kusurdu (bir sayfa "5-10 iş günü", diğeri
 * "14 gün" diyordu). Mevzuat değişirse tek yer güncellenir.
 */

/** Cayma hakkı süresi — MSY m.9/1. Mal teslim alındığı gün başlar. */
export const CAYMA_SURESI_GUN = 14

/**
 * Tüketicinin, cayma bildiriminden SONRA malı geri gönderme süresi — MSY m.13/1.
 * 23/8/2022-31932 değişikliğiyle 10 → 14 oldu; Geçici m.1 uyarınca iki kez
 * ertelendikten sonra 1/1/2026'da yürürlüğe girdi. Sayaç teslim tarihinden
 * değil, cayma BİLDİRİMİNİN yöneltildiği tarihten işler.
 */
export const GERI_GONDERME_GUN = 14

/** Satıcının geri ödeme süresi — MSY m.12/1. Teslim masrafları dâhil. */
export const GERI_ODEME_GUN = 14

/** Azami teslim süresi — MSY m.16/1 (kişiye özel ürünler hariç). */
export const AZAMI_TESLIM_GUN = 30

/** Ayıplı maldan sorumluluk zamanaşımı — 6502 s.K. m.12/1. */
export const AYIP_ZAMANASIMI_YIL = 2

/** Ayıbın teslim anında var sayıldığı süre — 6502 s.K. m.10/1. */
export const AYIP_ISPAT_AY = 6

/**
 * Kart iadesinin bankada yansıma süresi — TEK KAYNAK (BB kararı, 27 Ağustos 2026).
 *
 * Beş yerde elle yazılıydı ve İKİ FARKLI değer dolaşıyordu: sayfalar "3–7 iş
 * günü", e-postalar "1–7 iş günü" diyordu. Doğru değer 3–7'dir.
 *
 * Bu bizim taahhüdümüz DEĞİL, bankanın süresi: metinler "bizim kontrolümüzde
 * değildir" diyerek bunu açıkça söyler. Değer değişirse burada değişir.
 */
export const BANKA_YANSIMA_IS_GUNU = { min: 3, max: 7 } as const

/** "3–7 iş günü" — uzun tire, aralık sabitten türer. */
export const BANKA_YANSIMA_LABEL = `${BANKA_YANSIMA_IS_GUNU.min}–${BANKA_YANSIMA_IS_GUNU.max} iş günü`

/** Onarım/değişim taleplerinin karşılanma süresi — 6502 s.K. m.11/4. */
export const ONARIM_DEGISIM_IS_GUNU = 30

/**
 * Tüketici hakem heyeti parasal sınırı — 2027 yılı.
 * RG 25/12/2026-33471 sayılı Tebliğ m.3 (yürürlük 1/1/2027; başvuru günü esas). İl/ilçe ayrımı 7392 sayılı Kanunla
 * kaldırıldı: TEK eşik. Her yıl yeniden değerleme oranında artar — yıl
 * başında güncelleyin.
 */
export const HAKEM_HEYETI_SINIRI_TL = 237_000
export const HAKEM_HEYETI_YILI = 2027

/**
 * Onaylanan metnin değişmeyen kopyası (22 Ara 2026). Sayfalar her zaman GÜNCEL
 * metni gösteriyor; postada "sürüm … onaylandı" yazsa da müşteri ileride o metni
 * göremezdi. Dosya public/sozlesme/ altındadır (araclar/sozlesme-kopyasi.mjs
 * üretir); sürüm yükselince yeni dosya eklenir, eskisi SİLİNMEZ.
 */
export const sozlesmeKopyasi = (surum: string) => `/sozlesme/${surum}.html`
export const SOZLESME_KOPYASI = sozlesmeKopyasi(SOZLESME_SURUMU)
/** Aynı kopyanın PDF'i: sipariş postasına eklenir (lib/emails/siparisPostasi.ts). */
export const sozlesmePdfi = (surum: string) => `/sozlesme/${surum}.pdf`

export const SOZLESME_YOLLARI = {
  onBilgilendirme: '/on-bilgilendirme-formu',
  mesafeliSatis: '/mesafeli-satis-sozlesmesi',
  caymaFormu: '/cayma-formu',
  kargoVeIade: '/kargo-ve-iade',
} as const

/**
 * Ürün görseli ve üretim toleransı (Faz 20).
 *
 * Amaç sorumluluk kaldırmak DEĞİL, beklenti yönetmek: el işçiliğinden doğan
 * küçük farklar ayıp sayılmaz, ama gerçek bir kusurda tüketicinin 6502 s.K.
 * m.11 hakları aynen saklıdır. İkinci cümle olmadan bu metin "ayıbı
 * sözleşmeyle bertaraf etme" girişimi sayılır ve haksız şart olurdu
 * (6502 m.5) — bu yüzden iki cümle ayrılmaz.
 */
export const URUN_TOLERANS_KISA =
  // 5 Eyl 2026: cümle "takılarımız el işçiliğiyle tamamlanır" diye başlıyordu.
  // Ürünler hazır alınıp kendi markamız altında satılıyor; üretim iddiası doğru
  // değildi. Hukuki etki aynı — tolerans ayıp sayılmaz, gerçek kusurda haklar
  // saklı — yalnız dayanak doğru yazıldı. Sürüm bu yüzden yükseltildi.
  'Bu ürün grubunda renk tonu, taş yerleşimi ve simetride ürünler arasında küçük farklılıklar olabilir; bunlar üretimin doğasıdır. Kırık, eksik parça ya da yanlış ürün gibi gerçek bir kusurda ayıplı mal haklarınız saklıdır.'

/**
 * Kusurlu üründe hakkın kısa hâli (6502 s.K. m.11; tamamı /kargo-ve-iade'de).
 * Yeni bir söz ya da süre değildir: kanundaki hak, satın alma düğmesinin yanında.
 */
export const KUSURLU_URUN_KISA = 'Kusurlu ya da yanlış ürün gelirse değişim ya da para iadesi; seçim sizin.'

/** Siparişe damgalanan onay kaydı. */
export type SozlesmeOnayi = {
  onaylandi: true
  surum: string
  onaylandiginda: string
  metinler: string[]
}

export function sozlesmeOnayiDamgasi(simdi: Date = new Date()): SozlesmeOnayi {
  return {
    onaylandi: true,
    surum: SOZLESME_SURUMU,
    onaylandiginda: simdi.toISOString(),
    metinler: [SOZLESME_YOLLARI.onBilgilendirme, SOZLESME_YOLLARI.mesafeliSatis],
  }
}
