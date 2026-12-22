/**
 * Herkese açık görünümden kitaplıksız okuma (22 Ara 2026).
 *
 * Tarayıcıda tek bir okuma için Supabase istemcisi (54 KB sıkıştırılmış, 220 KB
 * açık betik) iniyordu. PostgREST düz bir HTTP ucu: anon anahtarla fetch yeter.
 * Okuma düşerse null döner; çağıran "boş liste" ile "okunamadı"yı ayırabilsin.
 *
 * Sunucuda `etiketler` verilirse sayfanın önbellek kaydına yazılır: o etiketi
 * tazeleyen çağrı bu veriyi basan bütün sayfaları tazeler (lib/cache/vitrin).
 */
export async function vitrinOku<T>(tablo: string, sorgu: string, etiketler?: string[]): Promise<T[] | null> {
  const anahtar = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  try {
    const yanit = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/${tablo}?${sorgu}`, {
      headers: { apikey: anahtar, Authorization: `Bearer ${anahtar}` },
      ...(etiketler?.length ? { next: { tags: etiketler } } : {}),
    })
    return yanit.ok ? await yanit.json() : null
  } catch {
    return null
  }
}
