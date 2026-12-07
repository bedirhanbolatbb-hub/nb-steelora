/**
 * İade belgesi — e-Arşiv İADE faturası taslağı (7 Ara 2026, BB'nin kararı:
 * "e-Arşiv İADE faturası").
 *
 * Bireysel müşteri iade ettiği ürün için bize fatura kesemez; iadeyi biz
 * belgelendiririz: portalda fatura tipi İADE, alıcı asıl satış faturasının
 * alıcısı, belgede asıl faturanın numarası ve tarihi (iadeTable).
 *
 * TUTAR TAHMİN EDİLMEZ: kalemler, birim fiyatlar ve KDV asıl faturanın GİB'deki
 * ayrıntısından kopyalanır (EARSIV_PORTAL_FATURA_GETIR). İade edilen kalem
 * asıl faturada adıyla birebir bulunamazsa, miktar asıl faturadakinden çoksa
 * ya da kısmi miktarda tutar kuruşu kuruşuna kurulamazsa taslak açılmaz,
 * "elle bakılacak" denir.
 *
 * NOT BİÇİMİ: "SİPARİŞ NO" geçmez — o etiket otomatik işin sipariş eşlemesine
 * (eslesme.ts) girer; iade belgesi satış faturasının yerine geçmemeli. İade
 * işareti ("İADE TALEBİ: <Trendyol talep no>" ya da "İADE EDİLEN SİPARİŞ:
 * NBS-…") çift kesimi önler: o işareti taşıyan bir belge GİB'de varsa (taslak,
 * imzalı, silinmiş) ikincisi açılmaz.
 *
 * Saf fonksiyonlar; ağ, veritabanı, ortam değişkeni yok.
 */
import { yalnizSatiri } from './yaziyla'
import { adAnahtari, tutarOku } from './eslesme'

const r2 = (x: number) => Math.round(Math.round(x * 1e6) / 1e4) / 100
const r10 = (x: number) => Math.round(x * 1e10) / 1e10
const tl = (x: number) => x.toFixed(2)
const yazi = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim()

export type Sonuc<T> = ({ tamam: true } & T) | { tamam: false; neden: string }

/** Asıl faturadan kopyalanan alıcı alanları (portalın form alan adları). */
const ALICI = [
  'vknTckn',
  'aliciUnvan',
  'aliciAdi',
  'aliciSoyadi',
  'binaAdi',
  'binaNo',
  'kapiNo',
  'kasabaKoy',
  'vergiDairesi',
  'ulke',
  'bulvarcaddesokak',
  'mahalleSemtIlce',
  'sehir',
  'postaKodu',
  'tel',
  'fax',
  'eposta',
  'websitesi',
] as const

/** İade edilen kalem: asıl faturadaki kalem adı + adet. */
export interface IadeKalemi {
  ad: string
  adet: number
}

export interface IadeGirdisi {
  /** Asıl satış faturasının GİB ayrıntısı. */
  asil: Record<string, unknown>
  asilBelge: string
  asilOnay: string
  /** "tamami" = faturanın bütün kalemleri iade edildi. */
  kalemler: IadeKalemi[] | 'tamami'
  /** Notta çift kesimi önleyen işaret (ör. "İADE TALEBİ: 123456"). */
  isaret: string
  /** Notta gösterilecek sipariş numarası (etiket "İADE EDİLEN SİPARİŞ"). */
  siparis: string
}

/** Belge notunda bu işaret geçiyor mu (boşluk ve harf farkı yok sayılır). */
export function notundaIsaretVar(not: unknown, isaret: string): boolean {
  const n = (s: unknown) => String(s ?? '').toLocaleUpperCase('tr-TR').replace(/\s+/g, '')
  return n(not).includes(n(isaret))
}

export function iadeNotu(g: Pick<IadeGirdisi, 'asilBelge' | 'isaret' | 'siparis'>, asilTarih: string, toplam: number): string {
  return [
    `İADE: ${g.asilBelge} numaralı ${asilTarih} tarihli faturaya konu ürünlerin iadesidir.`,
    `İADE EDİLEN SİPARİŞ: ${g.siparis}`,
    g.isaret,
    yalnizSatiri(toplam),
  ].join('\n')
}

