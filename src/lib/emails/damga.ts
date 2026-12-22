import { createServiceClient } from '@/lib/supabase/service'

/**
 * Gönderim damgası — orders.metadata.bildirim.<tür> = ISO zaman (Faz 29).
 *
 * İki işe yarar: aynı posta ikinci kez gitmez, gitmemiş olan gecelik süpürgede
 * bulunur (lib/emails/bildirimSuprugu).
 */

type DamgaMetasi = {
  bildirim?: Record<string, unknown>
  bildirim_id?: Record<string, unknown>
  [k: string]: unknown
}

async function metaOku(orderId: string): Promise<DamgaMetasi> {
  const { data } = await createServiceClient().from('orders').select('metadata').eq('id', orderId).maybeSingle()
  return (data?.metadata as DamgaMetasi | null) ?? {}
}

/** Bu tür daha önce damgalandı mı? */
export async function bildirimDamgasi(orderId: string, tur: string): Promise<string | null> {
  try {
    const d = (await metaOku(orderId)).bildirim?.[tur]
    return typeof d === 'string' ? d : null
  } catch {
    // Okunamazsa "damgasız" varsayılır: iki mail, hiç mail olmamasından iyidir.
    return null
  }
}

export async function bildirimDamgala(orderId: string, tur: string, resendId?: string | null): Promise<void> {
  try {
    const mevcut = await metaOku(orderId)
    // Faz 11C: Resend mesaj id'si de saklanır — teslim edildi mi sorusunun
    // cevabı ancak bu id ile sorgulanabiliyor. Eski damgalar (yalnız zaman)
    // olduğu gibi kalır; id ayrı haritada durur, hiçbir okuyucu kırılmaz.
    await createServiceClient()
      .from('orders')
      .update({
        metadata: {
          ...mevcut,
          bildirim: { ...(mevcut.bildirim ?? {}), [tur]: new Date().toISOString() },
          ...(resendId ? { bildirim_id: { ...(mevcut.bildirim_id ?? {}), [tur]: resendId } } : {}),
        },
      })
      .eq('id', orderId)
  } catch (e) {
    // Damga konamazsa süpürge aynı siparişi tekrar gönderebilir. İki bildirim,
    // hiç bildirim olmamasından iyidir.
    console.error('[bildirim] damga konamadı:', e instanceof Error ? e.message : e)
  }
}
