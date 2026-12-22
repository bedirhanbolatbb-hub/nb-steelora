/**
 * Tarayıcıdaki sepeti sunucudaki güncel fiyatla eşitler (21 Kas 2026).
 *
 * KÖK NEDEN (müşteri "ödeme yapamıyorum" dedi): sepet, ürün eklendiği andaki
 * fiyatla tarayıcıda (localStorage) saklanıyor. Fiyat sonradan değişince
 * (Trendyol eşitlemesi, fiyat güncellemesi) ödeme başlatma ucu kalemi haklı
 * olarak "fiyat değişti" diye reddediyordu (409 FIYAT_DEGISTI), ama sepetteki
 * fiyat hiçbir yerde yenilenmiyordu: müşteri her denemede aynı uyarıyı alıyor,
 * ürünü silip yeniden eklemeden ödeme yapamıyordu. Satıştan kalkan bir ürün de
 * aynı şekilde sepette kalıp ödemeyi kilitliyordu ("artık satışta değil").
 *
 * Artık sepet özeti (sepet çekmecesi, sepet sayfası, ödeme adımı) her geldiğinde
 * kalemlerin fiyatı sunucudakiyle eşitlenir, satışta olmayan kalem sepetten
 * çıkar. Tahsil edilen tutar yine YALNIZ sunucuda hesaplanır; istemcinin
 * fiyatı tahsilatta hiç kullanılmaz, yalnız karşılaştırma için gider.
 *
 * 22 Ara 2026 — iki ek:
 *  · STOK: adet stoktan fazlaysa stoğa indirilir, stoğu biten kalem çıkar.
 *    Sipariş uçları aynı karşılaştırmayı kendisi de yapar (409 STOK_YETERSIZ).
 *  · Özel fiyatı (override_price) değişen üründe satır eski, toplam yeni
 *    fiyatı gösteriyordu; ekranlar artık yalnız `display_price` okur (görünüm
 *    özel fiyatı zaten içerir), burada da tek alan güncellenir.
 *
 * Saf fonksiyon: test edilebilir, tarayıcı ve sunucu bağımlılığı yok.
 */

export type SunucuFiyati = {
  productId: string
  fiyat: number
  /** Güncel stok; okunamadıysa null/undefined — bilinmeyen stok sepete dokunmaz. */
  stok?: number | null
}

export type EsitlemeSonucu<T> = {
  items: T[]
  /** Fiyatı sunucudakiyle eşitlenen kalem sayısı. */
  fiyatiDegisen: number
  /** Satışta olmadığı ya da tükendiği için sepetten çıkarılan kalem sayısı. */
  cikarilan: number
  /** Çıkarılanların adları (biliniyorsa) — not hangi ürün olduğunu söylesin. */
  cikarilanAdlar: string[]
  /** Adedi stoğa indirilen kalemler. */
  adediAzalan: { ad: string | null; stok: number }[]
  /** Müşterinin göreceği bir değişiklik oldu mu (not basılır). */
  degisti: boolean
  /** Sepete yazılacak bir şey var mı — sessiz stok güncellemesi dahil. */
  yazilacak: boolean
}

/** Sunucudaki karşılaştırmayla AYNI eşik (lib/campaigns/sepetDogrula). */
const ESIK = 0.009

export function sepetiEsitle<
  T extends {
    product: { id: string; display_price: number; display_title?: string | null; trendyol_stock?: number | null }
    quantity: number
  },
