/**
 * İade belgeleri — bulma ve e-Arşiv İADE taslağı açma (7 Ara 2026).
 * Saf kısım: iadeFatura.ts. Çağıran: /api/fatura/iade — yalnız paneldeki düğmeler
 * (27 Ara 2026; zamanlanmış iş yok). Her düğme yalnız kendi işini yapar:
 *  'onizleme' bakar, yazmaz · 'taslak' kısmi iade taslaklarını açar ·
 *  'iptal' yalnız ekranda gösterilip onaylanan faturalara iptal talebi yollar.
 * İptal talebi taslak değildir, GİB'e gider; bu yüzden onaylanan liste ayrıca istenir
 * ve o an yeniden hesaplanan listeyle karşılaştırılır.
 *
 * Kaynaklar:
 *  - Trendyol: satıcının KABUL ettiği iade talepleri (claims, claimItemStatus
 *    = Accepted), son IADE_GUNU gün. Talep başına bir iade belgesi; işaret
 *    "İADE TALEBİ: <talep no>". Kalemler talepteki ürün adı ve adediyle.
 *  - nbsteelora.com: ödemesi iade edilmiş (payment_refunded_at) ve 1 Ara
 *    2026'dan sonra verilmiş sipariş; tamamı iade sayılır. İşaret
 *    "İADE EDİLEN SİPARİŞ: NBS-…".
 * Asıl fatura GİB'de notundaki "SİPARİŞ NO" ile bulunur; TEK, imzalı bir satış
 * faturası olmalı. Yoksa (ör. eski şirketin hesabında kalan fatura) elle.
 *
 * NE YAPILIR (7 Ara 2026, BB'nin uygulaması üzerine):
 *  - Siparişin TAMAMI iade edildiyse asıl faturaya GİB'de İPTAL TALEBİ açılır
 *    (BB'nin 7 Ara'ya kadarki iadelerde elle yaptığı). Nihai tüketiciye
 *    kesilmiş e-Arşiv faturasında iptali satıcı başlatır.
 *  - KISMİ iadede (bazı kalemler) iptal yapılamaz; iade edilen kalemler için
 *    e-Arşiv İADE faturası taslağı açılır (iadeFatura.ts), imza BB'de.
 * BAŞLANGIÇ: yalnız 8 Ara 2026 00.00'dan sonra kabul edilen / ödemesi iade
 * edilen iadeler. Öncekiler BB tarafından elle iptal edildi; sistem onlara
 * dokunmaz (BB, 7 Ara 2026).
 * Otomatik fatura işiyle aynı kilit.
 * Kişisel veri loglanmaz ve panele dönmez: yalnız sipariş/belge no, kalem adı,
 * adet, tutar.
 */
import { createServiceClient } from '@/lib/supabase/service'
import { getHeaders, istek } from '@/lib/trendyol/client'
import { belgeGetir, belgeleriAralikta, faturaOlustur, gibCikis, gibGiris, iptalTalebiOlustur, istanbulSimdi, type GibOturum } from './gib'
import { IMZALI, nottakiSiparisler } from './eslesme'
import { iadeTaslagi, notundaIsaretVar, type IadeKalemi } from './iadeFatura'
import { kilitAl, kilitBirak } from './is'
import { SITE_ALANLARI, SITE_FATURA_BASLANGIC, type SiteSiparisi } from './siteSiparis'

const GUN = 86_400_000
/** Bu andan önce kabul edilmiş / ödemesi iade edilmiş iadelere dokunulmaz (BB, 7 Ara 2026). */
export const IADE_BASLANGIC = Date.parse('2026-12-08T00:00:00+03:00')
const iptalAnahtari = (isaret: string) => `iade_iptal:${isaret}`
/** Bu kadar gün içinde kabul edilmiş iadeler aranır. */
export const IADE_GUNU = 42
/** GİB'de geriye en çok bu kadar gün bakılır (asıl fatura sipariş gününden sonra kesilir). */
const GIB_EN_FAZLA_GUN = 75
const TUR_BASINA_EN_FAZLA = 10
const ES_ZAMANLI = 3

export interface IadeAdayi {
  kaynak: 'trendyol' | 'site'
  siparis: string
  isaret: string
  siparisZamani: number
  kalemler: IadeKalemi[] | 'tamami'
}

export type IadeKipi = 'onizleme' | 'taslak' | 'iptal'

export interface IadeIsiSonucu {
  kip: IadeKipi
  zaman: string
  aday: number
  kesilecek: { siparis: string; asilBelge: string; kalemler: { ad: string; adet: number; tutar: number }[]; tutar: number }[]
  kesildi: { siparis: string; tutar: number }[]
  /** Tamamı iade edilen sipariş: asıl faturaya iptal talebi. */
  iptalEdilecek: { siparis: string; asilBelge: string; tutar: number }[]
  iptalEdildi: { siparis: string; asilBelge: string }[]
  mevcut: { siparis: string; belge: string; onay: string }[]
  elle: { siparis: string; neden: string }[]
  hatalar: string[]
}

