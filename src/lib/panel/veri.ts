/**
 * Sorgu düştüyse panel "0" göstermesin (22 Ara 2026).
 *
 * Supabase istemcisi hata fırlatmaz; `data: null, error` döner. Panel sayfaları
 * `data || []` ve `count ?? 0` ile devam ettiği için veritabanı yanıt vermezken
 * Genel Bakış "0 sipariş, 0 iş" diye yeşil görünüyordu. Bu çağrı hatayı
 * fırlatır; mağaza sahibi app/panel/(app)/error.tsx'teki açıklamayı görür.
 */
export function okunmusOlmali(...sonuclar: { error: { message: string } | null }[]): void {
  const hata = sonuclar.find((s) => s.error)?.error
  if (hata) throw new Error(`Panel verisi okunamadı: ${hata.message}`)
}
