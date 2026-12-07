/**
 * İade belgeleri — bulma ve e-Arşiv İADE taslağı açma (7 Ara 2026).
 * Saf kısım: iadeFatura.ts. Çağıran: /api/fatura/iade (cron günde bir kez,
 * panelde önizleme ve "İade belgelerini kes" düğmesi).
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
 * Taslaklar imzasız açılır ("Onaylanmadı"); imza BB'de, satış faturalarıyla
 * aynı GİB İmza adımında. Otomatik fatura işiyle aynı kilit.
 * Kişisel veri loglanmaz ve panele dönmez: yalnız sipariş/belge no, kalem adı,
 * adet, tutar.
 */
import { createServiceClient } from '@/lib/supabase/service'
import { getHeaders, istek } from '@/lib/trendyol/client'
import { belgeGetir, belgeleriAralikta, faturaOlustur, gibCikis, gibGiris, istanbulSimdi, type GibOturum } from './gib'
import { IMZALI, nottakiSiparisler } from './eslesme'
import { iadeTaslagi, notundaIsaretVar, type IadeKalemi } from './iadeFatura'
import { kilitAl, kilitBirak } from './is'
import { SITE_ALANLARI, SITE_FATURA_BASLANGIC, type SiteSiparisi } from './siteSiparis'

const GUN = 86_400_000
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

export interface IadeIsiSonucu {
  kip: 'onizleme' | 'kes'
  zaman: string
  aday: number
  kesilecek: { siparis: string; asilBelge: string; kalemler: { ad: string; adet: number; tutar: number }[]; tutar: number }[]
  kesildi: { siparis: string; tutar: number }[]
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
    .gte('payment_refunded_at', new Date(simdi - IADE_GUNU * GUN).toISOString())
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

export async function iadeIsi(kip: 'onizleme' | 'kes'): Promise<IadeIsiSonucu> {
  const an = istanbulSimdi()
  const s: IadeIsiSonucu = { kip, zaman: `${an.tarih} ${an.saat}`, aday: 0, kesilecek: [], kesildi: [], mevcut: [], elle: [], hatalar: [] }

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

    if (kip === 'kes') {
      for (const is of isler.slice(0, TUR_BASINA_EN_FAZLA)) {
        try {
          await faturaOlustur(oturum, is.jp)
          s.kesildi.push({ siparis: is.aday.siparis, tutar: is.toplam })
        } catch (e) {
          s.hatalar.push(`${is.aday.siparis}: ${mesaj(e)}`)
        }
        await bekle(400)
      }
      if (isler.length > TUR_BASINA_EN_FAZLA) s.hatalar.push(`${isler.length - TUR_BASINA_EN_FAZLA} iade bir sonraki tura kaldı`)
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
