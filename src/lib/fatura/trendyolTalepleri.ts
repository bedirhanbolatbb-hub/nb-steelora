/**
 * Trendyol'un "Trendyol'a Kesmem Gereken Faturalar" listesinin kaydı (7 Ara 2026).
 *
 * Bu liste yalnız satıcı panelinde (partner.trendyol.com → Finans → Fatura
 * Listeleme) görünüyor; sunucunun okuyabileceği bir Trendyol ucu yok. Liste
 * oradan OKUNUP buraya yazılır (günlük işte Claude, ya da BB panelden) —
 * Fatura Kodu, talep sebebi, KDV oranı (ve %0'da istisna kodu), KDV hariç ve
 * KDV dahil tutar, talep tarihi. Hiçbir değer tahmin edilmez; KDV hariç tutar
 * dahil tutarla kuruşu kuruşuna tutmazsa kayıt reddedilir (yanlış okuma
 * koruması). Kayıt site_content'te tek bir JSON satırı: tablo eklemeden.
 */
import { createServiceClient } from '@/lib/supabase/service'
import { FATURA_KODU, ISTISNA_KODLARI, KDV_ORANLARI, koddakiTarih, tutarBol } from './trendyolaFatura'

export const TALEP_ANAHTARI = 'trendyol_fatura_talepleri'

export interface TrendyolTalebi {
  kod: string
  sebep: string
  oran: number
  istisna?: string
  /** KDV hariç (Trendyol ekranındaki). */
  haric: number
  /** KDV dahil (Trendyol ekranındaki). */
  toplam: number
  /** Talep tarihi, gg/aa/yyyy. */
  talepTarihi: string
  /** Trendyol ekranındaki durum (ör. "Fatura Kesmeniz Bekleniyor"). */
  durum: string
  /** Kaydın okunduğu an (ISO). */
  okundu: string
}

export function talepDenetimi(t: Partial<TrendyolTalebi>): { tamam: true; talep: TrendyolTalebi } | { tamam: false; neden: string } {
  const kod = String(t.kod ?? '').trim().toUpperCase()
  if (!FATURA_KODU.test(kod) || !koddakiTarih(kod)) return { tamam: false, neden: 'Fatura Kodu Trendyol biçiminde değil' }
  const oran = Number(t.oran)
  if (!(KDV_ORANLARI as readonly number[]).includes(oran)) return { tamam: false, neden: 'KDV oranı tanınmadı' }
  const istisna = String(t.istisna ?? '').trim() || undefined
  if (oran === 0 && !(istisna && ISTISNA_KODLARI[istisna])) return { tamam: false, neden: '%0 KDV için istisna kodu gerekli' }
  const toplam = Number(t.toplam)
  const haric = Number(t.haric)
  const bolum = tutarBol(toplam, oran)
  if (!bolum || Math.abs(bolum.matrah - haric) > 1e-9) return { tamam: false, neden: 'KDV hariç ve dahil tutarlar birbirini tutmuyor; ekrandan yeniden okuyun' }
  const sebep = String(t.sebep ?? '').replace(/\s+/g, ' ').trim()
  if (sebep.length < 3 || sebep.length > 200) return { tamam: false, neden: 'talep sebebi boş ya da çok uzun' }
  const talepTarihi = String(t.talepTarihi ?? '').trim()
  if (!/^\d{2}\/\d{2}\/\d{4}$/.test(talepTarihi)) return { tamam: false, neden: 'talep tarihi gg/aa/yyyy olmalı' }
  return {
    tamam: true,
    talep: {
      kod,
      sebep,
      oran,
      ...(oran === 0 ? { istisna } : {}),
      haric,
      toplam,
      talepTarihi,
      durum: String(t.durum ?? '').trim().slice(0, 80),
      okundu: new Date().toISOString(),
    },
  }
}

export async function talepleriOku(): Promise<TrendyolTalebi[]> {
  const { data, error } = await createServiceClient().from('alert_state').select('fingerprint').eq('key', TALEP_ANAHTARI).maybeSingle()
  if (error) throw new Error(`talep listesi okunamadı: ${error.message}`)
  try {
    const liste = JSON.parse(String(data?.fingerprint ?? '[]'))
    return Array.isArray(liste) ? (liste as TrendyolTalebi[]) : []
  } catch {
    return []
  }
}

async function yaz(liste: TrendyolTalebi[]): Promise<void> {
  const simdi = new Date().toISOString()
  const { error } = await createServiceClient()
    .from('alert_state')
    .upsert(
      { key: TALEP_ANAHTARI, fingerprint: JSON.stringify(liste), last_sent_at: simdi, count: liste.length, first_seen_at: simdi, updated_at: simdi },
      { onConflict: 'key' }
    )
  if (error) throw new Error(`talep listesi yazılamadı: ${error.message}`)
}

/** Aynı kodlu kayıt varsa günceller (durum değişmiş olabilir), yoksa ekler. */
export async function talepKaydet(t: TrendyolTalebi): Promise<TrendyolTalebi[]> {
  const liste = await talepleriOku()
  const i = liste.findIndex((x) => x.kod === t.kod)
  if (i >= 0) liste[i] = t
  else liste.push(t)
  await yaz(liste)
  return liste
}

export async function talepSil(kod: string): Promise<TrendyolTalebi[]> {
  const liste = (await talepleriOku()).filter((x) => x.kod !== kod)
  await yaz(liste)
  return liste
}

/** Talepten fatura kalemi adı: Trendyol'un yazdığı sebep + kod. */
export const talepKalemi = (t: TrendyolTalebi) => `${t.sebep} (${t.kod})`.slice(0, 200)
