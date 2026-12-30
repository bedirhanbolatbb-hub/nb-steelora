/**
 * Ürünün KÜNYESİ (22 Ara 2026): başlığın altındaki tek satır, "Ürün bilgileri"
 * tablosu ve bakım bölümü.
 *
 * KUSUR: müşterinin ilk sorduğu bilgiler (renk, zincir boyu, "ayarlanabilir mi",
 * "çivisi gümüş mü") verimizde duruyordu ama iki ekran aşağıda, kapalı bir
 * bölümün içindeydi; 411 sayfanın 324'ünde ölçü satırı hiç yoktu.
 *
 * KURAL: yalnız ürünün kendi metninde, adında ya da Trendyol renk alanında YAZAN
 * bilgi basılır; tahmin yürütülmez.
 *
 * PANEL KARŞILIĞI: yeni alan yok. Trendyol açıklamasına "Uzunluk: 18 cm" ya da
 * "Paket içeriği: 2 yüzük" diye bir satır yazılınca tablo kendiliğinden dolar.
 */

import type { AciklamaBloklari } from './description'
import { materialCare } from './material'
import { urunOlcusu } from './olculer'
import { RENK_SUZGECI, renkGrubu, type RenkGrubu } from './renk'
import { normalizeTitle } from './variants'

export type KunyeUrunu = {
  trendyol_title?: string | null
  override_title?: string | null
  display_title?: string | null
  trendyol_description?: string | null
  override_description?: string | null
  trendyol_category?: string | null
  trendyol_color?: string | null
  variant_label?: string | null
}

export type UrunKunyesi = {
  /** H1'in altındaki tek satır ("Gümüş rengi · zincir 45 cm"); bilgi yoksa ''. */
  satir: string
  /** "Ürün bilgileri" tablosu — malzeme ve ürün kodu hariç, onları sayfa ekler. */
  tablo: [ad: string, deger: string][]
  /** Tabloya girmeyen bilgi cümleleri; tablonun altında basılır. */
  ek: string[]
  renk: RenkGrubu | null
  /** Küpenin çivisi 925 ayar gümüş mü? */
  gumusCivi: boolean
}

/** 360 px telefonda 14 px yazıyla tek satıra sığan uzunluk. */
const SATIR_AZAMI = 44

const RENK_ADI = Object.fromEntries(RENK_SUZGECI.map((r) => [r.value, r.label])) as Record<RenkGrubu, string>

const buyukBaslat = (s: string) => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1)

/** Metindeki maden rengi; ikisi birden geçiyorsa ya da hiç geçmiyorsa null. */
export function metalRengi(metin: string | null | undefined): 'altin' | 'gumus' | null {
  const kelimeler = new Set(
    normalizeTitle(metin)
      .replace(/925 ayar gümüş/g, ' ')
      .split(/[^0-9a-zçğıöşü]+/)
  )
  const altin = kelimeler.has('gold') || kelimeler.has('altın')
  const gumus = kelimeler.has('silver') || kelimeler.has('gümüş')
  return altin === gumus ? null : altin ? 'altin' : 'gumus'
}

/** "gold, zirkon taş detaylı" → "Altın rengi, zirkon taş detaylı" (malzeme değil RENK). */
function renkMetni(yazilan: string): string {
  return buyukBaslat(
    yazilan
      .replace(/^(gold|altın)( renk| rengi)?(?=[\s,]|$)/i, RENK_ADI.altin)
      .replace(/^(silver|gümüş)( renk| rengi)?(?=[\s,]|$)/i, RENK_ADI.gumus)
  )
}

/**
 * Ürünün rengi. Sıra: açıklamadaki "Renk:" satırı → mağaza adı → Trendyol adı →
 * Trendyol renk alanı. Mağaza adı metali söylüyorsa ("— Altın Rengi") açıklama
 * onu değiştiremez: ad fotoğrafla denetlendi, NBKP088'in açıklaması "gümüş" diyordu.
 * Ad ile alan çelişirse ad kazanır: çelişen ürünlerin fotoğrafı adı doğruluyor,
 * alan ya yanlış seçilmiş (NBK069, NBP003) ya da taşın rengini yazıyor (NBH010).
 */
