/**
 * Panelden seçilebilen durum geçişleri. "Ödendi" burada YOK (22 Ara 2026):
 * bankanın reddettiği kart siparişi tek dokunuşla "Ödendi" olabiliyordu; stok
 * düşmüyor, müşteriye onay gitmiyor, faturası kesiliyordu. Ödenmiş sayılmanın iki
 * yolu var: kartta Tosla sorgusu (lib/tosla/kartOdemesi), havalede "Ödeme
 * geldi, onayla" düğmesi.
 *
 * shipped → cancelled (22 Ara 2026): kargo firması yanlış seçilip gönderi iptal
 * edilince sipariş "Kargoda"da kilitleniyor, ne iptal ne para iadesi
 * yapılabiliyordu. Açık gönderisi olan sipariş yine iptal edilemez
 * (lib/admin/executeOrderCancellation).
 */
const ALLOWED: Record<string, Set<string>> = {
  pending: new Set(['pending', 'cancelled']),
  paid: new Set(['paid', 'preparing', 'cancelled']),
  preparing: new Set(['preparing', 'shipped', 'cancelled']),
  shipped: new Set(['shipped', 'delivered', 'cancelled']),
  delivered: new Set(['delivered']),
  cancelled: new Set(['cancelled']),
}

const ADMIN_STATUS_OPTION_ORDER = [
  'pending',
  'paid',
  'preparing',
  'shipped',
  'delivered',
  'cancelled',
] as const

/** Values allowed in the admin status dropdown for the current row (includes current status). */
export function getAdminSelectableOrderStatuses(current: string | null | undefined): string[] {
  const c = current || 'pending'
  const set = ALLOWED[c]
  if (!set) return [c]
  return ADMIN_STATUS_OPTION_ORDER.filter((s) => set.has(s))
}

export function validateOrderStatusTransition(from: string | null | undefined, to: string): string | null {
  const f = from || 'pending'
  if (f === to) return null
  const allowed = ALLOWED[f]
  if (!allowed || !allowed.has(to)) {
    return 'Sipariş bu duruma geçirilemez. Durumu bu sırada değişmiş olabilir; sayfayı yenileyip yeniden deneyin.'
  }
  return null
}
