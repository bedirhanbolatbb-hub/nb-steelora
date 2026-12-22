import { havaleMi, type SiparisSatiri } from './siparisTipi'

/**
 * Havale/EFT siparişinin iki sorusu — saf, panel + posta + takip sayfası aynı
 * cevabı kullanır (22 Ara 2026):
 *   1) Ödeme hangi güne kadar bekleniyor, o gün geçti mi?
 *   2) Müşterinin hesabına geri gönderilecek para var mı?
 *
 * (2) neden var: havalede para kendiliğinden dönmez, bankadan elle gönderilir.
 * İptal/iade edilen siparişte bunu hatırlatan hiçbir yer yoktu; müşteriye ise
 * "ödemeniz iade edildi" yazılabiliyordu.
 */

const DILIM = 'Europe/Istanbul'

/** İstanbul takvimine göre YYYY-MM-DD. */
export function gunAnahtari(t: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: DILIM, year: 'numeric', month: '2-digit', day: '2-digit' }).format(t)
}

/** "24 Aralık Perşembe" — son gün müşteriye böyle söylenir. */
export function gunYaz(t: string | Date): string {
  return new Date(t).toLocaleDateString('tr-TR', { timeZone: DILIM, day: 'numeric', month: 'long', weekday: 'long' })
}

/** "20 Şubat 2027" */
export function tarihYaz(t: string | Date): string {
  return new Date(t).toLocaleDateString('tr-TR', { timeZone: DILIM, day: 'numeric', month: 'long', year: 'numeric' })
}

type HavaleSatiri = Pick<SiparisSatiri, 'status' | 'metadata'>

/** Ödemesi beklenen havale siparişinin son günü ("24 Aralık Perşembe"); yoksa null. */
export function sonOdemeGunu(o: HavaleSatiri): string | null {
  const t = o.metadata?.havale?.son_odeme
  return havaleMi(o) && o.status === 'pending' && t ? gunYaz(t) : null
}

/**
 * Son günün üzerinden kaç gün geçti (0 = süre sürüyor). Müşteriye GÜN
 * söylendiği için o günün tamamı sayılır; saat farkıyla "süresi geçti" denmez.
 */
export function havaleGecikmeGunu(o: HavaleSatiri, simdi: Date = new Date()): number {
  const t = o.metadata?.havale?.son_odeme
  if (!havaleMi(o) || o.status !== 'pending' || !t) return 0
  const fark = Date.parse(gunAnahtari(simdi)) - Date.parse(gunAnahtari(new Date(t)))
  return Math.max(0, Math.round(fark / 86_400_000))
}

export type HavaleIadeBorcu = {
  tutar: number
  /** iptal: sipariş iptal edildi · urun: siparişten ürün çıkarıldı. */
  neden: 'iptal' | 'urun'
  ad?: string | null
}

const kurus = (n: number) => Math.round(n * 100) / 100

/**
 * Bankadan geri gönderilmesi gereken tutarlar. Teslim edilmiş siparişin
 * iadesi burada DEĞİL: o, ürün geri geldikten sonra "Müşteri talepleri"
 * sekmesinden yürür.
 */
export function havaleIadeBorclari(
  o: Pick<SiparisSatiri, 'status' | 'total' | 'payment_refunded_at' | 'metadata'>
): HavaleIadeBorcu[] {
  if (!havaleMi(o) || !o.metadata?.havale?.odeme_onaylandi) return []
  const borc: HavaleIadeBorcu[] = []
  if (o.status === 'cancelled' && !o.payment_refunded_at && Number(o.total) > 0) {
    borc.push({ tutar: kurus(Number(o.total)), neden: 'iptal' })
  }
  for (const k of o.metadata?.iptal_kalemler ?? []) {
    if (k?.saglayici === 'havale' && !k.gonderildi_at && Number(k.iadeTutari) > 0) {
      borc.push({ tutar: kurus(Number(k.iadeTutari)), neden: 'urun', ad: k.ad })
    }
  }
  return borc
}

export function borcToplami(borc: HavaleIadeBorcu[]): number {
  return kurus(borc.reduce((t, b) => t + b.tutar, 0))
}