export function urunRengi(urun: KunyeUrunu, yazilan?: string | null): { metin: string; grup: RenkGrubu } | null {
  const addaki = metalRengi(urun.override_title)
  if (yazilan) {
    const [metal, ...ayrinti] = yazilan.split(',')
    const grup = metalRengi(metal) ?? 'diger'
    if (addaki && grup !== 'diger' && grup !== addaki) {
      return { metin: [RENK_ADI[addaki], ...ayrinti].join(','), grup: addaki }
    }
    return { metin: renkMetni(yazilan), grup }
  }
  const grup = addaki ?? metalRengi(urun.trendyol_title) ?? renkGrubu(urun.trendyol_color, urun.trendyol_title, urun.override_title)
  if (!grup) return null
  return { grup, metin: grup === 'diger' ? buyukBaslat(String(urun.trendyol_color).toLocaleLowerCase('tr-TR')) : RENK_ADI[grup] }
}

/**
 * Yüzüğün numarası: seçenek etiketi, yoksa ürünün kendi metnindeki "Ölçü: 7".
 *
 * Kardeş ölçüler tükenince senkron kalan yüzüğün etiketini siliyor (artık ayırt
 * etmiyor); "Vida Yüzük"ün 7 numara olduğu sayfada yalnız açıklama cümlesinde
 * kalıyordu. Birimli değer ("Ölçü: 6,5 cm") numara değildir.
 */
