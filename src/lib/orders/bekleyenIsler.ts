import type { SupabaseClient } from '@supabase/supabase-js'
import { HAZIRLIK_IS_GUNU } from '@/lib/shipping'
import { DURUM_ETIKETLERI, type KargoDurumu } from '@/lib/shipping/providers/types'
import { borcToplami, gunAnahtari, havaleGecikmeGunu, havaleIadeBorclari } from './havaleTakibi'
import { havaleMi, odemeZamani, type SiparisSatiri } from './siparisTipi'

/**
 * Mağazanın elle yapması gereken, kendiliğinden ilerlemeyen işler
 * (22 Ara 2026). Sabah raporu ve panel ana sayfası aynı listeyi okur.
 *
 * KUSUR: süresi geçen havale, bankadan geri gönderilecek para, teslim
 * edilemeyen paket ve kargolanmayı bekleyen sipariş yalnız siparişin kendi
 * sayfasına bakınca anlaşılıyordu; hiçbir yer hatırlatmıyordu.
 */
export type BekleyenIs = { id: string; no: string; tutar: number; gun: number; durum?: string }

export type BekleyenIsler = {
  /** Son ödeme günü geçmiş, hâlâ bekleyen havale siparişleri (gün = gecikme). */
  gecikenHavale: BekleyenIs[]
  /** Müşterinin hesabına bankadan geri gönderilecek tutarlar. */
  geriGonderilecek: BekleyenIs[]
  /** Ödemesi alınalı söz verilen hazırlık süresini geçmiş, kargolanmamış (gün = iş günü). */
  kargolanmayan: BekleyenIs[]
  /** Teslim edilemeyen, geri dönen ya da kaybolan paketler. */
  sorunluGonderi: BekleyenIs[]
  /** Bir haftadan uzun süredir yolda olan paketler. */
  uzunYolda: BekleyenIs[]
}

const GUN_MS = 86_400_000
const UZUN_YOL_GUN = 7
const SORUNLU: KargoDurumu[] = ['teslim_edilemedi', 'iade_surecinde', 'kayip']

/** İki an arasında geçen iş günü (İstanbul takvimi, hafta sonu sayılmaz). */
export function gecenIsGunu(bas: Date, simdi: Date): number {
  const son = gunAnahtari(simdi)
  const t = new Date(`${gunAnahtari(bas)}T12:00:00Z`)
  let n = 0
  while (gunAnahtari(t) < son) {
    t.setUTCDate(t.getUTCDate() + 1)
    if (t.getUTCDay() !== 0 && t.getUTCDay() !== 6) n++
  }
  return n
}

export async function bekleyenIsler(supabase: SupabaseClient, simdi: Date = new Date()): Promise<BekleyenIsler> {
  const [siparisler, gonderiler, talepler] = await Promise.all([
    supabase
      .from('orders')
      .select('id, order_number, status, total, created_at, payment_refunded_at, metadata')
      .gte('created_at', new Date(simdi.getTime() - 90 * GUN_MS).toISOString())
      .order('created_at', { ascending: true })
      .limit(1000),
    supabase
      .from('shipments')
      .select('order_id, status, created_at')
      .is('cancelled_at', null)
      .in('status', [...SORUNLU, 'yolda', 'dagitimda']),
    // Ürünü teslim alınmış, parası henüz gönderilmemiş iadeler.
    supabase.from('order_requests').select('order_id').eq('status', 'inspecting'),
  ])
  if (siparisler.error) throw new Error(siparisler.error.message)

  const liste = (siparisler.data ?? []) as (SiparisSatiri & { id: string })[]
  const teslimAlinan = new Set((talepler.data ?? []).map((t) => String(t.order_id)))
  const isYap = (o: SiparisSatiri & { id: string }, gun: number, tutar = Number(o.total) || 0): BekleyenIs => ({
    id: o.id,
    no: o.order_number,
    tutar,
    gun,
  })

  const sonuc: BekleyenIsler = {
    gecikenHavale: [],
    geriGonderilecek: [],
    kargolanmayan: [],
    sorunluGonderi: [],
    uzunYolda: [],
  }

  for (const o of liste) {
    const gecikme = havaleGecikmeGunu(o, simdi)
    if (gecikme > 0) sonuc.gecikenHavale.push(isYap(o, gecikme))

    const iade = havaleMi(o) && teslimAlinan.has(o.id) && !o.payment_refunded_at ? Number(o.total) || 0 : 0
    const borc = borcToplami(havaleIadeBorclari(o)) + iade
    if (borc > 0) sonuc.geriGonderilecek.push(isYap(o, 0, borc))

    const odeme = ['paid', 'preparing'].includes(String(o.status)) ? odemeZamani(o) : null
    const bekleme = odeme ? gecenIsGunu(odeme, simdi) : 0
    if (bekleme > HAZIRLIK_IS_GUNU.max) sonuc.kargolanmayan.push(isYap(o, bekleme))
  }

  const siparis = new Map(liste.map((o) => [o.id, o]))
  for (const g of gonderiler.data ?? []) {
    const o = siparis.get(String(g.order_id))
    if (!o || ['cancelled', 'delivered'].includes(String(o.status))) continue
    const gun = Math.floor((simdi.getTime() - Date.parse(g.created_at)) / GUN_MS)
    const durum = g.status as KargoDurumu
    if (SORUNLU.includes(durum)) sonuc.sorunluGonderi.push({ ...isYap(o, gun), durum: DURUM_ETIKETLERI[durum] })
    else if (gun > UZUN_YOL_GUN) sonuc.uzunYolda.push({ ...isYap(o, gun), durum: DURUM_ETIKETLERI[durum] })
  }
  return sonuc
}
