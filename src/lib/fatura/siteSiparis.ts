/**
 * nbsteelora.com siparişleri → e-Arşiv taslağı (30 Kas 2026, BB: "nbsteelora.com
 * siparişlerine de otomatik kesip imza sonrası yüklesin").
 *
 * Site siparişi Trendyol paketinin biçimine çevrilir; taslak, eşleşme denetimi
 * ve PDF Trendyol yoluyla AYNI kodla yapılır (taslak.ts, eslesme.ts, pdf.ts).
 * Notta "SİPARİŞ NO:NBS-…" yazar; Trendyol numaralarıyla karışmaz.
 *
 * Kapsam:
 *  - Yalnız SITE_FATURA_BASLANGIC'tan (1 Ara 2026 00.00 TR) sonra verilen
 *    siparişler. Daha eskilerin faturası elle kesildi ya da eski şirketin
 *    hesabında; otomatik kesilmez.
 *  - Son SITE_GUNU gün (GİB'de 21 gün geriye bakılır; sipariş penceresi daha
 *    kısa olmalı ki faturası olan sipariş "faturasız" görünmesin).
 *  - Ödenmiş ve iptal/iade olmamış: paid, preparing, shipped, delivered.
 *    Test numaraları (NBS-TEST…) dışarıda.
 *
 * Tutar: siparişin `total`ı (müşterinin ödediği). İndirim kalemlere tutarları
 * oranında dağıtılır, kuruş farkı son kaleme; kargo ücreti varsa ayrı kalem.
 *
 * sitePaketi saftır (ağ ve veritabanı yok); siteSiparisleri yalnız okur.
 */
import { createServiceClient } from '@/lib/supabase/service'
import { testSiparisNumarasi } from '@/lib/emails/musteriMaili'
import { havaleMi, odemeZamani, type SiparisSatiri } from '@/lib/orders/siparisTipi'
import type { TrendyolPaket, TrendyolSatir } from './taslak'

export const SITE_FATURA_BASLANGIC = Date.parse('2026-12-01T00:00:00+03:00')
export const SITE_GUNU = 13
export const SITE_KESILECEK = new Set(['paid', 'preparing', 'shipped', 'delivered'])
const GUN_MS = 86_400_000

export interface SiteSiparisi {
  id: string
  order_number: string
  status: string
  created_at: string
  guest_email: string | null
  shipping_address: Record<string, unknown> | null
  items: Record<string, unknown>[] | null
  subtotal: number | null
  shipping_cost: number | null
  discount_amount: number | null
  total: number | null
  metadata: Record<string, unknown> | null
  payment_refunded_at: string | null
}

export const SITE_ALANLARI =
  'id, order_number, status, created_at, guest_email, shipping_address, items, subtotal, shipping_cost, discount_amount, total, metadata, payment_refunded_at'

const r2 = (x: number) => Math.round(Math.round(x * 1e6) / 1e4) / 100
const metin = (x: unknown) => String(x ?? '').replace(/\s+/g, ' ').trim()

/** Fatura kesilecek durumda mı (iptal/iade/ödenmemiş değil). */
export function siteKesilebilir(o: Pick<SiteSiparisi, 'status' | 'payment_refunded_at' | 'order_number'>): boolean {
  return SITE_KESILECEK.has(o.status) && !o.payment_refunded_at && !testSiparisNumarasi(o.order_number)
}

/** Siparişin e-Arşiv gönderim kaydı (metadata.e_arsiv). */
export function eArsivKaydi(o: Pick<SiteSiparisi, 'metadata'>): { durum?: string; belge?: string } | null {
  const k = (o.metadata as Record<string, unknown> | null)?.e_arsiv
  return k && typeof k === 'object' ? (k as { durum?: string; belge?: string }) : null
}

const GUN = new Intl.DateTimeFormat('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Istanbul' })

/**
 * İnternetten yapılan satışın faturasında istenen bilgiler (22 Ara 2026): satışın
 * internetten yapıldığı, web adresi, ödemenin şekli ve tarihi. Ödeme tarihi
 * kayıtta yoksa yazılmaz.
 */
export function satisNotu(o: Pick<SiteSiparisi, 'status' | 'created_at' | 'metadata'>): string {
  const siparis = o as Pick<SiparisSatiri, 'status' | 'created_at' | 'metadata'>
  const odeme = odemeZamani(siparis)
  return [
    'Bu satış internet üzerinden yapılmıştır.',
    'Web adresi: www.nbsteelora.com.',
    `Ödeme şekli: ${havaleMi(siparis) ? 'havale/EFT' : 'kredi/banka kartı (Tosla)'}.`,
    odeme && `Ödeme tarihi: ${GUN.format(odeme)}.`,
  ]
    .filter(Boolean)
    .join(' ')
}

