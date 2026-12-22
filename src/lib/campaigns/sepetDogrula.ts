import type { SupabaseClient } from '@supabase/supabase-js'
import type { SepetKalemi } from './hesap'
import { secenekMetni } from '@/lib/catalog/secenek'
import { yuzukOlcusu } from '@/lib/catalog/urunBilgisi'

/**
 * Sepet kalemlerinin sunucuda doğrulanması (Faz 17).
 *
 * BULUNAN AÇIK: ödeme başlatma ucu sepet ara toplamını İSTEMCİDEN gelen
 * `item.price` ile hesaplıyordu. İndirim sunucuda yeniden doğrulanıyordu ama
 * TABAN FİYAT doğrulanmıyordu — yani istekte fiyatı düşürüp ürünü ucuza almak
 * mümkündü. Artık fiyat, adet dışındaki her şey veritabanından okunuyor:
 * istemciden yalnız "hangi üründen kaç adet" bilgisi kabul edilir.
 *
 * Aynı sorgu kalemin kategorisini ve koleksiyonlarını da getirir; kapsamlı
 * kampanyalar (kategori/koleksiyon/ürün bazlı) bu bilgiye ihtiyaç duyar ve
 * onlar da istemciden gelemez.
 */

export type DogrulanmisSepet = {
  kalemler: SepetKalemi[]
  araToplam: number
  /** İstemcinin gönderdiği fiyat ile DB fiyatının ayrıştığı kalemler. */
  fiyatFarklari: { productId: string; istemci: number; sunucu: number }[]
  /** Bulunamayan / pasif ürünler — sipariş bunlarla sürdürülmez. */
  gecersizler: string[]
  /**
   * İstenen adedi stokta olmayan kalemler (22 Ara 2026). Stok hiçbir adımda
   * karşılaştırılmıyordu: stoğu 1 olan üründen 5 adet, stoğu biten üründen de
   * sipariş alınıyordu (satıştaki ürünlerin dörtte birinde tek adet var).
   * Stoğu okunamayan (null) kalem buraya girmez — bilinmeyen, yok sayılmaz.
   */
  stokYetersiz: { productId: string; ad: string | null; istenen: number; stok: number }[]
}

export async function sepetiDogrula(
  supabase: SupabaseClient,
  istemciKalemleri: { productId?: string; quantity?: number; price?: number }[]
): Promise<DogrulanmisSepet> {
  const istenen = new Map<string, number>()
  for (const kalem of istemciKalemleri ?? []) {
    const id = String(kalem?.productId ?? '').trim()
    if (!id) continue
    const adet = Math.max(0, Math.floor(Number(kalem?.quantity) || 0))
    if (adet <= 0) continue
    istenen.set(id, (istenen.get(id) ?? 0) + adet)
  }

  if (istenen.size === 0) {
    return { kalemler: [], araToplam: 0, fiyatFarklari: [], gecersizler: [], stokYetersiz: [] }
  }

  const kimlikler = [...istenen.keys()]
  const { data: urunler, error: urunHatasi } = await supabase
    .from('products_display')
    .select('id, slug, display_title, display_price, trendyol_category, gender, trendyol_barcode, trendyol_stock, variant_label, override_description, trendyol_description')
    .in('id', kimlikler)
  // 21 Kas 2026: okuma hatası "ürün bulunamadı" SAYILMAZ. Eskiden hata yutuluyor,
  // sepetteki her ürün "satışta değil" görünüyordu; artık sepet eşitlemesi
  // (lib/campaigns/sepetEsitleme) bu listeyle kalemi sepetten çıkardığı için
  // hata yükseltilir — müşterinin sepeti bir okuma hatasıyla boşalmaz.
  if (urunHatasi) throw new Error(`products_display okunamadı: ${urunHatasi.message}`)

  // Koleksiyon üyeliği ayrı tabloda (collections.product_ids) tutuluyor.
  const { data: koleksiyonlar } = await supabase
    .from('collections')
    .select('slug, product_ids')
    .eq('is_active', true)

  const koleksiyonHaritasi = new Map<string, string[]>()
  for (const k of koleksiyonlar ?? []) {
    for (const pid of (k.product_ids as string[] | null) ?? []) {
      const liste = koleksiyonHaritasi.get(pid) ?? []
      liste.push(k.slug)
      koleksiyonHaritasi.set(pid, liste)
    }
  }

  const kalemler: SepetKalemi[] = []
  const fiyatFarklari: DogrulanmisSepet['fiyatFarklari'] = []
  const gecersizler: string[] = []
  const stokYetersiz: DogrulanmisSepet['stokYetersiz'] = []

  for (const id of kimlikler) {
    const urun = (urunler ?? []).find((u: { id: string }) => u.id === id)
    if (!urun) {
      gecersizler.push(id)
      continue
    }
    const adet = istenen.get(id) ?? 0
    const sunucuFiyat = Number(urun.display_price) || 0
    const istemciFiyat = Number(
      (istemciKalemleri ?? []).find((k) => String(k?.productId ?? '') === id)?.price ?? sunucuFiyat
    )
    if (Math.abs(istemciFiyat - sunucuFiyat) > 0.009) {
      fiyatFarklari.push({ productId: id, istemci: istemciFiyat, sunucu: sunucuFiyat })
    }

    // Seçenek adın parçasıdır (22 Ara 2026): sipariş kaydında, müşteri ve
    // mağaza e-postasında yalnız "Düz Bant Yüzük" yazıyor, hangi ölçünün
    // istendiği hiçbir yerde görünmüyordu. Tek ölçüsü kalan yüzükte etiket boş,
    // ölçü açıklamadadır (yuzukOlcusu).
    const secenek = secenekMetni({ ...urun, variant_label: yuzukOlcusu(urun) ?? urun.variant_label })
    const ad = [urun.display_title, secenek].filter(Boolean).join(' · ') || undefined
    const stok = urun.trendyol_stock === null || urun.trendyol_stock === undefined ? null : Number(urun.trendyol_stock)
    if (stok !== null && Number.isFinite(stok) && adet > stok) {
      stokYetersiz.push({ productId: id, ad: ad ?? null, istenen: adet, stok: Math.max(0, stok) })
    }

    kalemler.push({
      productId: id,
      ad,
      fiyat: sunucuFiyat,
      adet,
      kategori: urun.trendyol_category ?? null,
      cinsiyet: urun.gender ?? null,
      koleksiyonlar: koleksiyonHaritasi.get(id) ?? [],
      barkod: urun.trendyol_barcode ?? null,
      // Stok kapsamı için anlık değer (Faz 22).
      stok: urun.trendyol_stock ?? null,
    })
  }

  const araToplam = Math.round(kalemler.reduce((t, k) => t + k.fiyat * k.adet, 0) * 100) / 100
  return { kalemler, araToplam, fiyatFarklari, gecersizler, stokYetersiz }
}
