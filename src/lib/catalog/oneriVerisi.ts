import { urunAilesi, type UrunAilesi } from '@/lib/besleme/kalemler'
import { kartEtiketi } from '@/lib/cache/vitrin'
import { vitrinOku } from '@/lib/supabase/oku'
import { getSiteContent } from '@/lib/supabase/content'
import { createServiceClient } from '@/lib/supabase/service'
import type { Product } from '@/types'
import { halefBul } from './halefUrun'
import { LISTING_COLUMNS, kartAlanlari } from './listing'
import { ayniModeldekiler, benzerleriSec, birlikteOner, renkAdi, renkEsiBul, type OneriUrunu } from './oneri'
import { parcaninSeti, setParcalari, setleriOku } from './setler'
import { secenekSayisiEkle } from './variants'

/**
 * Ürün sayfası önerilerinin veritabanı katmanı (22 Ara 2026). Kurallar saf
 * dosyada (./oneri); burada katalog okunur ve seçilenler kart hâline getirilir.
 *
 * Yalnız sayfa ÜRETİLİRKEN çalışır, ziyaretçi başına değil: eski
 * /api/products/related ucu her ürün görüntülemesinde bir sunucu işlevi
 * çalıştırıyordu (ücretsiz planın sunucu süresi — docs/vercel-ucretsiz-sinir.md).
 */

/** Kartın ve seçenek şeridinin kullandığı vitrin kaydı (LISTING_COLUMNS). */
export type KartUrunu = Product & { variant_label: string | null }

/** Kuralların okuduğu alanlar — `products` tablosundan (renk ve model kodu vitrin görünümünde yok). */
export const ONERI_KOLONLARI =
  'id, slug, trendyol_title, override_title, trendyol_price, override_price, trendyol_stock, trendyol_category, trendyol_barcode, trendyol_model_code, trendyol_color, gender, material_type, variant_label, created_at'

/** Yedek aday payı: seçilenlerden biri tükendiyse sıradaki öne geçer. */
const ONERI_ADEDI = 4
const YEDEK = 2

/**
 * Katalog listesi süreç içinde iki dakika saklanır: tam tazelemeden sonra
 * tarayıcılar yüzlerce ürün sayfasını arka arkaya ürettiriyor, liste her
 * sayfada baştan okunmasın. Eskimiş stok sayfaya çıkamaz: seçilenler
 * `kartlariOku` ile o an yeniden okunur.
 */
const BELLEK_MS = 2 * 60 * 1000
let bellek: { an: number; liste: Promise<OneriUrunu[]> } | null = null

function katalog(): Promise<OneriUrunu[]> {
  if (bellek && Date.now() - bellek.an < BELLEK_MS) return bellek.liste
  const liste = (async () => {
    const { data, error } = await createServiceClient()
      .from('products')
      .select(ONERI_KOLONLARI)
      .eq('is_active', true)
      .gt('trendyol_stock', 0)
      .limit(1000)
    if (error) throw new Error(error.message)
    return data as OneriUrunu[]
  })()
  bellek = { an: Date.now(), liste }
  // Düşen okuma saklanmaz; sıradaki sayfa yeniden dener.
  liste.catch(() => {
    bellek = null
  })
  return liste
}

/**
 * Seçilenlerin güncel vitrin kayıtları, verilen sırayla; o arada tükenen düşer.
 * Sayfa, bastığı kartların etiketini taşır: ürünün fiyatı değişince bu sayfa da
 * tazelenir (lib/cache/vitrin urunleriTazele).
 */
async function kartlariOku(secilen: OneriUrunu[]): Promise<KartUrunu[]> {
  if (secilen.length === 0) return []
  const satirlar = await vitrinOku<KartUrunu>(
    'products_display',
    `select=${LISTING_COLUMNS.replace(/\s/g, '')}&id=in.(${secilen.map((u) => u.id).join(',')})&trendyol_stock=gt.0`,
    secilen.map((u) => kartEtiketi(u.slug))
  )
  if (!satirlar) throw new Error('kart verisi okunamadı')
  const kayitlar = new Map(satirlar.map((u) => [u.id, u]))
  return secilen.flatMap((s) => {
    const u = kayitlar.get(s.id)
    return u ? [kartAlanlari({ ...u }) as KartUrunu] : []
  })
}

/** "15 seçenek" satırı: onsuz kartta grubun rastgele bir harfi yazıyordu ("Harf Küpe · E"). */
const secenekli = (kartlar: KartUrunu[], hepsi: OneriUrunu[]): KartUrunu[] =>
  secenekSayisiEkle(
    kartlar.map((u) => ({ ...u })),
    hepsi.map((u) => ({ ...u, display_title: u.override_title ?? u.trendyol_title, display_price: u.override_price ?? u.trendyol_price }))
  )

/**
 * Anlık kopmada bir kez daha denenir. Yine düşerse hata yukarı gider (22 Ara
 * 2026): önerisiz, ailesiz ya da halefine yönlenmeyen hâl yedi gün önbellekte
 * kalıyordu; artık eldeki eski sayfa verilir.
 */
