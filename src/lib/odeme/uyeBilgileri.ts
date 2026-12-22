/**
 * Ödeme formunu üyenin kayıtlı bilgileriyle doldurmak (22 Ara 2026).
 *
 * Yalnız ad ve telefon okunuyordu; Hesabım'da adresi kayıtlı olan ya da daha
 * önce sipariş vermiş üye bütün adresi yeniden yazıyordu. Okuma tarayıcıdan
 * yapılır (tablolar üyeye yalnız kendi satırını verir), sunucu süresi harcamaz.
 * Supabase istemcisi yalnız üyede indirilir: misafirin sayfasına ~60 KB
 * gereksiz kod giriyordu.
 */
import type { OdemeFormu } from './dogrulama'

export type UyeBilgisi = {
  id: string
  email: string
  form: Partial<OdemeFormu>
  /** Hesabım → Fatura bilgileri "kurumsal" ise dolu. */
  fatura: { firma: string; vergiDairesi: string; vergiNo: string } | null
}

const ilkDolu = (...adaylar: unknown[]) =>
  adaylar.map((a) => (typeof a === 'string' ? a.trim() : '')).find(Boolean) ?? ''

export async function uyeBilgileri(): Promise<UyeBilgisi | null> {
  try {
    const { createClient } = await import('@/lib/supabase/client')
    const supabase = createClient()
    const { data } = await supabase.auth.getUser()
    const uye = data.user
    if (!uye?.email) return null

    const [profil, adres, fatura, siparis] = await Promise.all([
      supabase.from('user_profiles').select('full_name, phone').eq('id', uye.id).maybeSingle(),
      supabase
        .from('user_addresses')
        .select('full_name, phone, city, district, address')
        .eq('user_id', uye.id)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('user_billing')
        .select('billing_type, company_name, tax_office, tax_no')
        .eq('user_id', uye.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
      supabase
        .from('orders')
        .select('shipping_address')
        .eq('user_id', uye.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ])

    const p = profil.data
    const son = (siparis.data?.shipping_address ?? {}) as Record<string, unknown>
    // İl, ilçe ve adres AYNI kayıttan alınır; iki kaynağın karışımı yanlış adres üretir.
    const yer: Record<string, unknown> = adres.data ?? son
    const f = fatura.data
    return {
      id: uye.id,
      email: uye.email,
      form: {
        adSoyad: ilkDolu(adres.data?.full_name, p?.full_name, uye.user_metadata?.full_name, son.full_name),
        phone: ilkDolu(adres.data?.phone, p?.phone, son.phone),
        city: ilkDolu(yer.city),
        district: ilkDolu(yer.district),
        address: ilkDolu(yer.address),
      },
      fatura:
        f?.billing_type === 'corporate' && f.company_name
          ? {
              firma: ilkDolu(f.company_name),
              vergiDairesi: ilkDolu(f.tax_office),
              vergiNo: ilkDolu(f.tax_no).replace(/\D/g, ''),
            }
          : null,
    }
  } catch {
    // Okunamazsa form boş kalır; müşteri elle doldurur.
    return null
  }
}