export function iadeTaslagi(
  g: IadeGirdisi,
  an: { tarih: string; saat: string }
): Sonuc<{ jp: Record<string, unknown>; toplam: number; kalemler: { ad: string; adet: number; tutar: number }[]; not: string }> {
  const a = g.asil
  if (g.asilOnay !== 'Onaylandı') return { tamam: false, neden: `asıl fatura ${g.asilBelge} imzalı değil` }
  if (String(a.belgeNumarasi ?? '') !== g.asilBelge) return { tamam: false, neden: 'asıl faturanın ayrıntısı listeyle uyuşmuyor' }
  if (String(a.faturaTipi ?? '') !== 'SATIS') return { tamam: false, neden: `asıl fatura tipi ${String(a.faturaTipi ?? '?')} (yalnız SATIS faturasının iadesi kesilir)` }
  if (String(a.paraBirimi ?? 'TRY') !== 'TRY') return { tamam: false, neden: 'asıl fatura TL değil' }
  const asilTarih = String(a.faturaTarihi ?? '')
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(asilTarih)) return { tamam: false, neden: 'asıl faturanın tarihi okunamadı' }
  if (!/^(\d{10}|\d{11})$/.test(String(a.vknTckn ?? '').replace(/\D/g, ''))) return { tamam: false, neden: 'asıl faturanın alıcı numarası okunamadı' }
  if (!yazi(g.isaret) || !yazi(g.siparis)) return { tamam: false, neden: 'iade işareti ya da sipariş numarası boş' }

  const satirlar = Array.isArray(a.malHizmetTable) ? (a.malHizmetTable as Record<string, unknown>[]) : []
  if (!satirlar.length) return { tamam: false, neden: 'asıl faturada kalem yok' }
  // Asıl faturada iskonto, ÖTV ya da tevkifat varsa kopyalama güvenli değil.
  for (const s of satirlar) {
    if (tutarOku(s.iskontoTutari ?? 0) !== 0) return { tamam: false, neden: 'asıl faturada iskontolu kalem var' }
    if (tutarOku(s.vergiOrani ?? 0) !== 0 || tutarOku(s.vergininKdvTutari ?? 0) !== 0) return { tamam: false, neden: 'asıl faturada ek vergi var' }
  }

  // Hangi kalemden kaç adet?
  const secim: { satir: Record<string, unknown>; adet: number }[] = []
  if (g.kalemler === 'tamami') {
    for (const s of satirlar) secim.push({ satir: s, adet: Number(s.miktar) })
  } else {
    if (!g.kalemler.length) return { tamam: false, neden: 'iade edilen kalem yok' }
    const kalan = new Map<number, number>()
    satirlar.forEach((s, i) => kalan.set(i, Number(s.miktar)))
    for (const k of g.kalemler) {
      if (!Number.isInteger(k.adet) || k.adet < 1) return { tamam: false, neden: `iade adedi geçersiz (${k.ad})` }
      const adlar = satirlar.map((s, i) => ({ i, uyar: adAnahtari(s.malHizmet) === adAnahtari(k.ad) }))
      const eslesen = adlar.filter((x) => x.uyar).map((x) => x.i)
      if (eslesen.length !== 1) {
        return { tamam: false, neden: `"${yazi(k.ad).slice(0, 60)}" asıl faturada ${eslesen.length ? 'birden çok' : 'bulunamadı'}` }
      }
      const i = eslesen[0]
      const elde = kalan.get(i) ?? 0
      if (k.adet > elde) return { tamam: false, neden: `"${yazi(k.ad).slice(0, 60)}" için iade adedi faturadakinden çok` }
      kalan.set(i, elde - k.adet)
      const var_ = secim.find((x) => x.satir === satirlar[i])
      if (var_) var_.adet += k.adet
      else secim.push({ satir: satirlar[i], adet: k.adet })
    }
  }

  let matrah = 0
  let kdv = 0
  const kalemler: { ad: string; adet: number; tutar: number }[] = []
  const malHizmetTable: Record<string, unknown>[] = []
  for (const { satir: s, adet } of secim) {
    const miktar = Number(s.miktar)
    const fiyatAsil = tutarOku(s.fiyat)
    const kdvAsil = tutarOku(s.kdvTutari)
    const oran = Number(s.kdvOrani)
    if (!Number.isFinite(miktar) || miktar <= 0 || !Number.isFinite(fiyatAsil) || !Number.isFinite(kdvAsil) || !Number.isFinite(oran)) {
      return { tamam: false, neden: `asıl faturadaki "${yazi(s.malHizmet).slice(0, 60)}" kaleminin tutarı okunamadı` }
    }
    let fiyat = fiyatAsil
    let kdvTutari = kdvAsil
    let birimFiyat = String(s.birimFiyat ?? tl(fiyatAsil / miktar))
    if (adet !== miktar) {
      // Kısmi iade: birim fiyat × adet; kuruşu kuruşuna kurulamıyorsa elle.
      const birim = fiyatAsil / miktar
      fiyat = r2(birim * adet)
      kdvTutari = r2((fiyat * oran) / 100)
      if (Math.abs(r2(birim * miktar) - fiyatAsil) > 1e-9) return { tamam: false, neden: 'kısmi iadede birim fiyat kuruşa bölünmüyor' }
      birimFiyat = String(r10(birim))
    }
    matrah = r2(matrah + fiyat)
    kdv = r2(kdv + kdvTutari)
    kalemler.push({ ad: yazi(s.malHizmet), adet, tutar: r2(fiyat + kdvTutari) })
    malHizmetTable.push({
      malHizmet: yazi(s.malHizmet),
      miktar: adet,
      birim: String(s.birim ?? 'C62'),
      birimFiyat,
      fiyat: tl(fiyat),
      iskontoArttm: 'İskonto',
      iskontoOrani: 0,
      iskontoTutari: '0',
      iskontoNedeni: '',
      malHizmetTutari: tl(fiyat),
      kdvOrani: String(oran),
      vergiOrani: 0,
      kdvTutari: tl(kdvTutari),
      vergininKdvTutari: '0',
      ozelMatrahTutari: '0',
      hesaplananotvtevkifatakatkisi: '0',
      ...(s.gtip ? { gtip: String(s.gtip) } : {}),
    })
  }
  const toplam = r2(matrah + kdv)
  if (!(toplam > 0)) return { tamam: false, neden: 'iade tutarı sıfır' }
  if (g.kalemler === 'tamami') {
    const asilToplam = tutarOku(a.odenecekTutar ?? a.vergilerDahilToplamTutar)
    if (!Number.isFinite(asilToplam) || Math.abs(asilToplam - toplam) > 1e-9) {
      return { tamam: false, neden: 'kalemlerin toplamı asıl faturanın toplamıyla aynı değil' }
    }
  }

  const not = iadeNotu(g, asilTarih, toplam)
  const alici = Object.fromEntries(ALICI.map((k) => [k, k === 'sehir' ? String(a[k] ?? ' ') || ' ' : yazi(a[k])]))
  const jp: Record<string, unknown> = {
    faturaUuid: '',
    belgeNumarasi: '',
    faturaTarihi: an.tarih,
    saat: an.saat,
    paraBirimi: 'TRY',
    dovzTLkur: '0',
    faturaTipi: 'IADE',
    hangiTip: '5000/30000',
    ...alici,
    irsaliyeNumarasi: '',
    irsaliyeTarihi: '',
    iadeTable: [{ faturaNo: g.asilBelge, duzenlenmeTarihi: asilTarih }],
    ihracKayitliKarsiBelgeNo: '',
    yatirimTesvikNumarasi: '',
    yatirimTesvikTarihi: an.tarih,
    kdvOranKontrolMuafiyeti: false,
    vergiCesidi: ' ',
    malHizmetTable,
    tip: 'İskonto',
    matrah: tl(matrah),
    malhizmetToplamTutari: tl(matrah),
    toplamIskonto: '0',
    hesaplanankdv: tl(kdv),
    vergilerToplami: tl(kdv),
    vergilerDahilToplamTutar: tl(toplam),
    odenecekTutar: tl(toplam),
    not,
    siparisNumarasi: '',
    siparisTarihi: '',
    fisNo: '',
    fisTarihi: '',
    fisSaati: ' ',
    fisTipi: ' ',
    zRaporNo: '',
    okcSeriNo: '',
  }
  return { tamam: true, jp, toplam, kalemler, not }
}
