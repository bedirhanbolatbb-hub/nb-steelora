/**
 * "Üye olursanız %X indirim" satırının TEK KAYNAĞI (Faz 11E).
 *
 * BB üyelere özel kampanya kurduğunda site bunu görünür kılmalı — ama YALNIZ
 * böyle aktif bir kampanya varsa. Kampanya yoksa hiçbir yerde hiçbir şey
 * basılmaz: olmayan bir indirimi vaat etmek marka sesi belgesinin de
 * (docs/marka-sesi.md) ilk kuralına aykırı.
 *
 * GİZLİ KAMPANYA SIZDIRILMAZ: kod gerektiren kampanyalar bu duyuruya HİÇ
 * girmez — onların varlığı yalnız kodu verdiğimiz kişilerce bilinir.
 *
 * Bu dosya tarayıcıya da iner: veritabanı okuması ayrı dosyadadır
 * (uyelikTesvikiOku). Buraya alınınca her sayfa 50 KB ağırlaşmıştı.
 */
export type UyelikTesviki = {
  oran: number
  tip: 'percent' | 'fixed'
  ad: string
  /** Yalnız ilk siparişte mi (18 Ara 2026: cümle buna göre kurulur). */
  ilkSiparis: boolean
  /** "11 Aralık – 31 Ocak" — indirim duyurusunda tarih aralığı zorunlu. */
  tarih: string | null
  /** Başka indirimle birleşmiyor mu (koşul cümlesi bunu söyler). */
  birlesmez: boolean
}

/**
 * Ekranda basılacak kısa cümle — marka sesi: baskı yok, ünlem yok.
 *
 * Kod girilmez, üye girişiyle sepette kendiliğinden uygulanır — cümle bunu
 * açıkça söyler. 22 Ara 2026: her yerde "hoş geldiniz indirimi"; "kupon"
 * sözü müşteriye olmayan bir kodu aratıyordu. Tarih aralığı varsa sona
 * eklenir (indirim duyurusu). 'uye' ve 'bildirim' hesabı yeni açılan kişiyedir.
 */
export function uyelikTesvikCumlesi(
  t: UyelikTesviki,
  baglam: 'kayit' | 'sepet' | 'odeme' | 'kart' | 'uye' | 'bildirim'
): string {
  const deger = t.tip === 'fixed' ? `₺${t.oran}` : `%${t.oran}`
  const hangi = t.ilkSiparis ? 'ilk siparişinizde' : 'siparişlerinizde'
  const tarih = t.tarih ? ` (${t.tarih})` : ''
  if (baglam === 'kayit')
    return `Hoş geldiniz indirimi: hesabınız açılınca ${hangi} ${deger} indirim sepette kendiliğinden uygulanır, kod gerekmez${tarih}.`
  if (baglam === 'sepet')
    return `Üye olun, ${hangi} ${deger} hoş geldiniz indirimi sepette uygulansın${tarih}. Üyelik hemen açılır, e-posta onayı gerekmez.`
  if (baglam === 'kart')
    return `Üye olun, ${hangi} ${deger} indirim sepette kendiliğinden uygulansın${tarih}.`
  if (baglam === 'uye' || baglam === 'bildirim') {
    const cumle = `${t.ilkSiparis ? 'İlk siparişinizde' : 'Siparişlerinizde'} ${deger} indirim sepette kendiliğinden uygulanır`
    return baglam === 'uye' ? `Hoş geldiniz indiriminiz hazır. ${cumle}, kod gerekmez${tarih}.` : `Hesabınız açıldı. ${cumle}.`
  }
  return `Üyelere ${hangi} ${deger} hoş geldiniz indirimi var${tarih}; üye olursanız ya da giriş yaparsanız sepetinize uygulanır.`
}

/**
 * Koşul (22 Ara 2026): daha önce misafir olarak alışveriş yapan kişi üye
 * oluyor, indirim uygulanmıyor ve sebebi hiçbir yerde yazmıyordu. Kural
 * sepetOzeti.ts → musteriDurumu ile aynıdır.
 */
export function uyelikTesvikKosulu(t: UyelikTesviki): string {
  const hak = t.ilkSiparis
    ? 'İndirim, üyelerin ilk siparişinde bir kez geçerlidir. Aynı e-postayla daha önce ödemesi alınmış bir sipariş varsa uygulanmaz; iptal edilen siparişler sayılmaz.'
    : 'İndirim yalnız üyelere özeldir.'
  return t.birlesmez ? `${hak} Başka indirimle birleşmez; sepette yüksek olan uygulanır.` : hak
}
