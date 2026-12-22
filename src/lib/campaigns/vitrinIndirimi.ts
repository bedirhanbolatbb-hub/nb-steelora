import { birDahaDene } from '@/lib/yenidenDene'
import { cache } from 'react'
import { createServiceClient } from '@/lib/supabase/service'
import { kampanyalariYukle } from './yukle'
import { kartFiyatiGosterilsinMi, kosulRozeti, type HesapKampanyasi } from './hesap'
import { vitrinHedefi, vitrinMetni } from './vitrinMetni'
import type { RozetKapsami } from './vitrinFiyat'
import { CATEGORIES } from '@/lib/catalog/categories'

/** Kategori slug'ı → menüdeki başlık ("kupe" → "Küpe"). */
const kategoriAdi = (slug: string) => CATEGORIES.find((c) => c.slug === slug)?.title

export type VitrinIndirimi = {
  /** Kampanya kimliği — besleme, geçerlilik tarihini bununla okur. */
  id: string
  ad: string
  /** Yalnız koşulsuz kampanyada dolu: kartta indirimli fiyat bununla hesaplanır. */
  oran: number | null
  /** Koşullu kampanyada kartta yalnız bu rozet basılır ("500₺ üzeri %30"). */
  rozet: string | null
  /** Kartta üstü çizili fiyat + indirimli fiyat gösterilecek mi? */
  fiyatGoster: boolean
  /**
   * Üyelik teklifi (22 Ara 2026): yalnız üyelere, her sepette geçerli yüzde
   * kampanyada dolu. Ürün sayfası TUTARI koşul cümlesiyle yazar ("Üyelere ilk
   * siparişte ₺374,92" — bkz. vitrinFiyat `uyeFiyati`); kartta indirimli fiyat
   * yine basılmaz, herkes o fiyata ulaşamaz.
   */
  uyeTeklifi: { oran: number; ilkSiparis: boolean } | null
  /**
   * Kapsamı olan koşullu kampanyada rozet yalnız o ürünlerin kartında yazar
   * ("Kolyelerde %20" küpede çıkmaz). null = bütün ürünler. Bkz. vitrinFiyat
   * `urunKampanyasi`.
   */
  kapsam: RozetKapsami | null
  /**
   * Bu kampanyanın YANINDA yürürlükte olan üyelik teklifi (22 Ara 2026).
   * Sitede tek kampanya duyuruluyordu: ikinci bir kampanya açılınca üyelik
   * indirimi her yerden siliniyordu (ya da tersi, okuma sırasına göre).
   */
  uyelik: VitrinIndirimi | null
  /**
   * Vitrin bandına basılacak MÜŞTERİ metni (Faz 20 acil düzeltme).
   * Panel adı DEĞİL: bant "İKİNCİ SİPARİŞ KUPONU" yazıyordu. Boşsa bant
   * hiç basılmaz.
   */
  metin: string
  /** Bandın tıklama hedefi — kapsamı olan kampanyada ilgili sayfa. */
  hedef: string
  /** "… tarihine kadar" satırı için. */
  bitis: string | null
  /**
   * Kampanyanın yürürlüğe girdiği an (Faz 11F).
   * Ürün yapısal verisinde `offers.validFrom` bundan türer: indirimli fiyat
   * bu tarihte geçerli oldu. Kampanyanın başlangıcı yoksa null.
   */
  baslangic: string | null
}

/** Kampanya her üyenin her ürününde aynı oranı veriyor mu? Alt sınır, kapsam ya da ölçüt varsa hayır. */
function uyeTeklifi(k: HesapKampanyasi): VitrinIndirimi['uyeTeklifi'] {
  const oran = Number(k.deger) || 0
  const kosulsuzUyelik =
    k.sadeceUyelere &&
    !k.koduVar &&
    k.tip === 'sepet_yuzde' &&
    k.kapsam === 'sepet' &&
    !k.minSepet &&
    !k.minAdet &&
    !k.stokAzami &&
    !k.fiyatMin &&
    !k.fiyatMax
  return kosulsuzUyelik && oran > 0 ? { oran, ilkSiparis: k.ilkAlisverisMi } : null
}

/**
 * Vitrinde gösterilecek otomatik sepet indirimi (Faz 15).
 *
 * BB tüm ürünlerde %30 kampanya tanımladı ama vitrinde bunun izi yoktu:
 * müşteri indirimi ancak ödeme adımında görüyordu. Burada, sepet alt sınırı
 * OLMAYAN (yani her sepette geçerli) yüzde tipi otomatik kampanyanın oranı
 * okunur; kart ve ürün sayfası üstü çizili fiyatı buna göre basar.
 *
 * Alt sınırı olan kampanyalar dışarıda bırakılır — "her üründe %30" demek
 * yanıltıcı olurdu. Tutarın kendisi yine tek motordan (pricing.ts) hesaplanır;
 * burası yalnız görsel işaret üretir.
 */