>(
  items: T[],
  fiyatlar: SunucuFiyati[] | null | undefined,
  gecersizler: string[] | null | undefined
): EsitlemeSonucu<T> {
  const fiyatHaritasi = new Map<string, number>()
  const stokHaritasi = new Map<string, number>()
  for (const f of fiyatlar ?? []) {
    const id = typeof f?.productId === 'string' ? f.productId : ''
    const fiyat = Number(f?.fiyat)
    if (id && Number.isFinite(fiyat) && fiyat > 0) fiyatHaritasi.set(id, fiyat)
    if (id && typeof f.stok === 'number' && Number.isFinite(f.stok)) stokHaritasi.set(id, Math.max(0, f.stok))
  }
  const cikacak = new Set((gecersizler ?? []).filter((x): x is string => typeof x === 'string' && x !== ''))

  let fiyatiDegisen = 0
  let cikarilan = 0
  const cikarilanAdlar: string[] = []
  const adediAzalan: EsitlemeSonucu<T>['adediAzalan'] = []
  let stokGuncellendi = false
  const yeni: T[] = []
  for (const item of items ?? []) {
    const id = item?.product?.id
    if (!id) continue
    const ad = item.product.display_title?.trim() || null
    const stok = stokHaritasi.get(id)
    if (cikacak.has(id) || stok === 0) {
      cikarilan++
      if (ad) cikarilanAdlar.push(ad)
      continue
    }
    let kalem = item
    if (stok !== undefined && item.quantity > stok) {
      adediAzalan.push({ ad, stok })
      kalem = { ...kalem, quantity: stok }
    }
    // Kalemde duran stok eklendiği günündür; adet düğmesinin sınırı güncel olsun.
    if (stok !== undefined && item.product.trendyol_stock !== undefined && item.product.trendyol_stock !== stok) {
      stokGuncellendi = true
      kalem = { ...kalem, product: { ...kalem.product, trendyol_stock: stok } }
    }
    const sunucu = fiyatHaritasi.get(id)
    if (sunucu !== undefined && !(Math.abs(Number(item.product.display_price) - sunucu) <= ESIK)) {
      fiyatiDegisen++
      kalem = { ...kalem, product: { ...kalem.product, display_price: sunucu } }
    }
    yeni.push(kalem)
  }
  const degisti = fiyatiDegisen > 0 || cikarilan > 0 || adediAzalan.length > 0
  return {
    items: yeni,
    fiyatiDegisen,
    cikarilan,
    cikarilanAdlar,
    adediAzalan,
    degisti,
    yazilacak: degisti || stokGuncellendi,
  }
}

/** Müşteriye gösterilen tek satır — siz dili, ünlem yok. */
export function esitlemeNotu(s: {
  fiyatiDegisen: number
  cikarilan: number
  cikarilanAdlar?: string[]
  adediAzalan?: { ad: string | null; stok: number }[]
}): string | null {
  const parcalar: string[] = []
  if (s.cikarilan > 0) {
    const ad = s.cikarilan === 1 ? s.cikarilanAdlar?.[0] : undefined
    parcalar.push(
      ad
        ? `“${ad}” artık satışta olmadığı için sepetinizden çıkarıldı.`
        : s.cikarilan === 1
          ? 'Sepetinizdeki bir ürün artık satışta olmadığı için sepetten çıkarıldı.'
          : `Sepetinizdeki ${s.cikarilan} ürün artık satışta olmadığı için sepetten çıkarıldı.`
    )
  }
  const azalan = s.adediAzalan ?? []
  if (azalan.length === 1) {
    parcalar.push(
      `${azalan[0].ad ? `“${azalan[0].ad}” ürününden` : 'Sepetinizdeki bir üründen'} stokta ${azalan[0].stok} adet var; adet güncellendi.`
    )
  } else if (azalan.length > 1) {
    parcalar.push(`Sepetinizdeki ${azalan.length} ürünün adedi stoktaki adede göre güncellendi.`)
  }
  if (s.fiyatiDegisen > 0) {
    parcalar.push(
      s.fiyatiDegisen === 1
        ? 'Sepetinizdeki bir ürünün fiyatı güncellendi; tutar güncel fiyatla gösteriliyor.'
        : `Sepetinizdeki ${s.fiyatiDegisen} ürünün fiyatı güncellendi; tutar güncel fiyatla gösteriliyor.`
    )
  }
  return parcalar.length ? parcalar.join(' ') : null
}
