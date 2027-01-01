// ─── KART TANISI — bir denemenin Tosla'daki tam kaydı (1 Ocak 2027) ─────────
//
// Kart reddedilince asıl soru "sebep müşterinin kartında mı, bizde mi, Tosla'daki
// üye işyeri tanımımızda mı?" Sipariş kaydında yalnız bankanın kısa yanıtı
// duruyor. Burada Tosla'nın üç kaydı birlikte okunur:
//   sorgu   (inquiry)                          — sonuç, taksit sayısı, banka
//   hareket (history)                          — aynı siparişin bütün adımları
//   banka   (GetCommissionAndInstallmentInfo)  — ilk altı haneden kartın bankası
//                                                ve o banka için bize tanımlı oranlar
//
// YALNIZ OKUR: sipariş kaydına da Tosla'ya da hiçbir şey yazmaz.
// Kart numarası, kart sahibi, imza ve üye işyeri kimliği dışarı verilmez.
// Adını bilmediğimiz bir alanın değeri değil, yalnız adı döner.

import { type ToslaKimlik, alan, toslaIstegi } from './client'

type Kayit = Record<string, unknown>
type FetchImpl = (url: string, init: RequestInit) => Promise<Response>

/** Değeri gösterilebilecek alanlar (küçük harfle). Kişisel veri ve kimlik içermezler. */
const ACIK_ALANLAR = new Set([
  'code', 'message', 'transactiontype', 'createdate', 'orderid', 'transactionid',
  'bankresponsecode', 'bankresponsemessage', 'requeststatus', 'mdstatus', 'mderrormessage',
  'amount', 'currency', 'installmentcount', 'refundedamount', 'postauthedamount',
  'cardbankid', 'cardtypeid', 'commissionstatus', 'merchantcommissionrate', 'transactiondate',
  'bankid', 'bankcode', 'bankname', 'cardname', 'cardclass', 'cardtype', 'country', 'cardprefix',
  'count', 'hostreferencenumber',
])

export interface ToslaKaydi {
  alanlar: Record<string, string | number | boolean | null>
  /** Dolu gelen ama değeri gösterilmeyen alanların adları. */
  digerAlanlar: string[]
}

export function kaydiAyikla(v: Kayit): ToslaKaydi {
  const alanlar: ToslaKaydi['alanlar'] = {}
  const digerAlanlar: string[] = []
  for (const [ad, deger] of Object.entries(v)) {
    const duzDeger = deger === null || ['string', 'number', 'boolean'].includes(typeof deger)
    if (ACIK_ALANLAR.has(ad.toLowerCase()) && duzDeger) {
      alanlar[ad] = typeof deger === 'string' ? deger.slice(0, 200) : (deger as number | boolean | null)
    } else if (deger !== null && deger !== undefined && deger !== '') {
      digerAlanlar.push(ad)
    }
  }
  return { alanlar, digerAlanlar }
}

/** Maskeli karttan ilk altı hane (bankayı gösterir; kart numarası değildir). */
export function kartinIlkAltisi(maskeli: unknown): string | null {
  const m = typeof maskeli === 'string' ? /^\s*(\d{6})/.exec(maskeli.replace(/[ -]/g, '')) : null
  return m ? m[1] : null
}

/** Dönüşteki MdStatus: '1' doğrulandı, '2'–'4' kısmi, diğerleri doğrulanmadı. Biçimsizse null. */
export function ucDSonucu(x: unknown): string | null {
  return typeof x === 'string' && /^\d{1,2}$/.test(x.trim()) ? x.trim() : null
}

export interface BankaTanimi extends ToslaKaydi {
  bin: string
  /** Bize tanımlı oran paketleri: taksit anahtarı → oran. Boşsa o banka için paket yok. */
  paketler: Record<string, number | null>[]
  hata?: string
}

const hataMetni = (e: unknown): string => (e instanceof Error ? e.message : String(e)).slice(0, 300)

export async function bankaTanimi(k: ToslaKimlik, bin: string, fetchImpl?: FetchImpl): Promise<BankaTanimi> {
  try {
    const v = await toslaIstegi(k, 'GetCommissionAndInstallmentInfo', { bin: Number(bin) }, fetchImpl)
    const ham = alan(v, 'CommissionPackages')
    const paketler = (Array.isArray(ham) ? ham : []).map((p) => {
      const oranlar = p && typeof p === 'object' ? alan(p as Kayit, 'InstallmentRate') : null
      const out: Record<string, number | null> = {}
      for (const [ad, o] of Object.entries((oranlar ?? {}) as Kayit)) {
        const oran = o && typeof o === 'object' ? Number(alan(o as Kayit, 'Rate')) : NaN
        out[ad] = Number.isFinite(oran) ? oran : null
      }
      return out
    })
    return { bin, ...kaydiAyikla(v), paketler }
  } catch (e) {
    return { bin, alanlar: {}, digerAlanlar: [], paketler: [], hata: hataMetni(e) }
  }
}

export interface KartTanisi {
  sorgu:     ToslaKaydi | { hata: string }
  hareketler: ToslaKaydi[] | { hata: string }
  banka:     BankaTanimi | null
}

/** `gun`: denemenin Türkiye tarihi, yyyyMMdd. */
export async function kartTanisi(
  k: ToslaKimlik,
  a: { siparisNo: string; gun: string },
  fetchImpl?: FetchImpl,
): Promise<KartTanisi> {
  const [s, h] = await Promise.allSettled([
    toslaIstegi(k, 'inquiry', { orderId: a.siparisNo }, fetchImpl),
    toslaIstegi(k, 'history', { orderId: a.siparisNo, transactionDate: a.gun, page: 1, pageSize: 20 }, fetchImpl),
  ])
  const bin = s.status === 'fulfilled' ? kartinIlkAltisi(alan(s.value, 'CardNo')) : null
  const dokum = (v: Kayit): ToslaKaydi[] => {
    const liste = alan(v, 'Transactions')
    return Array.isArray(liste) ? liste.map((x) => kaydiAyikla((x ?? {}) as Kayit)) : [kaydiAyikla(v)]
  }
  return {
    sorgu: s.status === 'fulfilled' ? kaydiAyikla(s.value) : { hata: hataMetni(s.reason) },
    hareketler: h.status === 'fulfilled' ? dokum(h.value) : { hata: hataMetni(h.reason) },
    banka: bin ? await bankaTanimi(k, bin, fetchImpl) : null,
  }
}
