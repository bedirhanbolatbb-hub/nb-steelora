import { ORG_NAME } from '@/lib/seo'
import { CAYMA_SURESI_GUN } from '@/lib/legal/sozlesme'
import { FREE_SHIPPING_SHORT } from '@/lib/shipping'
import { aramaBasligi, govdeKur, sinirda, type BaslikGirdisi, type BaslikParcalari } from './aramaBasligi'

/**
 * Ürün sayfasının Google başlığı ve açıklaması (22 Ara 2026).
 *
 * NEDEN: başlık ham pazaryeri adıydı. 286 sayfanın 230'unda 60 karakteri
 * aşıyor, 54'ünde "kolye/küpe/bileklik" sözcüğü 55. karakterden sonra
 * başlıyordu — arama sonucunda kesilen yerde. 18 sayfa 8 aynı başlığı
 * paylaşıyordu; açıklama 18 çelik ürüne pazaryeri kategorisi yüzünden
 * "Bijuteri" diyordu.
 *
 * Kelimeler ürün beslemesiyle aynı yerden gelir (aramaBasligi): Google
 * beslemedeki başlıkla açılan sayfanın aynı sözcükleri taşımasını istiyor.
 * Burada yalnız daha kısa dizilir. Sayfadaki H1 değişmez.
 */

const SINIR = 60
const MARKA_EKI = ` | ${ORG_NAME}`

/** Başlık sığmazsa sırayla düşen kelimeler: en az ayırt edenden başlanır. */
const KISALTMALAR: ((p: BaslikParcalari) => BaslikParcalari)[] = [
  (p) => ({ ...p, cinsiyet: p.cinsiyet === 'Kadın' ? '' : p.cinsiyet }),
  (p) => ({ ...p, ozellik: at(p.ozellik, 'Detaylı') }),
  (p) => ({ ...p, ozellik: at(p.ozellik, 'Figürlü|Temalı') }),
  // "Zirkon Taşlı" 80 üründe ortak; "Sallantılı" modeli kardeşinden ayırıyor.
  (p) => ({ ...p, ozellik: at(p.ozellik, '(?:Zirkon|Kristal) Taşlı') }),
  // Telefonda 60 karakterden sonrası kesiliyor; bunlar türü de modeli de anlatmıyor.
  (p) => ({ ...p, ozellik: at(p.ozellik, 'Yazlık|Portre') }),
]
/** "İnci" ve "boncuklu" aranan kelimelerdir: yalnız başlık çok uzunsa düşer. */
const ARANAN_SINIRI = 70

/** "Beyaz ve İnci Görünümlü Sallantılı" → "Beyaz Sallantılı": önündeki "ve" de gider. */
function at(metin: string, desen: string): string {
  const kisa = metin.replace(new RegExp(`(?<!\\p{L})(?:ve\\s+)?(?:${desen})(?!\\p{L})`, 'gu'), ' ').replace(/\s+/g, ' ').trim()
  return kisa || metin
}

const markali = (baslik: string) =>
  baslik.length + MARKA_EKI.length <= SINIR ? `${baslik}${MARKA_EKI}` : baslik

/**
 * Hediye seti: üç parçanın uzun adı başlığa sığmıyor. Panelde verilmiş kısa ad
 * ("Ay ve Güneş Seti: Kolye, Bileklik, Küpe") varsa o, yoksa adın teması
 * yazılır. "Ay Yıldız Seti, Üç Parça" adında parçalar yazmıyor, tamamlanır.
 * Renk her zaman eklenir: üç temanın iki rengi var.
 */
function setBasligi(u: BaslikGirdisi, p: BaslikParcalari): string {
  const ad = String(u.gorunenAd ?? '').trim()
  const panelAdi = ad !== String(u.trendyolAdi ?? '').trim() ? ad : ''
  const ucParca = panelAdi.match(/^(.+?)\s+Set(?:i)?, Üç Parça/u)
  const tema = ucParca?.[1] ?? p.ozellik.split(/\s(?:Figürlü|Detaylı|Charm)(?!\p{L})/u)[0]
  const govde =
    panelAdi && !ucParca
      ? panelAdi.replace(/(?<!\p{L})Set(?:i)?:/u, 'Hediye Takı Seti:')
      : `${tema} Hediye Takı Seti: Kolye, Bileklik, Küpe`
  return sinirda([govde, p.renk], Math.max(70, govde.length))
}

export function sayfaBasligi(u: BaslikGirdisi): string {
  const { parcalar } = aramaBasligi(u)
  if (parcalar.tur === 'Takı Seti') return markali(setBasligi(u, parcalar))

  // Renk ve yüzük ölçüsü kardeş sayfaları ayırır; sığmasa da düşmez.
  const zorunlu = (p: BaslikParcalari) =>
    [govdeKur(p), p.ek, p.renk, p.beden].filter(Boolean).join(', ')
  let p = parcalar
  for (const kisalt of KISALTMALAR) {
    if (zorunlu(p).length <= SINIR) break
    p = kisalt(p)
  }
  for (const aranan of ['Boncuklu', 'İnci Görünümlü']) {
    if (zorunlu(p).length > ARANAN_SINIRI) p = { ...p, ozellik: at(p.ozellik, aranan) }
  }
  const bas = zorunlu(p)
  // Sığarsa: ölçü, gümüş çivi, kaplama ürünün malzemesi (çelik zaten gövdede yazar).
  const sigan = [p.olcu, p.civi, p.celik ? '' : p.malzeme].reduce(
    (s, ek) => (ek && s.length + ek.length + 2 <= SINIR ? `${s}, ${ek}` : s),
    bas
  )
  return markali(sigan)
}

const MALZEME_CUMLESI: Record<string, string> = {
  stainless_steel: '316L paslanmaz çelik.',
  plated_brass: 'Kaplama pirinç.',
}

/** Arama sonucundaki açıklama: ürünün tam adı, malzemesi, fiyatı ve koşullar. */
export function sayfaAciklamasi(u: BaslikGirdisi, fiyat: string): string {
  const { govde, parcalar: p } = aramaBasligi(u)
  const ad = sinirda([govde, p.ek, p.renk, p.civi, p.olcu, p.beden], 110)
  const kargo = FREE_SHIPPING_SHORT.toLocaleLowerCase('tr')
  return [
    `${ad}.`,
    MALZEME_CUMLESI[String(u.malzeme ?? '')] ?? '',
    `${fiyat}; ${kargo}, hediye kutusu, ${CAYMA_SURESI_GUN} gün iade.`,
  ]
    .filter(Boolean)
    .join(' ')
}
