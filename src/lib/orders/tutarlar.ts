import { siparisKalemleri, type SiparisSatiri } from './siparisTipi'

/**
 * Siparişin tutar dökümü — postalarda ve Hesabım'da basılan satırlar
 * (22 Ara 2026).
 *
 * KUSUR: posta ürünleri indirimsiz fiyatla, altta yalnız ödenen toplamı
 * yazıyordu ("₺549,90 · Kargo Ücretsiz · Toplam ₺412,42"); aradaki indirim
 * hiçbir yerde geçmiyordu.
 *
 * Hesap `discount_amount`tan değil, satırların KENDİSİNDEN yürür: siparişten
 * tek ürün çıkarılınca (kismiIptal) `items` ve `total` güncellenir, `subtotal`
 * ve `discount_amount` ilk hâliyle kalır. Döküm her durumda toplamı tutar.
 * Yeni bir fiyat hesabı DEĞİLDİR: hepsi siparişe yazılmış rakamlardır.
 */
export type SiparisTutarlari = {
  araToplam: number
  /** Kampanya ya da kupon indirimi (havale indirimi hariç). */
  kampanyaIndirimi: number
  havaleIndirimi: { oran: number; tutar: number } | null
  kargo: number
  toplam: number
}

const kurus = (n: number) => Math.round(n * 100) / 100

export function satirTutari(k: { price?: unknown; quantity?: unknown }): number {
  return kurus((Number(k.price) || 0) * (Number(k.quantity) || 1))
}

export function siparisTutarlari(
  o: Pick<SiparisSatiri, 'items' | 'shipping_cost' | 'discount_amount' | 'total' | 'metadata'>
): SiparisTutarlari {
  const araToplam = kurus(siparisKalemleri(o.items).reduce((t, k) => t + satirTutari(k), 0))
  const kargo = Math.max(0, Number(o.shipping_cost) || 0)
  const toplam = Number(o.total) || 0
  const indirim = Math.max(0, kurus(araToplam + kargo - toplam))

  // Havale indirimi siparişte ayrı kayıtlı. Ürün çıkarılmış siparişte toplam
  // indirim küçülür; havale payı aynı oranda küçültülür ki iki satır tutsun.
  const kayitli = Number(o.metadata?.havale?.indirim?.tutar) || 0
  const ilkIndirim = Number(o.discount_amount) || 0
  const pay = ilkIndirim > 0 ? Math.min(1, indirim / ilkIndirim) : 0
  const havale = Math.min(indirim, kurus(kayitli * pay))

  return {
    araToplam,
    kampanyaIndirimi: kurus(indirim - havale),
    havaleIndirimi: havale > 0 ? { oran: Number(o.metadata?.havale?.indirim?.oran) || 0, tutar: havale } : null,
    kargo,
    toplam,
  }
}
