/**
 * Kargonomi ve Resend canlılık denetimi — sağlık ucu ile sabah raporu aynı
 * denetimi kullanır (22 Ara 2026: sağlık ucu "raporda bildirilir" diyordu,
 * raporda bu satır yoktu).
 */
export type Kontrol = { ad: string; ok: boolean; not?: string }

const hataMetni = (e: unknown): string =>
  !(e instanceof Error) ? String(e) : e.name === 'TimeoutError' ? 'zaman aşımı' : e.message

export async function kargonomiKontrol(): Promise<Kontrol> {
  const token = process.env.KARGONOMI_TOKEN || ''
  if (!token) return { ad: 'kargonomi', ok: false, not: 'token tanımsız' }
  try {
    // Yan etkisiz GET; yetkiyi de doğrular. Gönderi uçlarına DOKUNULMAZ
    // (/shipments POST kredi harcar).
    const res = await fetch('https://app.kargonomi.com.tr/api/v1/user/credit', {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    return { ad: 'kargonomi', ok: res.ok, not: res.ok ? undefined : `HTTP ${res.status}` }
  } catch (e) {
    return { ad: 'kargonomi', ok: false, not: hataMetni(e) }
  }
}

export async function resendKontrol(): Promise<Kontrol> {
  const key = process.env.RESEND_API_KEY || ''
  if (!key) return { ad: 'resend', ok: false, not: 'anahtar tanımsız' }
  try {
    const res = await fetch('https://api.resend.com/domains', {
      headers: { Authorization: `Bearer ${key}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
    // 401/403: anahtar "yalnız gönderim" kapsamlı olabilir — bu bir arıza
    // DEĞİLDİR, mail gönderimi çalışmaya devam eder. Ayrı işaretlenir.
    if (res.status === 401 || res.status === 403) {
      return { ad: 'resend', ok: true, not: 'anahtar yalnız gönderim kapsamlı (arıza değil)' }
    }
    return { ad: 'resend', ok: res.ok, not: res.ok ? undefined : `HTTP ${res.status}` }
  } catch (e) {
    return { ad: 'resend', ok: false, not: hataMetni(e) }
  }
}
