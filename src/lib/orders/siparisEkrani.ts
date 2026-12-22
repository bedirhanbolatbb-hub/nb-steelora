import type { SupabaseClient } from '@supabase/supabase-js'
import { talepEkrani, type TalepEkrani, type TalepSiparisi } from '@/lib/iade/talepAc'
import { siparisKuponlari, type SiparisKuponu } from '@/lib/kuponlar/ikinciSiparis'
import { DURUM_ETIKETLERI, type KargoDurumu } from '@/lib/shipping/providers/types'
import type { SiparisSatiri } from './siparisTipi'
import { takipAdimi, takipDurumu, type TakipDurumu } from './takipDurumu'

/** Müşterinin gördüğü sipariş: kargo takip sonucu ve Hesabım → Siparişlerim aynısını basar. */
export type SiparisEkrani = TakipDurumu & {
  siparisNo: string
  adim: number
  teslimEdildi: boolean
  kargo: { firma: string | null; takipKodu: string | null } | null
  hareketler: { etiket: string; not: string | null; zaman: string }[]
  talep: TalepEkrani | null
  kupon: SiparisKuponu | null
}

/**
 * `sahibi`: siparişin sahibi doğrulandı mı (oturum ya da numara + e-posta).
 * Talep, iade kodu ve kupon yalnız ona döner; takip kodu etikette yazar,
 * siparişin sahibi olduğunu kanıtlamaz. Yanıtta ad, adres, telefon hiç yoktur.
 */
export async function siparisEkrani(
  supabase: SupabaseClient,
  order: SiparisSatiri & TalepSiparisi,
  sahibi: boolean
): Promise<SiparisEkrani> {
  // İptal edilen gönderi siparişin durumu değildir: yerine yenisi açılabilir.
  const { data: gonderi } = await supabase
    .from('shipments')
    .select('id, status, tracking_code, carrier_name')
    .eq('order_id', order.id)
    .is('cancelled_at', null)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const paket = (gonderi?.status as KargoDurumu | undefined) ?? null

  const [olaylar, talep, kuponlar] = await Promise.all([
    gonderi
      ? supabase
          .from('shipment_events')
          .select('status, note, occurred_at, source')
          .eq('shipment_id', gonderi.id)
          .order('occurred_at', { ascending: true })
      : null,
    sahibi ? talepEkrani(supabase, order) : null,
    sahibi && order.status === 'delivered' ? siparisKuponlari(supabase, [order.id]) : null,
  ])

  // Mağazanın kendi notları ("HepsiJET seçildi — 88.9 TL") müşteriye dönmez:
  // yalnız kargo firmasının bildirdiği not. Aynı durumun üst üste kaydı tek satır.
  const hareketler: SiparisEkrani['hareketler'] = []
  for (const o of olaylar?.data ?? []) {
    const etiket = DURUM_ETIKETLERI[o.status as KargoDurumu] ?? o.status
    const not = o.source === 'webhook' ? o.note : null
    if (hareketler.at(-1)?.etiket === etiket && !not) continue
    hareketler.push({ etiket, not, zaman: o.occurred_at })
  }

  const firma = gonderi?.carrier_name && gonderi.carrier_name !== '—' ? gonderi.carrier_name : null
  const takipKodu = gonderi?.tracking_code ?? order.tracking_number ?? null
  return {
    siparisNo: order.order_number,
    ...takipDurumu(order, paket),
    adim: takipAdimi(order, paket),
    teslimEdildi: order.status === 'delivered',
    kargo:
      ['pending', 'cancelled'].includes(order.status) || !(firma || takipKodu) ? null : { firma, takipKodu },
    hareketler,
    talep,
    kupon: kuponlar?.[order.id] ?? null,
  }
}
