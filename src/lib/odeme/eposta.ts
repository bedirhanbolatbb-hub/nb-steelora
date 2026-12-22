/**
 * E-posta biçimi (22 Ara 2026). Doğrulama kurallarından ayrı dosya: sepet özeti
 * kancası her sayfada yüklenir, ödeme formunun metinlerini taşımasın.
 *
 * Küçük harfe indirir; biçimi tutmuyorsa ya da Türkçe harf içeriyorsa null.
 */
export function epostaAdresi(ham: unknown): string | null {
  const e = String(ham ?? '').trim().toLowerCase()
  if (e.length > 200) return null
  return /^[!-?A-~]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(e) ? e : null
}
