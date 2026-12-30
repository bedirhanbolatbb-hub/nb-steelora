import { aciklamaBloklari, iddiaTemizle, ilgiliSiz } from '@/lib/catalog/description'
import { materialCare } from '@/lib/catalog/material'
import { plainText, truncate } from '@/lib/seo'

/**
 * Besleme açıklaması (g:description) — 22 Ara 2026.
 *
 * NEDEN: 303 kalemin 252'sinde içi boş "Ürün bilgileri." başlığı ve "ürün
 * sayfasından bize yazabilirsiniz" kalıntısı gidiyordu, 253'ünde malzeme iki
 * kez yazıyordu. Eski şablondaki 37 üründe ise ürüne dair tek bilgi yok,
 * kanıtlanamayan sıfat ("göz alıcı", "uzun ömürlü", "kararmaya karşı dirençli")
 * ve yanlış malzeme var (NBB136: "Gümüş materyali"; ürün kaplama pirinç).
 *
 * KURALLAR
 *   · İlk cümle ürünün kendisi (arama başlığının gövdesi) — Google'da görünen kısım.
 *   · Metin yalnız kendi şablonumuzdan (17 Kas ve sonrası: "Ürün bilgileri" ya da
 *     "Set içeriği" başlıklı) alınır. Şablon dışı metin KULLANILMAZ; açıklama
 *     ürün alanlarından kurulur. Panelde yazılmış açıklama her zaman önce gelir.
 *   · Malzeme cümlesi metinden değil material_type'tan kurulur; malzemeyle
 *     çelişen cümle atılır (NBB073-1, NBY027).
 *   · Kargo, iade, kampanya, mağaza bilgisi yazılmaz (Google ürün veri şartnamesi).
 */

/**
 * Kendi şablonumuz mu? Değilse metin beslemeye alınmaz. Başlık HTML'de kendi
 * paragrafında, düz metinde ";" ile ayrılmış satırda durur (Trendyol ürün
 * sayfasının ilk sekmesi yalnız düz metni gösteriyor; 22 Ara 2026'dan beri
 * ilanlar düz metinle güncelleniyor).
 */
const SABLON = /(?:^|>|\n|;)\s*(?:Set içeriği|Ürün bilgileri|Kullanım ve bakım):?\s*(?:<|\n|;|$)/i

/** Ürünü anlatmayan cümleler: kutu, seçenek yönlendirmesi; malzeme ve renk alanlardan kurulur. */
const ATILAN = [
  /bize (yaz|sor)abilirsiniz/i,
  /kendi kutusunda gönderilir/i,
  /ürün seçeneklerinden seçilir/i,
  /^(malzeme|renk|küpe çivisi):/i,
  /altın ya da gümüş değildir/i,
]

const cumleler = (s: string) => s.split(/(?<=[.!?])\s+/).map((c) => c.trim()).filter(Boolean)
const noktala = (s: string) => {
  const t = s.trim().replace(/[,;:\s]+$/, '')
  return !t || /[.!?…)]$/.test(t) ? t : `${t}.`
}

/** Sayfanın bölümleri (lib/catalog/description), beslemenin cümleleri olarak. */
function bolumler(ham: string | null | undefined) {
  const b = aciklamaBloklari(ham)
  const ayir = (satirlar: string[]) =>
    satirlar.flatMap((s) => cumleler(noktala(s))).filter((c) => !ATILAN.some((d) => d.test(c)))
  return {
    giris: ayir(b.giris),
    icerik: ayir(b.icerik),
    bilgiler: ayir(b.bilgiler),
    bakim: ayir(b.bakim),
    sablon: SABLON.test(String(ham ?? '')),
  }
}

/** Cümle, beyan edilen malzemeyle çelişiyor mu? Sette malzeme karışık olduğu için bakılmaz. */
function malzemeyleCelisir(cumle: string, malzeme: string | null | undefined): boolean {
  if (malzeme === 'stainless_steel') return /pirinç|bijuteri üründür|bijuteride/i.test(cumle)
  if (malzeme === 'plated_brass') return /çelik/i.test(cumle)
  return false
}

