import type { SupabaseClient } from '@supabase/supabase-js'
import type { SiparisSatiri } from './siparisTipi'

/**
 * Müşterinin yazdığı bilgiyle siparişi bulma (22 Ara 2026).
 *
 * KUSUR: numara, e-posta ve takip kodu birebir eşitlikle aranıyordu. Yalnız
 * rakamı yazan, "nbs-…" ya da "NBS …" yazan, adresini büyük harfle giren
 * müşteriye "Kayıt bulunamadı" deniyordu; siparişinin kaybolduğunu sanıyordu.
 */

/** "1797…", "#NBS-1797…", "nbs 1797…" → "NBS-1797…"; tanınmayan biçim olduğu gibi. */
export function siparisNoDuzelt(ham: unknown): string {
  const metin = String(ham ?? '').trim()
  const rakam = metin.replace(/\D/g, '')
  return rakam.length >= 10 ? `NBS-${rakam}` : metin.toUpperCase()
}

/**
 * Karşılaştırma için e-posta. Türkçe klavyede baş harf "İ" olabiliyor; düz
 * küçültme onu "i" + birleşik nokta yapar, nokta atılır. (tr-TR küçültme
 * KULLANILMAZ: "I"yı "ı" yapıp adresi değiştirir.)
 */
export function epostaDuzelt(ham: unknown): string {
  return String(ham ?? '').trim().toLowerCase().replace(/\u0307/g, '')
}

/**
 * E-postayı harf büyüklüğüne bakmadan arayan ilike deseni; joker karakterler
 * kaçırılır. PostgREST `*`ı joker saydığı ve kaçırılamadığı için onu taşıyan
 * adres aranmaz (null).
 */
export function epostaDeseni(eposta: string): string | null {
  return eposta && !eposta.includes('*') ? eposta.replace(/[\\%_]/g, '\\$&') : null
}

/**
 * Aranacak takip kodları: boşluksuz büyük harfli hâli, sonra yazıldığı gibi.
 * Kargo kodunda harf, rakam ve tire olur; tırnak ya da virgül taşıyan metin
 * aranmaz (tek istekte birden çok kod denenmesin).
 */
export function takipKoduAdaylari(ham: unknown): string[] {
  const metin = String(ham ?? '').trim()
  const duz = metin.replace(/\s+/g, '').toUpperCase()
  return /^[\p{L}\p{N}._/-]{8,64}$/u.test(duz) ? [...new Set([duz, metin])] : []
}

type BulunanSiparis = SiparisSatiri & { id: string; status: string; updated_at: string | null }

/** Sipariş numarası + e-posta İKİSİ BİRDEN eşleşirse sipariş, yoksa null. */
export async function numaraylaBul(
  supabase: SupabaseClient,
  siparisNo: unknown,
  eposta: unknown
): Promise<BulunanSiparis | null> {
  const adres = epostaDuzelt(eposta)
  if (!adres) return null
  const { data } = await supabase
    .from('orders')
    .select('*')
    .eq('order_number', siparisNoDuzelt(siparisNo))
    .maybeSingle()
  return data && epostaDuzelt(data.guest_email) === adres ? (data as BulunanSiparis) : null
}

/**
 * Takip koduyla sipariş. Kargo kaydında yoksa siparişin kendisinde aranır:
 * takip numarası panelden elle girilen siparişin gönderi kaydı olmuyor,
 * postadaki "takip et" bağlantısı "bulunamadı" diyordu.
 */
export async function takipKoduylaBul(supabase: SupabaseClient, kodlar: string[]): Promise<BulunanSiparis | null> {
  const { data: gonderi } = await supabase
    .from('shipments')
    .select('order_id')
    .in('tracking_code', kodlar)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  const sorgu = supabase.from('orders').select('*')
  const { data } = await (gonderi ? sorgu.eq('id', gonderi.order_id) : sorgu.in('tracking_number', kodlar))
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  return (data as BulunanSiparis | null) ?? null
}
