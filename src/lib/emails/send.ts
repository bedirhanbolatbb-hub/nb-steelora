import { MAIL_FROM } from './templates'

/**
 * HTML gövdeden düz metin alternatifi üretir (Faz 11C — teslim edilebilirlik).
 *
 * GERÇEK OLAY: ilk müşteri "kargo maili ulaşmadı" diye yazdı. Damgalar
 * gönderimi kanıtlıyor; ulaşmama tarafındaki düzeltilebilir etkenlerden biri
 * her mailin SALT HTML gitmesiydi — text/plain alternatifi olmayan HTML,
 * spam filtrelerinin bilinen tetikleyicilerindendir. Artık her gönderime
 * otomatik düz metin ekleniyor; şablonlar değişmeden.
 */
export function duzMetin(html: string): string {
  return html
    // Başlık bölümü ve gizli gelen kutusu önizlemesi gövde metni değildir.
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<div data-onizleme[\s\S]*?<\/div>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|tr|h[1-6]|li|table)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_e, u, m) => {
      const metin = String(m).replace(/<[^>]+>/g, '').trim()
      return metin && !u.startsWith('mailto:') ? `${metin}: ${u}` : metin
    })
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * Tek gönderim noktası. Resend hatayı fırlatmaz, yanıtta döndürür; burada
 * loglanır ve çağırana { id, error } olarak verilir.
 */
export async function sendMail(params: {
  to: string
  subject: string
  html: string
  label: string
  /** Ek dosya: fatura PDF'i (30 Kas 2026) ve onaylanan sözleşmenin PDF'i (22 Ara 2026). */
  attachments?: { filename: string; content: Buffer }[]
  /**
   * "Yanıtla"ya basınca açılacak adres (22 Ara 2026). Mağazaya düşen
   * bildirimlerde (iletişim formu, yeni sipariş, iade talebi) müşterinin
   * adresi verilir: yanıt yine mağazanın kendisine düşüyor, müşteri hiç cevap
   * almıyordu. Verilmezse sitede yayınlanan iletişim adresi.
   */
  yanitAdresi?: string | null
}): Promise<{ id: string | null; error: string | null }> {
  try {
    const { Resend } = await import('resend')
    const resend = new Resend(process.env.RESEND_API_KEY)

    const result = await resend.emails.send({
      from: MAIL_FROM,
      to: params.to,
      subject: params.subject,
      html: params.html,
      // Düz metin alternatifi: salt-HTML mail spam sinyalidir (Faz 11C).
      text: duzMetin(params.html),
      // Buffer doğrudan verilirse istek gövdesine sayı dizisi olarak yazılır (dört
      // kat büyük); base64 metin aynı dosyadır.
      ...(params.attachments?.length
        ? { attachments: params.attachments.map((e) => ({ filename: e.filename, content: e.content.toString('base64') })) }
        : {}),
      // Yanıtlar sitede yayınlanan iletişim adresine düşsün; siparis@ yalnız
      // gönderim kimliği. (BB: Cloudflare Email Routing'de info@ kuralının
      // açık olduğunu doğrula.)
      replyTo: params.yanitAdresi?.trim() || 'info@nbsteelora.com',
    })

    if (result.error) {
      console.error(`${params.label} email rejected:`, result.error)
      return { id: null, error: result.error.message ?? 'unknown' }
    }

    console.log(`${params.label} email sent:`, result.data?.id)
    return { id: result.data?.id ?? null, error: null }
  } catch (error: any) {
    console.error(`${params.label} email error:`, error?.message)
    return { id: null, error: error?.message ?? 'unknown' }
  }
}
