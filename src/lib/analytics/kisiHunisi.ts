import { kaynakAdi, kaynakGrubu } from './kaynak'
import { yeniEklemeMi } from './olayMeta'

/**
 * KİŞİ bazlı huni ve yarım kalan sepetler (22 Ara 2026).
 *
 * Paneldeki "Dönüşüm hunisi" HAREKET sayar: kartı reddedilip sayfayı yenileyen
 * tek kişi iki "ödemeye başlama" üretiyordu; hangi kaynağın, hangi giriş
 * sayfasının sipariş getirdiği de görünmüyordu. Burada kişi (günlük tekil
 * ziyaretçi) her adımda en çok bir kez sayılır. Raporun zaten çektiği
 * olaylardan hesaplanır: ek sorgu, yeni olay ya da veritabanı değişikliği yok.
 *
 * "Sipariş verdi" adımı satın alma satırından DEĞİL, teşekkür sayfasının
 * (/siparis-tamamlandi) açılmasından okunur: satın alma satırı ziyaretten kopuk
 * yazılır ve havale siparişinde ancak ödeme onaylanınca düşer.
 */
type Olay = {
  event: string
  session_id: string
  occurred_at: string
  path: string | null
  referrer_host: string | null
  device: string | null
  product_id: string | null
  value: number | string | null
  meta: { js?: unknown; utm_source?: unknown; quantity?: unknown; adet?: unknown } | null
}

export type HuniSatiri = {
  ad: string
  ziyaretci: number
  urunGoren: number
  sepeteEkleyen: number
  odemeAcan: number
  siparisVeren: number
}

export type YarimSepet = {
  /** Kişinin son hareketi (ISO). */
  zaman: string
  kaynak: string
  giris: string
  cihaz: string
  urunler: { id: string; adet: number }[]
  tutar: number
  sonAdim: 'sepet' | 'ödeme sayfası' | 'kart reddedildi'
}

export type KisiHunisi = {
  toplam: HuniSatiri | null
  giris: HuniSatiri[]
  kaynak: HuniSatiri[]
  cihaz: HuniSatiri[]
  yarimSepetler: YarimSepet[]
}

type Kisi = {
  son: string
  giris: string | null
  kaynak: string | null
  cihaz: string
  /** Siteyi o gün yeni açtı (TarayiciDogrula işareti). */
  yeniAcilis: boolean
  urun: boolean
  ekledi: boolean
  odeme: boolean
  kartReddi: boolean
  siparis: boolean
  sepet: Map<string, { adet: number; birim: number }>
}

const CIHAZ_ADI: Record<string, string> = { mobile: 'Telefon', tablet: 'Tablet', desktop: 'Bilgisayar' }

/** Bu kadar süredir hareketi olmayan kişinin sepeti yarım kalmış sayılır. */
const YARIM_SEPET_MS = 30 * 60_000

/** Listede en çok bu kadar giriş sayfası; gerisi tek satırda toplanır. */
const GIRIS_SATIRI = 12

/** Giriş sayfası adı: tek tek ürün ve yazı sayfaları kendi başlığında toplanır. */
function girisAdi(yol: string | null): string {
  if (!yol) return 'Bilinmiyor'
  if (yol === '/' || yol === '/instagram') return 'Ana sayfa'
  if (yol.startsWith('/urun/')) return 'Ürün sayfaları'
  if (yol.startsWith('/blog/')) return 'Rehber yazıları'
  return yol
}

function sepetiGuncelle(sepet: Kisi['sepet'], o: Olay): void {
  if (!o.product_id) return
  const adet = Math.max(1, Number(o.meta?.quantity) || 1)
  const satir = sepet.get(o.product_id) ?? { adet: 0, birim: 0 }
  if (o.event === 'add_to_cart') {
    satir.adet += adet
    satir.birim = (Number(o.value) || 0) / adet || satir.birim
  } else {
    // Adet azaltma `meta.adet=1` taşır; işaretsiz silme satırın tamamıdır.
    satir.adet = Number(o.meta?.adet) === 1 ? satir.adet - adet : 0
  }
  if (satir.adet > 0) sepet.set(o.product_id, satir)
  else sepet.delete(o.product_id)
}

