import { createServiceClient } from '@/lib/supabase/service'
import { tarihAraligi } from '@/lib/campaigns/kampanyaVitrini'

/**
 * "Üye olursanız %X indirim" satırının TEK KAYNAĞI (Faz 11E).
 *
 * BB üyelere özel kampanya kurduğunda site bunu görünür kılmalı — ama YALNIZ
 * böyle aktif bir kampanya varsa. Kampanya yoksa hiçbir yerde hiçbir şey
 * basılmaz: olmayan bir indirimi vaat etmek marka sesi belgesinin de
 * (docs/marka-sesi.md) ilk kuralına aykırı.
 *
 * GİZLİ KAMPANYA SIZDIRILMAZ: kod gerektiren kampanyalar bu duyuruya HİÇ
 * girmez — onların varlığı yalnız kodu verdiğimiz kişilerce bilinir.
 */
export type UyelikTesviki = {
  oran: number
  tip: 'percent' | 'fixed'
  ad: string
  /** Yalnız ilk siparişte mi (18 Ara 2026: cümle buna göre kurulur). */
  ilkSiparis: boolean
  /** "11 Aralık – 31 Ocak" — indirim duyurusunda tarih aralığı zorunlu. */
  tarih: string | null
}

export async function uyelikTesvikiGetir(): Promise<UyelikTesviki | null> {
  try {
    const supabase = createServiceClient()
    const simdi = new Date().toISOString()
    const { data } = await supabase
      .from('campaigns')
      .select('name, discount_type, discount_value, starts_at, ends_at, requires_code, members_only, is_active, first_order_only')
      .eq('is_active', true)
      .eq('members_only', true)
      .eq('requires_code', false) // gizli kampanya duyurulmaz
      .or(`starts_at.is.null,starts_at.lte.${simdi}`)
      .or(`ends_at.is.null,ends_at.gte.${simdi}`)
      .order('discount_value', { ascending: false })
      .limit(1)

    const k = data?.[0]
    if (!k || !k.discount_value) return null
    return {
      oran: Number(k.discount_value),
      tip: (k.discount_type ?? 'percent') === 'fixed' ? 'fixed' : 'percent',
      ad: String(k.name ?? ''),
      ilkSiparis: Boolean(k.first_order_only),
      tarih: tarihAraligi(k.starts_at, k.ends_at),
    }
  } catch {
    // Teşvik satırı süs değil ama akışın da önüne geçmez: okunamazsa basılmaz.
    return null
  }
}

/**
 * Ekranda basılacak kısa cümle — marka sesi: baskı yok, ünlem yok.
 *
 * 18 Ara 2026: "hoş geldiniz kuponu" diliyle. Kod girilmez, üye girişiyle
 * sepette kendiliğinden uygulanır — cümle bunu açıkça söyler (olmayan bir
 * kodu aratmaz). Tarih aralığı varsa sona eklenir (indirim duyurusu).
 */
export function uyelikTesvikCumlesi(t: UyelikTesviki, baglam: 'kayit' | 'sepet' | 'odeme' | 'kart'): string {
  const deger = t.tip === 'fixed' ? `${t.oran} ₺` : `%${t.oran}`
  const hangi = t.ilkSiparis ? 'ilk siparişinizde' : 'siparişlerinizde'
  const tarih = t.tarih ? ` (${t.tarih})` : ''
  if (baglam === 'kayit')
    return `Hoş geldiniz kuponu: hesabınız açılır açılmaz ${hangi} ${deger} indirim sepette kendiliğinden uygulanır${tarih}.`
  if (baglam === 'sepet')
    return `Üye olun, ${hangi} ${deger} hoş geldiniz indirimi sepette uygulansın${tarih}. Üyelik hemen açılır, e-posta onayı gerekmez.`
  if (baglam === 'kart')
    return `Üye olun, ${hangi} ${deger} indirim sepette kendiliğinden uygulansın${tarih}.`
  return `Üyelere ${hangi} ${deger} hoş geldiniz indirimi var${tarih}; üye olursanız ya da giriş yaparsanız sepetinize uygulanır.`
}
