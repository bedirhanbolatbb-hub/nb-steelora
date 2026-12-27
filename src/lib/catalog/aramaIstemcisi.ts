import { izle } from '@/lib/analytics/izle'
import type { UyelikTesviki } from '@/lib/campaigns/uyelikTesviki'
import type { Product } from '@/types'
import { aramaNormalize } from './aramaMetni'

/**
 * Arama penceresi ile /arama sayfasının ortak parçaları (22 Ara 2026): istek,
 * ölçüm ve listenin üstündeki notlar. Kelime → sayfa eşlemeleri
 * tarayıcıda sabittir; bunlar için sunucuya gidilmez.
 */

export type AramaKarti = Product & {
  /** Birebir karşılık yok; liste en yakınlardan oluşuyor. */
  yakin?: boolean
  /** Hiç karşılık yok; satırlar sonuç değil, öne çıkan ürünler. */
  oneri?: boolean
  /** Yalnız ilk satırda: bulunan bütün kartların sayısı, düzeltilmiş yazım. */
  toplam?: number
  duzeltme?: string
}

/** "Kolye", "kolye " ve "kolye" aynı aramadır: tek istek, tek kayıt. */
export const aramaAnahtari = (metin: string) => metin.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr-TR')

/**
 * Yanıt alınamazsa hata fırlatır: bağlantı sorunu "ürün yok" diye gösterilmez.
 * `yarim`: son kelime bitmemiş sayılır (penceredeki "Tüm sonuçları görün").
 */
export async function aramaIste(q: string, signal: AbortSignal, tum = false, yarim = false): Promise<AramaKarti[]> {
  const yanit = await fetch(`/api/search?q=${encodeURIComponent(q)}${tum ? '&tum=1' : ''}${yarim ? '&yarim=1' : ''}`, {
    signal,
  })
  if (!yanit.ok) throw new Error(`arama: ${yanit.status}`)
  return yanit.json()
}

export const ARAMA_HATASI = 'Arama şu an yapılamadı. Bağlantınızı kontrol edip yeniden deneyin.'

/**
 * Ürün değil bilgi ya da seçki soran aramanın sayfası: "iade", "kargom nerede",
 * "yılbaşı". İndirim soran yalnız üyelik indirimi gerçekten yürürlükteyken
 * yönlendirilir (çağıran, oturum açmış ziyaretçide `tesvik`i boş geçer).
 */
export function aramaSayfasi(q: string, tesvik: UyelikTesviki | null): { href: string; ad: string } | null {
  const m = aramaNormalize(q)
  if (/\b(iade|degisim)/.test(m)) return { href: '/kargo-ve-iade', ad: 'Kargo, İade ve Değişim' }
  if (/\b(kargo|takip|siparis)/.test(m)) return { href: '/kargo-takip', ad: 'Kargo Takip' }
  if (tesvik && /\b(indirim|kupon|kampanya)/.test(m)) {
    const deger = tesvik.tip === 'fixed' ? `₺${tesvik.oran}` : `%${tesvik.oran}`
    return { href: '/kayit', ad: `Üyelere ${tesvik.ilkSiparis ? 'ilk siparişte ' : ''}${deger} indirim` }
  }
  if (/\b(hediye|yilbasi|dogum gun|anne|sevgili|14 subat|yil ?donum)/.test(m)) {
    return { href: '/koleksiyon/hediye-favorileri', ad: 'Hediye Favorileri seçkisini görün' }
  }
  return null
}

/** Altın ya da gümüş soran aramada listenin üstünde: renk gösteriyoruz, maden değil. */
export function metalNotu(q: string): string | null {
  const m = aramaNormalize(q)
  const gumus = /\b(gumus(?! reng| renk)|925)\b/.test(m)
  // "925 ayar gümüş"teki ayar gümüşündür; tek başına "14 ayar" altın sorar.
  const altin = /\b(altin(?! reng| renk)|karat|\d\dk)\b/.test(m) || (!gumus && /\bayar\b/.test(m))
  const [renk, maden] = altin ? ['Altın', 'altın'] : gumus ? ['Gümüş', 'gümüş'] : []
  return renk
    ? `${renk} rengi modeller gösteriliyor. Ürünlerimiz ${maden} değildir; 316L çelik ve kaplama pirinçtir.`
    : null
}

let sonYazilan = ''

/**
 * Bir arama bir kez yazılır: pencerede görülüp Enter'la sayfaya geçen arama
 * ikinci kez sayılmaz. Yakın sonuç, panelde sonuçsuz sayılır (eksik ürün
 * işareti); "iade" gibi sayfası gösterilen arama sayılmaz.
 */
export function aramaYaz(q: string, liste: AramaKarti[]): void {
  if (q === sonYazilan) return
  sonYazilan = q
  const oneri = Boolean(liste[0]?.oneri)
  const adet = oneri ? 0 : liste[0]?.toplam ?? liste.length
  const sayfa = adet === 0 ? aramaSayfasi(q, null) : null
  izle('search', {
    searchQuery: q,
    meta: sayfa ? { sayfa: sayfa.href } : liste[0]?.yakin && !oneri ? { sonuc: 0, yakin: adet } : { sonuc: adet },
  })
}
