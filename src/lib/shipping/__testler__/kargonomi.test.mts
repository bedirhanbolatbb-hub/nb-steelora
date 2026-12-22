/** Kargonomi bildirimi: durum eşlemesi, takip kodu alanları, imza (22 Ara 2026). */
import { createHmac } from 'node:crypto'

process.env.KARGONOMI_TOKEN = 'deneme'
process.env.KARGONOMI_WEBHOOK_SECRET = 'gizli'
const { KargonomiProvider } = await import('@/lib/shipping/providers/kargonomi')

let gecti = 0
let kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`  ${ok ? '✓' : '✗'} ${ad}${ok ? '' : ` → ${JSON.stringify(bulunan)} (beklenen ${JSON.stringify(beklenen)})`}`)
  if (ok) gecti++
  else kaldi++
}

const k = new KargonomiProvider()
const bildirim = (data: Record<string, unknown>, sir = 'gizli') => {
  const govde = JSON.stringify({ event_type: 'shipment.updated', data, meta: { idempotency_key: 'x' } })
  return k.parseWebhook(govde, new Headers({ 'X-Webhook-Signature': createHmac('sha256', sir).update(govde).digest('hex') }))
}
const kod = (data: Record<string, unknown>) => {
  const r = bildirim({ id: 7, status: 'webservice_shipment_started', ...data })
  return r.ok ? r.takipKodu : r.hata
}

esit('etiket basıldı → hâlâ hazırlanıyor', k.mapStatus('webservice_order_created'), 'hazirlaniyor')
esit('taşımada → yolda', k.mapStatus('webservice_shipment_started'), 'yolda')
esit('gerçek alan adı', kod({ shipping_webservice_tracking_code: 'HEPS1' }), 'HEPS1')
esit('barkod yedeği', kod({ shipping_webservice_barcode: 'HEPS2' }), 'HEPS2')
esit('eski alan adı', kod({ tracking_code: 'HEPS3' }), 'HEPS3')
esit('kod yoksa null', kod({}), null)
esit('sayı gelirse metne çevrilir', kod({ shipping_webservice_order_id: 123456789 }), '123456789')
const sahte = bildirim({ id: 7, status: 'webservice_shipment_delivered' }, 'yanlis')
esit('yanlış imza reddedilir', sahte.ok ? 'kabul' : sahte.status, 401)

console.log('yanıt vermeyen sunucu')
const asil = globalThis.fetch
let sinyal: AbortSignal | null | undefined
globalThis.fetch = (async (_u: unknown, init?: RequestInit) => {
  sinyal = init?.signal
  return new Response(JSON.stringify({ data: { status: 'ready' } }))
}) as typeof fetch
await k.fetchShipment('7')
globalThis.fetch = asil
esit('her istekte süre sınırı var', sinyal instanceof AbortSignal, true)

console.log(`\n  ${gecti} geçti, ${kaldi} kaldı`)
process.exit(kaldi ? 1 : 0)
