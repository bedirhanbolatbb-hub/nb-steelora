import { createServiceClient } from '@/lib/supabase/service'
import { vitrinIndirimiGetir } from '@/lib/campaigns/vitrinIndirimi'
import { beslemeKalemleri, beslemeXml, type BeslemeIndirimi, type BeslemeUrunu } from '@/lib/besleme/kalemler'
import { yakinKareler, yzGorselleri } from '@/lib/besleme/gorselListeleri'
import { aramaAdresi } from '@/lib/gorsel/aramaAdresi'

/**
 * Ürün beslemesinin yanıtı: /feed.xml (Google) ve onun Pinterest'e verilen ikizi
 * (/feed.xml?kanal=pinterest, next.config.ts rewrites). İkisi aynı veriyi okur;
 * tek fark kırpılmış ilk fotoğrafın adresi:
 *   · Google    → kendi alan adımız (lib/gorsel/aramaAdresi)
 *   · Pinterest → medya deposu; bot kalkanı görsel okuyucusunu sitede durduruyor
 *
 * Hangi ürünün hangi alanlarla gideceği lib/besleme/kalemler.ts'te, başlık
 * lib/catalog/aramaBasligi.ts'te, açıklama lib/besleme/aciklama.ts'te. Tek kaynak
 * katalog, fiyat vitrinle aynı motordan.
 *
 * HATA KURALI: okuma düşerse FIRLATILIR. Next bir önceki sağlam beslemeyi
 * sunmaya devam eder ve sonraki istekte yeniden dener. Eskiden 503 yanıtı (ya
 * da ikinci sorgu düşünce renksiz, ailesiz bir besleme) bir saat önbellekte
 * kalıyordu; eksik beslemeyi okuyan Merchant Center ürünleri listeden siler.
 */
export type BeslemeKanali = 'google' | 'pinterest'

/** Bunun altında kalem çıkıyorsa veri eksik okunmuştur (katalog 400 dolayında). */
const EN_AZ_KALEM = 100

/** Merchant tarih aralığı: 2026-08-21T00:00:00.000Z/2026-08-31T20:59:00.000Z */
function tarihAraligi(baslangic: string | null, bitis: string | null): string | null {
  if (!bitis) return null
  const bas = baslangic ? new Date(baslangic) : new Date()
  const son = new Date(bitis)
  if (Number.isNaN(bas.getTime()) || Number.isNaN(son.getTime())) return null
  return `${bas.toISOString()}/${son.toISOString()}`
}

export async function beslemeYaniti(kanal: BeslemeKanali): Promise<Response> {
  const supabase = createServiceClient()

  // Renk ve model kodu görünümde yok, products tablosundan gelir.
  const [gorunum, ekler, listeler, vitrin] = await Promise.all([
    supabase
      .from('products_display')
      .select(
        'id, slug, display_title, trendyol_title, display_price, display_images, trendyol_description, override_description, trendyol_category, trendyol_stock, trendyol_barcode, gender, created_at, variant_label, material_type'
      )
      .limit(2000),
    supabase.from('products').select('id, trendyol_color, trendyol_model_code').eq('is_active', true).limit(2000),
    supabase.from('site_content').select('key, value').in('key', ['yz_gorselleri', 'besleme_gorselleri']),
    vitrinIndirimiGetir(),
  ])
  if (gorunum.error) throw new Error(`besleme: ürünler okunamadı: ${gorunum.error.message}`)
  if (ekler.error) throw new Error(`besleme: renk ve model kodu okunamadı: ${ekler.error.message}`)

  // Liste okunamazsa yapay zekâ kareleri yeniden beslemeye girerdi; bu da hata sayılır.
  if (listeler.error) throw new Error(`besleme: görsel listeleri okunamadı: ${listeler.error.message}`)

  const ek = new Map(ekler.data.map((e) => [String(e.id), e]))
  const urunler = gorunum.data.map((u) => ({
    ...u,
    trendyol_color: ek.get(String(u.id))?.trendyol_color ?? null,
    trendyol_model_code: ek.get(String(u.id))?.trendyol_model_code ?? null,
  })) as BeslemeUrunu[]

  // Yalnız herkese açık, koşulsuz kampanya beslemeye girer; üyelere özel ilk
  // sipariş indirimi girmez (Google: fiyat üyelik istemeden alınabilmeli).
  const indirim: BeslemeIndirimi =
    vitrin?.fiyatGoster && vitrin.oran
      ? { oran: vitrin.oran, aralik: tarihAraligi(vitrin.baslangic, vitrin.bitis) }
      : null

  // Kayıt yoksa ürünün kendi fotoğrafları gider.
  const liste = Object.fromEntries(listeler.data.map((s) => [s.key, s.value]))
  const kareler = yakinKareler(liste.besleme_gorselleri)
  const kalemler = beslemeKalemleri(urunler, indirim, {
    haric: yzGorselleri(liste.yz_gorselleri),
    kareler:
      kanal === 'google'
        ? Object.fromEntries(Object.entries(kareler).map(([kod, adresler]) => [kod, adresler.map(aramaAdresi)]))
        : kareler,
  })
  if (kalemler.length < EN_AZ_KALEM) throw new Error(`besleme: yalnız ${kalemler.length} kalem çıktı, yayınlanmadı`)

  return new Response(beslemeXml(kalemler), {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