const mesaj = (e: unknown) => String((e as Error)?.message ?? e).slice(0, 240)
const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms))

function saticiKimligi(): string {
  const s = process.env.TRENDYOL_SUPPLIER_ID?.trim()
  if (!s) throw new Error('TRENDYOL_SUPPLIER_ID tanımlı değil')
  return s
}

/**
 * Trendyol'da kabul edilmiş iade talepleri. Yanıt biçimi beklenenden farklıysa
 * o talep "elle" olur; tutar ve ad hiçbir zaman tahmin edilmez.
 */
export async function trendyolIadeleri(simdi = Date.now()): Promise<{ adaylar: IadeAdayi[]; elle: { siparis: string; neden: string }[] }> {
  const satici = saticiKimligi()
  const adaylar: IadeAdayi[] = []
  const elle: { siparis: string; neden: string }[] = []
  const gorulen = new Set<string>()
  // Trendyol tek sorguda en çok iki hafta veriyor; 14'er günlük parçalar.
  for (let bitis = simdi; bitis > simdi - IADE_GUNU * GUN; bitis -= 14 * GUN) {
    const bas = Math.max(simdi - IADE_GUNU * GUN, bitis - 14 * GUN)
    for (let sayfa = 0; sayfa < 10; sayfa++) {
      const url =
        `https://apigw.trendyol.com/integration/order/sellers/${satici}/claims` +
        `?claimItemStatus=Accepted&startDate=${bas}&endDate=${bitis}&page=${sayfa}&size=200`
      const y = await istek(url, { headers: getHeaders(), cache: 'no-store' }, 20_000)
      if (!y.ok) throw new Error(`Trendyol iade talepleri alınamadı (HTTP ${y.status})`)
      const veri = await y.json()
      for (const t of (veri?.content ?? []) as Record<string, unknown>[]) {
        const talep = String(t?.id ?? '')
        const siparis = String(t?.orderNumber ?? '')
        if (!talep || !siparis || gorulen.has(talep)) continue
        gorulen.add(talep)
        // 8 Ara 2026'dan önce sonuçlanmış iadelere dokunulmaz.
        const degisim = Number(t.lastModifiedDate) || Number(t.claimDate) || 0
        if (degisim < IADE_BASLANGIC) continue
        const sayac = new Map<string, number>()
        let bicimHatasi = ''
        for (const it of (Array.isArray(t.items) ? t.items : []) as Record<string, unknown>[]) {
          const ad = String((it?.orderLine as Record<string, unknown> | undefined)?.productName ?? '').trim()
          const kabul = ((Array.isArray(it?.claimItems) ? it.claimItems : []) as Record<string, unknown>[]).filter(
            (c) => String((c?.claimItemStatus as Record<string, unknown> | undefined)?.name ?? '') === 'Accepted'
          ).length
          if (!kabul) continue
          if (!ad) bicimHatasi = 'iade talebinde ürün adı yok'
          sayac.set(ad, (sayac.get(ad) ?? 0) + kabul)
        }
        if (bicimHatasi || !sayac.size) {
          elle.push({ siparis, neden: bicimHatasi || 'iade talebinde kabul edilmiş kalem okunamadı' })
          continue
        }
        adaylar.push({
          kaynak: 'trendyol',
          siparis,
          isaret: `İADE TALEBİ: ${talep}`,
          siparisZamani: Number(t.orderDate) || Number(t.claimDate) || simdi,
          kalemler: [...sayac].map(([ad, adet]) => ({ ad, adet })),
        })
      }
      if (sayfa + 1 >= Number(veri?.totalPages ?? 1)) break
    }
  }
  return { adaylar, elle }
}

/** Ödemesi iade edilmiş site siparişleri (1 Ara 2026'dan sonra verilmiş). */
export async function siteIadeleri(simdi = Date.now()): Promise<{ adaylar: IadeAdayi[]; elle: { siparis: string; neden: string }[] }> {
  const { data, error } = await createServiceClient()
    .from('orders')
    .select(SITE_ALANLARI)
    .not('payment_refunded_at', 'is', null)
    .gte('payment_refunded_at', new Date(Math.max(IADE_BASLANGIC, simdi - IADE_GUNU * GUN)).toISOString())
    .gte('created_at', new Date(SITE_FATURA_BASLANGIC).toISOString())
    .limit(100)
  if (error) throw new Error(`site iadeleri okunamadı: ${error.message}`)
  const adaylar: IadeAdayi[] = []
  const elle: { siparis: string; neden: string }[] = []
  for (const o of (data ?? []) as SiteSiparisi[]) {
    if (!['refunded', 'cancelled', 'returned'].includes(o.status)) {
      elle.push({ siparis: o.order_number, neden: `kısmi iade olabilir (durum: ${o.status}); iade belgesi elle` })
      continue
    }
    adaylar.push({
      kaynak: 'site',
      siparis: o.order_number,
      isaret: `İADE EDİLEN SİPARİŞ: ${o.order_number}`,
      siparisZamani: Date.parse(o.created_at) || simdi,
      kalemler: 'tamami',
    })
  }
  return { adaylar, elle }
}