export function sitePaketi(o: SiteSiparisi): { tamam: true; paket: TrendyolPaket } | { tamam: false; neden: string } {
  const no = metin(o.order_number)
  if (!/^NBS-\d{10,15}$/.test(no)) return { tamam: false, neden: 'sipariş numarası beklenen biçimde değil' }
  const id = Number(no.slice(4))
  const orderDate = Date.parse(o.created_at)
  if (!Number.isSafeInteger(id) || !Number.isFinite(orderDate)) return { tamam: false, neden: 'sipariş kaydı okunamadı' }

  const kalemler = Array.isArray(o.items) ? o.items : []
  if (!kalemler.length) return { tamam: false, neden: 'siparişte ürün yok' }
  const satirlar = kalemler.map((k) => {
    const adet = Number(k.quantity)
    const fiyat = Number(k.price)
    return { ad: metin(k.name), adet, tutar: r2(fiyat * adet) }
  })
  if (satirlar.some((s) => !s.ad || !Number.isInteger(s.adet) || s.adet < 1 || !(s.tutar > 0))) {
    return { tamam: false, neden: 'ürün satırı eksik ya da hatalı' }
  }

  const toplam = r2(Number(o.total))
  const kargo = r2(Number(o.shipping_cost ?? 0))
  if (!(toplam > 0) || !(kargo >= 0)) return { tamam: false, neden: 'sipariş tutarı okunamadı' }
  const urunToplami = r2(satirlar.reduce((a, s) => a + s.tutar, 0))
  const indirim = r2(urunToplami + kargo - toplam)
  if (indirim < -0.005) return { tamam: false, neden: 'ürün tutarları sipariş toplamından düşük' }
  if (indirim >= urunToplami) return { tamam: false, neden: 'indirim ürün tutarını aşıyor' }

  // İndirim kalemlere tutarları oranında; kuruş farkı son kaleme.
  let kalan = indirim
  const lines: TrendyolSatir[] = satirlar.map((s, i) => {
    const pay = i === satirlar.length - 1 ? r2(kalan) : r2((indirim * s.tutar) / urunToplami)
    kalan = r2(kalan - pay)
    return { productName: s.ad, quantity: s.adet, amount: s.tutar, discount: pay, currencyCode: 'TRY' }
  })
  if (lines.some((l) => !((l.amount ?? 0) - (l.discount ?? 0) > 0))) return { tamam: false, neden: 'indirim dağıtılamadı' }
  if (kargo > 0) lines.push({ productName: 'Kargo Bedeli', quantity: 1, amount: kargo, discount: 0, currencyCode: 'TRY' })

  const a = (o.shipping_address ?? {}) as Record<string, unknown>
  const adres = metin([a.neighborhood, a.address].filter(Boolean).join(' '))
  const f = ((o.metadata ?? {}) as Record<string, unknown>).fatura as Record<string, unknown> | undefined
  const kurumsal = !!(f && metin(f.firma) && metin(f.vergiDairesi) && metin(f.vergiNo))

  return {
    tamam: true,
    paket: {
      id,
      orderNumber: no,
      orderDate,
      status: o.status,
      totalPrice: toplam,
      currencyCode: 'TRY',
      commercial: kurumsal,
      micro: false,
      invoiceLink: null,
      invoiceAddress: {
        fullName: metin(a.full_name),
        company: kurumsal ? metin(f!.firma) : undefined,
        address1: adres,
        district: metin(a.district),
        city: metin(a.city),
        countryCode: 'TR',
        taxNumber: kurumsal ? metin(f!.vergiNo) : undefined,
        taxOffice: kurumsal ? metin(f!.vergiDairesi) : undefined,
      },
      lines,
      satisNotu: satisNotu(o),
    },
  }
}

/** Son SITE_GUNU günün (ve başlangıçtan sonraki) site siparişleri; salt okuma. */
export async function siteSiparisleri(simdi = Date.now()): Promise<SiteSiparisi[]> {
  const bas = new Date(Math.max(SITE_FATURA_BASLANGIC, simdi - SITE_GUNU * GUN_MS)).toISOString()
  const { data, error } = await createServiceClient()
    .from('orders')
    .select(SITE_ALANLARI)
    .gte('created_at', bas)
    .order('created_at', { ascending: true })
    .limit(200)
  if (error) throw new Error(`site siparişleri okunamadı: ${error.message}`)
  return (data ?? []) as SiteSiparisi[]
}

export async function siteSiparisiGetir(id: string): Promise<SiteSiparisi | null> {
  const { data, error } = await createServiceClient().from('orders').select(SITE_ALANLARI).eq('id', id).maybeSingle()
  if (error) throw new Error(`site siparişi okunamadı: ${error.message}`)
  return (data as SiteSiparisi | null) ?? null
}