const MALZEME_CUMLESI: Record<string, string> = {
  stainless_steel: 'Malzeme: 316L paslanmaz çelik. Altın ya da gümüş değildir.',
  plated_brass: 'Malzeme: kaplama pirinç (bijuteri). Altın ya da gümüş değildir.',
  beaded: 'Malzeme: boncuk ve doğal taş.',
}
/** Yalnız çivisi gümüş olan 8 küpe: "gümüş değildir" cümlesi yanlış olurdu. */
const GUMUS_CIVI_CUMLESI = 'Malzeme: kaplama pirinç (bijuteri); yalnız çivisi 925 ayar gümüştür.'

/** Google sınırı 5.000 karakter. */
const birlestir = (parcalar: string[]) => truncate(parcalar.filter(Boolean).join(' '), 4900)

export type AciklamaGirdisi = {
  /** Arama başlığının gövdesi — lib/catalog/aramaBasligi */
  govde: string
  /** g:color değeri: "Bordo/Altın rengi" */
  renk: string | null
  malzeme: string | null | undefined
  /** trendyol_description */
  aciklama: string | null | undefined
  /** override_description — panelde yazılmışsa */
  panelAciklamasi?: string | null
  harf?: string | null
  beden?: string | null
}

export function gumusCiviliMi(metin: string | null | undefined): boolean {
  return /çivisi 925 ayar gümüş|925 Ayar Gümüş Çivi/i.test(String(metin ?? ''))
}

export function beslemeAciklamasi(u: AciklamaGirdisi): string {
  const uygun = (c: string) => !malzemeyleCelisir(c, u.malzeme)
  const b = bolumler(u.aciklama)
  const renk = u.renk
    ? `Renk: ${new Intl.ListFormat('tr', { type: 'conjunction' }).format(u.renk.toLocaleLowerCase('tr').split('/'))}.`
    : ''

  const malzeme =
    u.malzeme === 'plated_brass' && gumusCiviliMi(u.aciklama)
      ? GUMUS_CIVI_CUMLESI
      : (MALZEME_CUMLESI[String(u.malzeme ?? '')] ?? '')

  // Panelde yazılmış açıklama tek başına yeter; Trendyol metniyle karıştırılmaz.
  const panel = u.panelAciklamasi
    ? cumleler(iddiaTemizle(plainText(ilgiliSiz(u.panelAciklamasi))).replace(/(^|\s)Premium\s+/gi, '$1'))
        // "316L Paslanmaz Çelik küpe." — malzeme cümlesi aşağıda zaten var.
        .filter((c) => uygun(c) && !/^(316L Paslanmaz Çelik|Kaplama Pirinç) \p{L}+\.$/iu.test(c))
    : []
  if (panel.length > 0) return birlestir([`${u.govde}.`, ...panel, renk, malzeme])

  if (b.icerik.length > 0) {
    return birlestir([`${u.govde}.`, ...b.giris, `Set içeriği: ${b.icerik.join(' ')}`, ...b.bakim])
  }

  // Şablonun ilk cümlesi ürün adının küçük harfli tekrarı ("… kolye, gold.");
  // onun yerini gövde alır.
  const metin = b.sablon ? [...b.giris.slice(1), ...b.bilgiler].filter(uygun).map(noktala) : []
  const bakim = b.sablon ? b.bakim.filter(uygun) : []
  return birlestir([
    `${u.govde}.`,
    u.harf ? `Harf: ${u.harf}.` : '',
    u.beden ? `Yüzük ölçüsü: ${u.beden}.` : '',
    renk,
    ...metin,
    malzeme,
    ...(bakim.length > 0 ? bakim : [materialCare(u.malzeme)]),
  ])
}