export function yuzukOlcusu(urun: KunyeUrunu): string | null {
  if (!normalizeTitle(urun.trendyol_category).includes('yüzük')) return null
  const etiket = urun.variant_label?.trim()
  if (etiket) return etiket
  const metin = `${urun.override_description ?? ''} ${urun.trendyol_description ?? ''}`.replace(/<[^>]+>/g, ' ')
  return metin.match(/(?:^|[\s(])ölçü(?:sü)?\s*:\s*(\d{1,2})(?![\d.,]*\s*(?:cm|mm|\d))/i)?.[1] ?? null
}

/** Açıklama bloklarından ve ürünün kendi alanlarından künyeyi çıkarır. */
export function urunKunyesi(bloklar: AciklamaBloklari, urun: KunyeUrunu): UrunKunyesi {
  const yazili = new Map<string, string>()
  const cumleler: string[] = []
  for (const b of bloklar.bilgiler) {
    const m = b.match(/^([^:]{2,30}):\s*(.+)$/)
    if (!m) cumleler.push(b)
    else if (!yazili.has(m[1].trim())) yazili.set(m[1].trim(), m[2].trim())
  }
  /** Cümleyi "ek" listesinden alır; yoksa false. */
  const cumleAl = (desen: RegExp) => {
    const i = cumleler.findIndex((c) => desen.test(c))
    if (i >= 0) cumleler.splice(i, 1)
    return i >= 0
  }
  const al = (ad: string) => {
    const deger = yazili.get(ad) ?? null
    yazili.delete(ad)
    return deger
  }

  const kategori = normalizeTitle(urun.trendyol_category)
  const setMi = bloklar.icerik.length > 0
  const tablo: UrunKunyesi['tablo'] = []
  const parcalar: string[] = []

  const renk = urunRengi(urun, al('Renk'))
  if (renk) tablo.push(['Renk', renk.metin])

  // Boy: açıklamada yazan ad korunur; yalnız başlıkta geçiyorsa ("… 45 cm")
  // kolyede zincirin boyudur. Sette ölçü parçanın kendi satırında kalır.
  const boyAdi = ['Zincir uzunluğu', 'Uzunluk', 'Ölçü'].find((ad) => yazili.has(ad))
  const kolye = kategori.includes('kolye')
  // "yaklaşık 16-17 cm, uzatma zinciri ile ayarlanır." — değer cümle değil: sondaki
  // nokta, metni noktayla birleştiren yerlerde ".." oluyordu (24 Ara 2026).
  const boy = (boyAdi ? al(boyAdi) : setMi ? null : urunOlcusu(urun))?.replace(/\s*\.\s*$/, '') || null
  // Kolyede 20 cm'den kısa ölçü zincirin değil UCUN boyudur ("Zincir uzunluğu 2,8 cm"
  // yazıyordu: NBK201, NBK151; 27 Ara 2026). Ucun satırı zaten varsa yinelenmez.
  const ucBoyu = kolye && !!boy && /cm/i.test(boy) && parseFloat(boy.replace(/^\D+/, '').replace(',', '.')) < 20
  if (boy && ucBoyu) {
    if (![...yazili.keys()].some((k) => /kolye ucu/i.test(k))) tablo.push(['Kolye ucu', buyukBaslat(boy)])
  } else if (boy) {
    const ad = boyAdi ?? (kolye ? 'Zincir uzunluğu' : 'Ölçü')
    tablo.push([ad, buyukBaslat(boy)])
    // Kolye dışında yalnız adda geçen ölçü ("… İnce Zincir Bileklik 1 mm") neyin
    // ölçüsü olduğunu söylemiyor; tabloda kalır, başlığın altına yazılmaz.
    if (boyAdi || kolye) parcalar.push(`${kolye ? 'zincir' : ad.toLocaleLowerCase('tr-TR')} ${boy}`)
  }
  const numara = yuzukOlcusu(urun)
  if (numara) tablo.push(['Yüzük ölçüsü', numara])
  if (cumleAl(/^ayarlanabilir modeldir/i)) {
    tablo.push(['Ölçü', 'Ayarlanabilir; parmağınıza göre ayarlayabilirsiniz'])
    parcalar.push('ayarlanabilir ölçü')
  }
  if (cumleAl(/^uzatma (zinciri|aparat)/i)) {
    tablo.push(['Uzatma zinciri', 'Var; uzunluğu ayarlanabilir'])
    parcalar.push('uzatma zincirli')
  }
  const civi = al('Küpe çivisi')
  if (civi) {
    tablo.push(['Küpe çivisi', civi])
    parcalar.push(`çivisi ${civi}`)
  }
  if (cumleAl(/^çift olarak gönderilir/i)) {
    tablo.push(['Paket içeriği', kategori.includes('küpe') ? '1 çift küpe' : '1 çift'])
  }
  for (const [ad, deger] of yazili) tablo.push([ad, buyukBaslat(deger.replace(/\s*\.\s*$/, ''))])

  if (setMi) {
    const adet = bloklar.icerik.filter((x) => /^\d/.test(x)).length
    if (adet > 1) parcalar.push(`${adet} parça`)
    if (bloklar.giris.some((g) => /her parça kendi kutusunda/i.test(g))) parcalar.push('her biri kendi kutusunda')
  }

  // Renk ayrıntısı ("zirkon taş detaylı") yalnız satır taşmıyorsa yazılır; setin
  // adında renk zaten geçiyor, yer parça bilgisine kalır.
  // Adda zaten yazan renk ("… — Altın Rengi") hemen altında yinelenmez; ayrıntısı kalır.
  const addaRenk = /(altın|gümüş) rengi/i.test(urun.display_title ?? '')
  const [renkAdi, ...ayrinti] = (renk?.metin ?? '').split(',')
  const renkYazisi = addaRenk ? ayrinti.join(',').trim() : renk?.metin
  const kur = (ilk?: string) => [ilk, ...parcalar].filter(Boolean).join(' · ')
  const uzun = kur(setMi ? undefined : renkYazisi)
  const satir = uzun.length <= SATIR_AZAMI ? uzun : kur(addaRenk ? undefined : renkAdi)

  return { satir: buyukBaslat(satir), tablo, ek: cumleler, renk: renk?.grup ?? null, gumusCivi: civi !== null }
}

/** Suyla ve kimyasalla temasa dair madde — bakım bölümünde tek cevap olsun diye ayrılır. */
const TEMAS = /temas ettirmeyin|temasından kaçının|öncesinde çıkar/i

/**
 * Bakım bölümünün metni ve maddeleri.
 *
 * Çelikte su ve parfüm cevabı HER ZAMAN materialCare'den gelir; açıklamanın aynı
 * konudaki maddeleri basılmaz (üç yerde üç cevap kusuru). Diğer malzemelerde
 * açıklamanın kendi maddeleri zaten tamdır; genel cümle yalnız madde yoksa yazılır.
 */
export function bakimBolumu(
  bakim: string[],
  malzeme: string | null | undefined,
  renk: RenkGrubu | null
): { metin: string | null; maddeler: string[] } {
  if (malzeme !== 'stainless_steel' && bakim.some((m) => TEMAS.test(m))) return { metin: null, maddeler: bakim }
  return { metin: materialCare(malzeme, renk === 'altin'), maddeler: bakim.filter((m) => !TEMAS.test(m)) }
}
