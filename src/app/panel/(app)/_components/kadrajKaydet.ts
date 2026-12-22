import type { Odak } from '@/lib/gorsel/vitrinOdagi'

/** Vitrin kadrajı kaydı (api/panel/kadraj). Hata mesajıyla düşer. */
export async function kadrajKaydet(govde: { genel: 'acik' | 'kapali' } | { odak: Record<string, Odak | null> }) {
  const res = await fetch('/api/panel/kadraj', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(govde),
  })
  const d = await res.json().catch(() => null)
  if (!res.ok || !d?.ok) throw new Error(d?.error || 'Kaydedilemedi')
}
