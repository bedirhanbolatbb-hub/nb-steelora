/**
 * Tarayıcıdan ölçüm gönderen TEK yer (Faz 12).
 *
 * 22 Ara 2026: aynı gönderim kodu dört dosyadaydı; sepet, arama ve ödeme
 * olayları için ayrıca bir parça indiriliyordu. Gönderim artık küçük ve ortak:
 * olay anında yola çıkar, sayfa hemen kapansa da kaybolmaz.
 *
 * Kurallar:
 *  - Ateşle-unut: sayfayı bekletmez, hiçbir koşulda fırlatmaz.
 *  - Oturum kimliği GÖNDERİLMEZ; sunucuda çerezsiz türetilir, istemci kendi
 *    kimliğini uyduramaz.
 *  - Otomasyonla sürülen tarayıcı (navigator.webdriver) ziyaretçi değildir:
 *    sıradan tarayıcı kimliğiyle gezen araçlar sayıma giriyordu.
 */

// Tek kaynak: lib/analytics/track.ts → ISTEMCI_OLAYLARI
import type { IstemciOlayi } from './track'

const UC = '/api/analytics/track'

export type OlayYuku = {
  path?: string
  referrer?: string | null
  productId?: string | null
  collectionSlug?: string | null
  searchQuery?: string | null
  value?: number | null
  meta?: Record<string, unknown>
}

export function izle(event: IstemciOlayi | 'page_view' | 'product_view', yuk: OlayYuku = {}): void {
  try {
    if (navigator.webdriver) return
    const govde = JSON.stringify({ event, path: window.location.pathname, ...yuk })
    // sendBeacon sayfa terk edilse bile ulaşır; yoksa keepalive'lı fetch.
    if (navigator.sendBeacon) {
      navigator.sendBeacon(UC, new Blob([govde], { type: 'application/json' }))
      return
    }
    void fetch(UC, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: govde,
      keepalive: true,
    }).catch(() => {})
  } catch {
    // Ölçüm hiçbir koşulda kullanıcı akışını bozmaz.
  }
}