async function indirimiOku(simdi?: Date): Promise<VitrinIndirimi | null> {
  const supabase = createServiceClient()
  // `simdi` yalnız simülasyon içindir: bir kampanyanın bitişinden sonra
  // vitrinin ne göstereceğini CANLI VERİYE DOKUNMADAN ölçebilmek için
  // (bkz. __testler__/kampanyaBitisi.sim.mts). Üretimde hiç geçilmez.
  const { otomatikler } = await kampanyalariYukle(supabase, simdi)
  if (otomatikler.length === 0) return null

  // Banda basılacak metin kampanyanın kendi `banner_text` alanından gelir;
  // yoksa tip+değer+kapsamdan üretilir. Panel adına ASLA düşülmez.
  const vitrinKaydi = async (k: HesapKampanyasi, fiyatGoster: boolean): Promise<VitrinIndirimi> => {
    const { data } = await supabase
      .from('campaigns')
      .select('banner_text, ends_at, starts_at')
      .eq('id', k.id)
      .maybeSingle()
      .throwOnError()
    return {
      id: k.id,
      ad: k.ad,
      oran: fiyatGoster ? Number(k.deger) || null : null,
      rozet: fiyatGoster ? null : kosulRozeti(k, kategoriAdi),
      fiyatGoster,
      uyeTeklifi: uyeTeklifi(k),
      kapsam: await rozetKapsami(supabase, k),
      uyelik: null,
      metin: vitrinMetni(k, data?.banner_text, kategoriAdi),
      hedef: vitrinHedefi(k),
      bitis: data?.ends_at ?? null,
      baslangic: data?.starts_at ?? null,
    }
  }

  const uyelikKampanyasi = otomatikler.find((k) => uyeTeklifi(k))

  // Koşulsuz kampanyalar öncelikli: kartta gerçek fiyat gösterilebilen tek
  // grup onlar. Yoksa koşullu kampanyalardan biri rozet olarak basılır.
  const kosulsuz = otomatikler
    .filter((k) => kartFiyatiGosterilsinMi(k))
    .sort((a, b) => (Number(b.deger) || 0) - (Number(a.deger) || 0))[0]
  if (kosulsuz) {
    const genel = await vitrinKaydi(kosulsuz, true)
    // Üyelik teklifi yalnız herkese açık indirimden yüksekse ayrıca yazılır.
    const dahaYuksek = uyelikKampanyasi && (Number(uyelikKampanyasi.deger) || 0) > (genel.oran ?? 0)
    return dahaYuksek ? { ...genel, uyelik: await vitrinKaydi(uyelikKampanyasi, false) } : genel
  }

  // Herkese açık olan öne; üyelik teklifi onun yanında taşınır.
  const kosullu = otomatikler.filter((k) => kosulRozeti(k))
  const secilen = kosullu.find((k) => !k.sadeceUyelere) ?? kosullu[0]
  if (!secilen) return null
  const kayit = await vitrinKaydi(secilen, false)
  if (!uyelikKampanyasi || uyelikKampanyasi.id === secilen.id) return kayit
  return { ...kayit, uyelik: await vitrinKaydi(uyelikKampanyasi, false) }
}

/**
 * Yukarıdaki okumanın dışa açık hâli. Aynı çizimde tek okuma: düzen, sayfa ve
 * üst veri aynı soruyu soruyor. Anlık kopmada bir kez daha denenir; yine düşerse
 * hata yukarı gider ki sayfa teklifsiz hâliyle önbelleğe yazılmasın, eldeki eski
 * sayfa verilsin (22 Ara 2026).
 */
export const vitrinIndirimiGetir = cache((simdi?: Date) => birDahaDene(() => indirimiOku(simdi)))

/**
 * Koşullu kampanyanın hangi ürünlerin kartında yazılacağı. Koleksiyon, üye
 * ürünlerin kimliklerine çevrilir: kart koleksiyonunu bilmez, kimliğini bilir.
 * Kimlikler her sayfanın kaynağına girdiği için ilk sekiz haneleriyle taşınır.
 */
async function rozetKapsami(
  supabase: ReturnType<typeof createServiceClient>,
  k: HesapKampanyasi
): Promise<RozetKapsami | null> {
  const olcut = { stokAzami: k.stokAzami, fiyatMin: k.fiyatMin, fiyatMax: k.fiyatMax }
  if (k.kapsam === 'sepet' && !olcut.stokAzami && !olcut.fiyatMin && !olcut.fiyatMax) return null
  if (k.kapsam === 'urun') return { kapsam: 'urun', hedefler: k.hedefler.map((id) => id.slice(0, 8)), ...olcut }
  if (k.kapsam !== 'koleksiyon') return { kapsam: k.kapsam, hedefler: k.hedefler, ...olcut }
  const { data } = await supabase.from('collections').select('product_ids').in('slug', k.hedefler).throwOnError()
  const kimlikler = data.flatMap((s) => (s.product_ids as string[] | null) ?? [])
  return { kapsam: 'urun', hedefler: kimlikler.map((id) => id.slice(0, 8)), ...olcut }
}

/**
 * Panel önizlemesi (Kasım 2026): henüz başlamamış bir kampanyanın vitrinde
 * nasıl görüneceği. Kampanya başlangıcından bir dakika sonrası simüle edilir;
 * canlı veriye dokunulmaz, hiçbir müşteri bunu görmez (çağıran taraf panel
 * oturumunu doğrular). O anda yürürlükte olacak kampanya döner — başka bir
 * kampanyayla çakışıyorsa vitrinde gerçekten görünecek olan hangisiyse o.
 */
export async function kampanyaOnizlemesiGetir(id: string): Promise<VitrinIndirimi | null> {
  try {
    const supabase = createServiceClient()
    const { data } = await supabase.from('campaigns').select('id, starts_at').eq('id', id).maybeSingle()
    if (!data) return null
    const baslangic = data.starts_at ? new Date(data.starts_at).getTime() : Date.now()
    const simdi = new Date(Math.max(Date.now(), baslangic + 60_000))
    return await vitrinIndirimiGetir(simdi)
  } catch {
    return null
  }
}
