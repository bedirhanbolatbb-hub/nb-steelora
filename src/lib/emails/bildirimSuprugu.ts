import { createServiceClient } from '@/lib/supabase/service'
import { havaleMi, type SiparisSatiri } from '@/lib/orders/siparisTipi'
import { siparisiIlerlet } from '@/lib/orders/otomatikDurum'
import { bildirimAdresi } from './bildirim'
import { musteriMailiEngeli } from './musteriMaili'
import { iptalPostasiGerekli, siparisPostasiGonder } from './siparisPostasi'
import { yoneticiyeSiparisBildir } from './yoneticiBildirimi'

/**
 * Sipariş postalarının emniyet ağı (Faz 29, müşteri turu 22 Ara 2026).
 *
 * İlk gerçek siparişte bildirim maili kayboldu ve BB siparişten haberdar
 * olmadı. Bildirimin ödeme dönüşünün son adımı olması yapısal bir
 * kırılganlıktı: o zincirde herhangi bir yerde süre dolarsa kaybolan tam
 * olarak son adım oluyor.
 *
 * Her gönderim siparişe damgalanır (lib/emails/damga). Burası damgasız
 * kalanları bulup AYNI postayı gönderir; gecelik sağlık işinden çağrılır.
 * Yeni bir posta türü değildir, yeni bir zamanda gönderim de değildir: posta
 * sağlayıcı o an düştüğü için hiç gitmemiş olanlar tamamlanır.
 */

/**
 * Müşteri turu yalnız bu andan sonra verilen siparişlere bakar. Daha eskilerde
 * elle ilerletilen siparişin postası gitmiş ama damgası yok; onlara ikinci kez
 * yazılmasın.
 */
const MUSTERI_TURU_BASLANGIC = Date.parse('2026-12-23T00:00:00+03:00')

const YONETICI_PENCERESI_SAAT = 48
const MUSTERI_PENCERESI_SAAT = 7 * 24
/** Yanıttan sonra (after) gönderilmekte olan postayla yarışmasın. */
const TAZE_DK = 10

export type SuprukSonucu = {
  bakilan: number
  /** Yeniden gönderilen yönetici bildirimleri (sipariş no). */
  yonetici: string[]
  /** Yeniden gönderilen müşteri postaları ("NBS-… · onay"). */
  musteri: string[]
  hata: number
}

type Satir = SiparisSatiri & { id: string; status: string; created_at: string; updated_at: string | null }

/** Bu siparişte gitmiş olması gerekirken damgası olmayan müşteri postaları. */
export function eksikPostalar(o: SiparisSatiri): ('havale_talimati' | 'onay' | 'kargo' | 'teslimat' | 'iptal')[] {
  const damga = o.metadata?.bildirim ?? {}
  if (o.status === 'pending') return havaleMi(o) && !damga.havale_talimati ? ['havale_talimati'] : []
  if (o.status === 'cancelled') return !damga.iptal && iptalPostasiGerekli(o) ? ['iptal'] : []
  if (!['paid', 'preparing', 'shipped', 'delivered'].includes(String(o.status))) return []
  const eksik: ('onay' | 'kargo' | 'teslimat')[] = []
  if (!damga.onay) eksik.push('onay')
  if (o.status === 'shipped' && o.tracking_number && !damga.kargo) eksik.push('kargo')
  if (o.status === 'delivered' && !damga.teslimat && !o.review_invite_sent_at) eksik.push('teslimat')
  return eksik
}

export async function siparisPostalariniSupur(simdi = Date.now()): Promise<SuprukSonucu> {
  const sonuc: SuprukSonucu = { bakilan: 0, yonetici: [], musteri: [], hata: 0 }
  const { data, error } = await createServiceClient()
    .from('orders')
    .select('*')
    .gte('created_at', new Date(simdi - MUSTERI_PENCERESI_SAAT * 3_600_000).toISOString())
    .lt('updated_at', new Date(simdi - TAZE_DK * 60_000).toISOString())
    .order('created_at', { ascending: true })
    .limit(200)
  if (error) throw new Error(`siparişler okunamadı: ${error.message}`)

  const yoneticiAdresi = await bildirimAdresi()
  for (const o of (data ?? []) as Satir[]) {
    sonuc.bakilan++
    const yas = Date.parse(o.created_at)

    // Yönetici: ödemesi alınmış ya da havalesi beklenen her sipariş.
    const haberliOlmali = ['paid', 'preparing', 'shipped', 'delivered'].includes(o.status) || (o.status === 'pending' && havaleMi(o))
    if (haberliOlmali && !o.metadata?.bildirim?.yeni_siparis && yas >= simdi - YONETICI_PENCERESI_SAAT * 3_600_000) {
      try {
        if ((await yoneticiyeSiparisBildir(o)).gonderildi) sonuc.yonetici.push(o.order_number)
        else sonuc.hata++
      } catch {
        sonuc.hata++
      }
    }

    // Müşteri: adresi olmayan/engelli sipariş her gece hata saymasın.
    if (yas < MUSTERI_TURU_BASLANGIC || musteriMailiEngeli(o.guest_email, o.order_number, yoneticiAdresi)) continue
    const eksik = eksikPostalar(o)
    if (!eksik.length) continue
    try {
      const gonderilen: string[] = []
      for (const tur of eksik) {
        if (tur === 'kargo' || tur === 'teslimat') continue
        const g = await siparisPostasiGonder(o, tur)
        if (g.gonderildi) gonderilen.push(tur)
        else if (g.sebep === 'hata') sonuc.hata++
      }
      // Kargo ve teslim postası durum motorundan: teslimde kupon ve davet
      // damgası da orada tamamlanır.
      if (eksik.includes('kargo') || eksik.includes('teslimat')) {
        const i = await siparisiIlerlet(o.id, o.status === 'delivered' ? 'delivered' : 'shipped', o.tracking_number ?? null)
        gonderilen.push(...i.mailGonderildi)
      }
      if (gonderilen.length) sonuc.musteri.push(`${o.order_number} · ${gonderilen.join(' + ')}`)
    } catch (e) {
      sonuc.hata++
      console.error('[bildirim-supurge]', o.order_number, e instanceof Error ? e.message : e)
    }
  }
  return sonuc
}
