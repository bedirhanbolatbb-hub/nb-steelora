import { after } from 'next/server'
import { headers } from 'next/headers'
import { olayYaz, istektenKimlik, botMu, cihazTipi, type AnalyticsEvent } from './track'
import { oturumKimligi, istekIp } from './session'
import { uyeKimligi } from './uye'
import { olcumeDahilMi } from './kendiTrafik'

/**
 * Sunucu tarafı ölçüm (Faz 12).
 *
 * page_view ve product_view burada yazılır: reklam engelleyiciler etkilemez,
 * istemciye tek bayt JS eklenmez. `after()` sayesinde yazım yanıt gönderildikten
 * SONRA çalışır — sayfa hiç yavaşlamaz.
 */
export async function sunucuOlayi(
  event: Extract<AnalyticsEvent, 'page_view' | 'product_view'>,
  ek?: { path?: string; productId?: string | null; collectionSlug?: string | null }
): Promise<void> {
  try {
    const h = await headers()
    const ua = h.get('user-agent')
    if (botMu(ua)) return

    // Next, listede görünen bağlantıların sayfalarını arka planda önceden
    // ister (Next-Router-Prefetch: 1). Bu istekler de sunucu bileşenini
    // çalıştırdığı için ziyaret gibi sayılıyordu: canlı veride tek oturumda
    // 6 dakikada 68 ürün sayfası göründü (54 product_view). Kullanıcının
    // görmediği sayfa ziyaret değildir — prefetch ölçülmez. Gerçek istemci
    // gezinmesi de RSC isteğidir ama prefetch başlığını taşımaz, o yüzden
    // yalnız bu başlığa bakılır.
    if (h.get('next-router-prefetch') === '1') return

    // Kendi ziyaretlerimiz sayılmaz (Faz 32): panel oturumu açık olan tarayıcı
    // ya da "beni ölçme" tercihi konmuş cihaz ölçüme girmez.
    if (!(await olcumeDahilMi(h.get('cookie')))) return

    const sessionId = oturumKimligi(istekIp(h), ua, h.get('accept-language'))
    // Tuz yoksa kimlik üretilemez; şişmiş sayı yazmaktansa ölçümü atlarız.
    if (!sessionId) return
    const { visitorId, consentVar } = istektenKimlik(h.get('cookie'))
    // Yolu proxy başlığa yazar (src/proxy.ts).
    const path = ek?.path ?? h.get('x-nb-path') ?? null
    const referrer = h.get('referer')
    const device = cihazTipi(ua)
    // Kampanya etiketi (Faz 32) — proxy yalnız utm_* değerlerini taşır.
    const kampanya = h.get('x-nb-kampanya')
    const [utmKaynak, utmOrtam, utmKampanya] = (kampanya || '').split('|')
    const meta =
      utmKaynak || utmOrtam || utmKampanya
        ? {
            ...(utmKaynak ? { utm_source: utmKaynak } : {}),
            ...(utmOrtam ? { utm_medium: utmOrtam } : {}),
            ...(utmKampanya ? { utm_campaign: utmKampanya } : {}),
          }
        : null

    after(async () => {
      // Yanıt gönderildikten SONRA: oturum doğrulaması sayfayı geciktirmez.
      const userId = consentVar ? await uyeKimligi() : null
      await olayYaz({
        event,
        sessionId,
        visitorId,
        userId,
        path,
        referrer,
        userAgent: ua,
        device,
        productId: ek?.productId ?? null,
        collectionSlug: ek?.collectionSlug ?? null,
        meta,
      })
    })
  } catch (e: any) {
    // Ölçüm hiçbir koşulda sayfayı düşürmez.
    // Build sırasında statik prerender denemesi headers() yüzünden bu dalı
    // tetikler; sayfa sonra dinamiğe düşüp canlıda normal ölçülür — bu yüzden
    // o mesaj gürültü sayılır ve loglanmaz.
    if (!/Dynamic server usage|couldn't be rendered statically/i.test(String(e?.message))) {
      console.error('[analytics] sunucu olayı atlandı:', e?.message)
    }
  }
}