/** @param olaylar Zaman sırasıyla. */
function kisileriCikar(olaylar: Olay[]): Kisi[] {
  const kisiler = new Map<string, Kisi>()
  for (const o of olaylar) {
    // Satın alma satırının oturumu 'order:…' — bir kişi değildir.
    if (o.session_id.startsWith('order:')) continue
    let k = kisiler.get(o.session_id)
    if (!k) {
      k = {
        son: '', giris: null, kaynak: null, cihaz: '', yeniAcilis: false,
        urun: false, ekledi: false, odeme: false, kartReddi: false, siparis: false, sepet: new Map(),
      }
      kisiler.set(o.session_id, k)
    }
    k.son = o.occurred_at
    k.giris ??= o.path
    if (!k.cihaz && o.device) k.cihaz = CIHAZ_ADI[o.device] ?? o.device
    // Önce bağlantı etiketi, sonra gelinen adres; site içi dönüşler kaynak değildir.
    if (!k.kaynak) {
      const etiket = typeof o.meta?.utm_source === 'string' ? o.meta.utm_source.trim() : ''
      const ham = etiket || o.referrer_host
      if (ham && kaynakGrubu(ham) !== 'ic') k.kaynak = kaynakAdi(ham)
    }
    switch (o.event) {
      case 'page_view':
        if (Number(o.meta?.js) === 1) k.yeniAcilis = true
        if (o.path === '/odeme' || o.path === '/odeme/basarisiz') k.odeme = true
        if (o.path === '/odeme/basarisiz') k.kartReddi = true
        // Sonraki günlerde e-postadan ya da Hesabım'dan yeniden açılan sayfa sipariş değildir.
        if (o.path === '/siparis-tamamlandi' && k.odeme) k.siparis = true
        break
      case 'product_view':
        k.urun = true
        break
      case 'begin_checkout':
        k.odeme = true
        break
      case 'add_to_cart':
        if (yeniEklemeMi(o.meta)) k.ekledi = true
        sepetiGuncelle(k.sepet, o)
        break
      case 'remove_from_cart':
        sepetiGuncelle(k.sepet, o)
        break
    }
  }
  return [...kisiler.values()]
}

/** O gün siteyi yeni açmamış ve kaynağı görünmeyen kişi "doğrudan" gelmiş sayılmaz. */
export const SUREN_ZIYARET = 'Süren ziyaret'
const kaynakSatiri = (k: Kisi) => k.kaynak ?? (k.yeniAcilis ? 'Doğrudan' : SUREN_ZIYARET)

function topla(kisiler: Kisi[], ad: (k: Kisi) => string): HuniSatiri[] {
  const satirlar = new Map<string, HuniSatiri>()
  for (const k of kisiler) {
    const s = satirlar.get(ad(k)) ?? { ad: ad(k), ziyaretci: 0, urunGoren: 0, sepeteEkleyen: 0, odemeAcan: 0, siparisVeren: 0 }
    s.ziyaretci++
    if (k.urun) s.urunGoren++
    if (k.ekledi) s.sepeteEkleyen++
    if (k.odeme) s.odemeAcan++
    if (k.siparis) s.siparisVeren++
    satirlar.set(s.ad, s)
  }
  return [...satirlar.values()].sort((a, b) => b.ziyaretci - a.ziyaretci || a.ad.localeCompare(b.ad, 'tr'))
}

export function kisiHunisi(olaylar: Olay[], simdi = Date.now()): KisiHunisi {
  const kisiler = kisileriCikar(olaylar)
  const cokGirilen = new Set(topla(kisiler, (k) => girisAdi(k.giris)).slice(0, GIRIS_SATIRI).map((s) => s.ad))
  const girisSatiri = (k: Kisi) => (cokGirilen.has(girisAdi(k.giris)) ? girisAdi(k.giris) : 'Diğer sayfalar')

  return {
    toplam: topla(kisiler, () => 'Toplam')[0] ?? null,
    giris: topla(kisiler, girisSatiri),
    kaynak: topla(kisiler, kaynakSatiri),
    cihaz: topla(kisiler, (k) => k.cihaz || 'Bilinmiyor'),
    yarimSepetler: kisiler
      .filter((k) => k.sepet.size > 0 && !k.siparis && simdi - Date.parse(k.son) >= YARIM_SEPET_MS)
      .map(
        (k): YarimSepet => ({
          zaman: k.son,
          kaynak: kaynakSatiri(k),
          giris: girisAdi(k.giris),
          cihaz: k.cihaz || 'Bilinmiyor',
          urunler: [...k.sepet].map(([id, s]) => ({ id, adet: s.adet })),
          tutar: Math.round([...k.sepet.values()].reduce((t, s) => t + s.adet * s.birim, 0) * 100) / 100,
          sonAdim: k.kartReddi ? 'kart reddedildi' : k.odeme ? 'ödeme sayfası' : 'sepet',
        })
      )
      .sort((a, b) => b.zaman.localeCompare(a.zaman)),
  }
}