async function sinirli<T, R>(ogeler: T[], f: (x: T) => Promise<R>): Promise<R[]> {
  const sonuc = new Array<R>(ogeler.length)
  let sira = 0
  await Promise.all(
    Array.from({ length: Math.min(ES_ZAMANLI, ogeler.length) }, async () => {
      while (sira < ogeler.length) {
        const k = sira++
        sonuc[k] = await f(ogeler[k])
      }
    })
  )
  return sonuc
}

/** Ekranda onaylanan iptal: sipariş ve asıl fatura birlikte. */
export const iptalOnayi = (x: { siparis: string; asilBelge: string }) => `${x.siparis}|${x.asilBelge}`

export async function iadeIsi(kip: IadeKipi, onaylanan: string[] = []): Promise<IadeIsiSonucu> {
  const an = istanbulSimdi()
  const s: IadeIsiSonucu = { kip, zaman: `${an.tarih} ${an.saat}`, aday: 0, kesilecek: [], kesildi: [], iptalEdilecek: [], iptalEdildi: [], mevcut: [], elle: [], hatalar: [] }

  const kullanici = process.env.GIB_KULLANICI?.trim()
  const sifre = process.env.GIB_SIFRE?.trim()
  if (!kullanici || !sifre) {
    s.hatalar.push('GİB giriş bilgisi tanımlı değil')
    return s
  }

  const adaylar: IadeAdayi[] = []
  for (const kaynak of [trendyolIadeleri, siteIadeleri]) {
    try {
      const r = await kaynak()
      adaylar.push(...r.adaylar)
      s.elle.push(...r.elle)
    } catch (e) {
      s.hatalar.push(mesaj(e))
    }
  }
  s.aday = adaylar.length
  if (!adaylar.length) return s

  const kilit = await kilitAl().catch(() => null)
  if (!kilit) {
    s.hatalar.push('başka bir fatura turu sürüyor; birkaç dakika sonra tekrar deneyin')
    return s
  }
  let oturum: GibOturum | null = null
  try {
    oturum = await gibGiris(kullanici, sifre)
    const bugun = an.gun
    const enEski = Math.min(...adaylar.map((a) => a.siparisZamani))
    const bas = new Date(Math.max(bugun.getTime() - (GIB_EN_FAZLA_GUN - 1) * GUN, Math.floor(enEski / GUN) * GUN - GUN))
    const liste = await belgeleriAralikta(oturum, bas, bugun)
    const detaylar = await sinirli(liste, (b) => belgeGetir(oturum!, b.ettn))
    const kayitlar = liste.map((b, i) => ({ b, d: detaylar[i] }))

    const isler: { aday: IadeAdayi; jp: Record<string, unknown>; toplam: number }[] = []
    const iptaller: { aday: IadeAdayi; ettn: string; belge: string }[] = []
    for (const a of adaylar) {
      // Bu iade daha önce kesildi mi (taslak, imzalı, silinmiş — hepsi sayılır)?
      const onceki = kayitlar.find((k) => notundaIsaretVar(k.d.not, a.isaret))
      if (onceki) {
        s.mevcut.push({ siparis: a.siparis, belge: onceki.b.belgeNumarasi, onay: onceki.b.onayDurumu })
        continue
      }
      const asillar = kayitlar.filter(
        (k) => String(k.d.faturaTipi ?? '') === 'SATIS' && nottakiSiparisler(k.d.not).includes(a.siparis)
      )
      if (asillar.length !== 1) {
        s.elle.push({
          siparis: a.siparis,
          neden: asillar.length ? 'siparişin birden çok satış faturası var' : 'asıl satış faturası bu GİB hesabında bulunamadı',
        })
        continue
      }
      const asil = asillar[0]
      if (asil.b.onayDurumu !== IMZALI) {
        s.elle.push({ siparis: a.siparis, neden: `asıl fatura ${asil.b.belgeNumarasi || '(numarasız)'} imzalı değil (${asil.b.onayDurumu})` })
        continue
      }
      // Tamamı mı iade? (Asıl faturanın her kalemi, adediyle.)
      const asilSatirlar = (Array.isArray(asil.d.malHizmetTable) ? asil.d.malHizmetTable : []) as Record<string, unknown>[]
      const tamami =
        a.kalemler === 'tamami' ||
        (asilSatirlar.length > 0 &&
          asilSatirlar.every((sat) => {
            const ad = String(sat.malHizmet ?? '').replace(/\s+/g, ' ').trim().toLocaleUpperCase('tr-TR')
            const adet = (a.kalemler as IadeKalemi[])
              .filter((k) => k.ad.replace(/\s+/g, ' ').trim().toLocaleUpperCase('tr-TR') === ad)
              .reduce((t, k) => t + k.adet, 0)
            return adet === Number(sat.miktar)
          }) &&
          (a.kalemler as IadeKalemi[]).reduce((t, k) => t + k.adet, 0) === asilSatirlar.reduce((t, x) => t + Number(x.miktar), 0))
      if (tamami) {
        const { data: isaretli } = await createServiceClient().from('alert_state').select('key').eq('key', iptalAnahtari(a.isaret)).maybeSingle()
        if (isaretli) {
          s.mevcut.push({ siparis: a.siparis, belge: asil.b.belgeNumarasi, onay: 'iptal talebi açıldı' })
          continue
        }
        s.iptalEdilecek.push({ siparis: a.siparis, asilBelge: asil.b.belgeNumarasi, tutar: Number(String(asil.d.odenecekTutar ?? '0')) })
        iptaller.push({ aday: a, ettn: asil.b.ettn, belge: asil.b.belgeNumarasi })
        continue
      }
      const t = iadeTaslagi(
        { asil: asil.d, asilBelge: asil.b.belgeNumarasi, asilOnay: asil.b.onayDurumu, kalemler: a.kalemler, isaret: a.isaret, siparis: a.siparis },
        an
      )
      if (!t.tamam) {
        s.elle.push({ siparis: a.siparis, neden: t.neden })
        continue
      }
      s.kesilecek.push({ siparis: a.siparis, asilBelge: asil.b.belgeNumarasi, kalemler: t.kalemler, tutar: t.toplam })
      isler.push({ aday: a, jp: t.jp, toplam: t.toplam })
    }

    if (kip === 'iptal') {
      const db = createServiceClient()
      const secilen = iptaller.filter((ip) => onaylanan.includes(iptalOnayi({ siparis: ip.aday.siparis, asilBelge: ip.belge })))
      for (const ip of secilen.slice(0, TUR_BASINA_EN_FAZLA)) {
        // Önce işaret (çift talep olmasın); GİB reddederse geri alınır.
        const simdi = new Date().toISOString()
        const { error } = await db.from('alert_state').insert({
          key: iptalAnahtari(ip.aday.isaret),
          fingerprint: ip.belge,
          last_sent_at: simdi,
          count: 1,
          first_seen_at: simdi,
          updated_at: simdi,
        })
        if (error) {
          s.hatalar.push(`${ip.aday.siparis}: iptal kaydı yazılamadı (${error.message})`)
          continue
        }
        try {
          await iptalTalebiOlustur(oturum, ip.ettn, `Sipariş ${ip.aday.siparis} müşteri tarafından iade edildi (${ip.aday.isaret}).`)
          s.iptalEdildi.push({ siparis: ip.aday.siparis, asilBelge: ip.belge })
        } catch (e) {
          await db.from('alert_state').delete().eq('key', iptalAnahtari(ip.aday.isaret))
          s.elle.push({ siparis: ip.aday.siparis, neden: `iptal talebi açılamadı: ${mesaj(e)}` })
        }
        await bekle(400)
      }
      if (secilen.length > TUR_BASINA_EN_FAZLA) s.hatalar.push(`${secilen.length - TUR_BASINA_EN_FAZLA} iptal bir sonraki basışa kaldı`)
    }
    if (kip === 'taslak') {
      for (const is of isler.slice(0, TUR_BASINA_EN_FAZLA)) {
        try {
          await faturaOlustur(oturum, is.jp)
          s.kesildi.push({ siparis: is.aday.siparis, tutar: is.toplam })
        } catch (e) {
          s.hatalar.push(`${is.aday.siparis}: ${mesaj(e)}`)
        }
        await bekle(400)
      }
      if (isler.length > TUR_BASINA_EN_FAZLA) s.hatalar.push(`${isler.length - TUR_BASINA_EN_FAZLA} iade bir sonraki basışa kaldı`)
    }
    return s
  } catch (e) {
    s.hatalar.push(mesaj(e))
    return s
  } finally {
    if (oturum) await gibCikis(oturum)
    await kilitBirak(kilit)
  }
}