const ikiKez = <T>(oku: () => Promise<T>): Promise<T> => oku().catch(oku)

/** "Diğer rengi: gümüş" bağlantısı için gerekenler. */
export type RenkEsi = { slug: string; ad: string; renk: string; gorsel: string | null; listeFiyati: number }

/** Hediye setinin ya da parçasının sayfada yazılan kadarı (components/store/SetBilgisi). */
export type SetUrunu = { slug: string; ad: string; gorsel: string | null; listeFiyati: number }
/** `seti` parça sayfasında dolu: bulunduğu set. Set sayfasında null, yalnız `parcalar` dolu. */
export type SetBilgisi = { seti: SetUrunu | null; parcalar: SetUrunu[] }

/** Satıştaki ürünün sayfası: birlikte takılabilecekler, aynı modelin öteki rengi, ürün ailesi ve hediye seti. */
export const urunOnerileri = (urun: OneriUrunu) => ikiKez(() => onerileriOku(urun))

async function onerileriOku(urun: OneriUrunu): Promise<{
  birlikte: KartUrunu[]
  renkEsi: RenkEsi | null
  aile: UrunAilesi | null
  set: SetBilgisi | null
}> {
  const [hepsi, icerik] = await Promise.all([katalog(), getSiteContent()])
  const es = renkEsiBul(urun, hepsi)
  const esRengi = es ? renkAdi(es, urun) : null
  const birlikte = birlikteOner(urun, hepsi, ONERI_ADEDI + YEDEK).filter((u) => u.id !== es?.id)
  const setler = setleriOku(icerik.set_parcalari)
  const kendiParcalari = setParcalari(urun, hepsi, setler)
  const bulundugu = kendiParcalari ? null : parcaninSeti(urun, hepsi, setler)
  const setUyeleri = [...(kendiParcalari ?? []), ...(bulundugu ? [bulundugu.set, ...bulundugu.parcalar] : [])]

  const okunan = new Map([...birlikte, ...(es ? [es] : []), ...setUyeleri].map((u) => [u.id, u]))
  const kartlar = new Map((await kartlariOku([...okunan.values()])).map((u) => [u.id, u]))
  const esKaydi = es && esRengi ? kartlar.get(es.id) : undefined

  const setUrunleri = (l: OneriUrunu[]): SetUrunu[] =>
    l.flatMap((s) => {
      const u = kartlar.get(s.id)
      return u ? [{ slug: u.slug, ad: u.display_title, gorsel: u.display_images[0] ?? null, listeFiyati: Number(u.display_price) || 0 }] : []
    })
  const [seti = null] = setUrunleri(bulundugu ? [bulundugu.set] : [])
  const parcalar = setUrunleri(kendiParcalari ?? bulundugu?.parcalar ?? [])
  // O arada bir parça ya da set tükendiyse (kartlariOku düşürür) toplam yazılmaz.
  const setTam = parcalar.length > 0 && parcalar.length === (kendiParcalari ?? bulundugu!.parcalar).length && (!bulundugu || seti)

  return {
    birlikte: secenekli(birlikte.flatMap((u) => kartlar.get(u.id) ?? []).slice(0, ONERI_ADEDI), hepsi),
    aile: urunAilesi(urun, hepsi),
    set: setTam ? { seti, parcalar } : null,
    renkEsi:
      esKaydi && esRengi
        ? {
            slug: esKaydi.slug,
            ad: esKaydi.display_title,
            renk: esRengi,
            gorsel: esKaydi.display_images[0] ?? null,
            listeFiyati: Number(esKaydi.display_price) || 0,
          }
        : null,
  }
}

/**
 * Satıştan kalkan ürünün sayfası: aynı ürün yeni barkodla satıştaysa adresi,
 * değilse aynı modelin satıştaki seçenekleri ve benzer modeller.
 */
export const satistaOlanlar = (urun: OneriUrunu) => ikiKez(() => satistakileriOku(urun))

async function satistakileriOku(
  urun: OneriUrunu
): Promise<{ halefSlug: string | null; ayniModel: KartUrunu[]; benzerler: KartUrunu[] }> {
  const hepsi = await katalog()
  const halef = halefBul(urun, hepsi)
  if (halef) return { halefSlug: halef.slug, ayniModel: [], benzerler: [] }
  const model = ayniModeldekiler(urun, hepsi)
  const benzer = benzerleriSec(urun, hepsi, ONERI_ADEDI + YEDEK)
  const kartlar = await kartlariOku([...model, ...benzer])
  const modelIdleri = new Set(model.map((u) => u.id))
  return {
    halefSlug: null,
    ayniModel: kartlar.filter((u) => modelIdleri.has(u.id)),
    benzerler: secenekli(kartlar.filter((u) => !modelIdleri.has(u.id)).slice(0, ONERI_ADEDI), hepsi),
  }
}
