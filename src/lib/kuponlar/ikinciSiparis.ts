import { randomInt } from 'crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { formatPrice } from '@/lib/utils'
import { sendMail } from '@/lib/emails/send'
import { secondOrderCouponEmail } from '@/lib/emails/templates'
import { musteriMailiEngeli } from '@/lib/emails/musteriMaili'
import { bildirimAdresi } from '@/lib/emails/bildirim'
import { siparisEkiGetir } from '@/lib/emails/siparisEki'
import { gunAnahtari, tarihYaz } from '@/lib/orders/havaleTakibi'
import type { SiparisSatiri } from '@/lib/orders/siparisTipi'

/**
 * İkinci sipariş kuponu (Faz 17).
 *
 * Sipariş teslim edildiğinde müşteriye kişiye özel, TEK KULLANIMLIK bir kod
 * üretilir.
 *
 * NEREDE GÖRÜNÜR (22 Ara 2026): kod, müşterinin kendi baktığı iki yerde durur:
 * Hesabım → Siparişlerim ve kargo takip sonucu (sipariş numarası + e-posta
 * doğrulanınca). E-POSTAYLA yalnız ticari ileti onayı süren adrese gider: indirim
 * kodu taşıyan ileti ticari elektronik iletidir (6563 sayılı Kanun), onay ister.
 * Eskiden onaya bakılmadan her teslimde herkese gidiyordu. Teslimat postasına da
 * bu yüzden konmaz: işlem bildirimi, içine kod girince ticari ileti olur.
 *
 * Oran, süre ve açık/kapalı durumu kampanya satırından okunur (panel →
 * Kampanyalar → İkinci Sipariş Kuponu). Kampanya kapalıysa, süresi dışındaysa ya
 * da silinmişse kupon üretilmez; dağıtılmış kodlar geçerli kalır.
 *
 * HOSGELDIN10 ile çakışma: kupon birleşmeye kapalıdır. Sepette daha yüksek bir
 * kampanya varsa o uygulanır ve kupon HARCANMAZ — kullanım damgası yalnız
 * kupon gerçekten uygulandığında atılır.
 */

/** Karışabilecek harfler (I, O, L, U) dışarıda; müşteri elle yazacak. */
const ALFABE = 'ABCDEFGHJKMNPQRSTVWXYZ23456789'
/**
 * Kısa ön ek: eski "NBS-TEKRAR-…" 17 karakterdi, telefonda ikiye bölünüyor ve
 * sipariş numarasıyla (NBS-…) karışıyordu.
 */
const ONEK = 'NB'

export function kuponKoduUret(uzunluk = 5): string {
  let govde = ''
  for (let i = 0; i < uzunluk; i++) govde += ALFABE[randomInt(ALFABE.length)]
  return ONEK + govde
}

type KuponKurali = {
  discount_type: string | null
  discount_value: number | string | null
  min_cart_amount: number | string | null
}

/** Kuponun kuralını taşıyan kampanya; kapalıysa ya da tarihi dışındaysa null. */
async function acikSablon(
  supabase: SupabaseClient,
  simdi: Date
): Promise<(KuponKurali & { id: string; coupon_valid_days: number | null }) | null> {
  const { data } = await supabase
    .from('campaigns')
    .select('id, is_active, starts_at, ends_at, discount_type, discount_value, min_cart_amount, coupon_valid_days')
    .eq('issues_personal_coupons', true)
    .order('created_at', { ascending: true })
    .limit(1)
    .maybeSingle()
  if (!data?.is_active || !(Number(data.discount_value) > 0)) return null
  if (data.starts_at && new Date(data.starts_at) > simdi) return null
  if (data.ends_at && new Date(data.ends_at) < simdi) return null
  return data
}

/** Adresin sürmekte olan ticari ileti onayı var mı? Okunamazsa "yok" sayılır. */
async function bultenOnayiVar(supabase: SupabaseClient, eposta: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('newsletter_subscribers')
    .select('is_active, consented_at')
    .eq('email', eposta)
    .maybeSingle()
  return !error && Boolean(data?.is_active && data.consented_at)
}

export type KuponSonucu =
  | { uretildi: true; kod: string; postaGitti: boolean }
  | { uretildi: false; sebep: string }

export async function ikinciSiparisKuponuVer(supabase: SupabaseClient, siparis: SiparisSatiri): Promise<KuponSonucu> {
  const eposta = (siparis.guest_email ?? '').trim().toLowerCase()
  const engel = musteriMailiEngeli(eposta, siparis.order_number, await bildirimAdresi())
  if (engel) return { uretildi: false, sebep: engel.sebep }

  // Aynı siparişten ikinci kupon çıkmaz (UNIQUE(source_order_id) da korur;
  // burada erken dönerek gereksiz kod üretimini engelliyoruz).
  const { data: mevcutKupon, error: okumaHatasi } = await supabase
    .from('campaign_coupons')
    .select('id')
    .eq('source_order_id', siparis.id as string)
    .maybeSingle()
  if (okumaHatasi) return { uretildi: false, sebep: okumaHatasi.message }
  if (mevcutKupon) return { uretildi: false, sebep: 'zaten-uretildi' }

  const simdi = new Date()
  const sablon = await acikSablon(supabase, simdi)
  if (!sablon) return { uretildi: false, sebep: 'kampanya-kapali' }

  // Müşteriye GÜN söylenir ("20 Şubat 2027 tarihine kadar"); o günün sonuna kadar geçer.
  const gun = Number(sablon.coupon_valid_days) || 0
  const bitis = gun > 0 ? new Date(`${gunAnahtari(new Date(simdi.getTime() + gun * 86_400_000))}T23:59:59+03:00`) : null

  // Kod çakışması olasılığı düşük; yine de üç deneme yapılır.
  let kod = ''
  for (let deneme = 0; deneme < 3; deneme++) {
    kod = kuponKoduUret()
    const { error } = await supabase.from('campaign_coupons').insert({
      campaign_id: sablon.id,
      code: kod,
      user_id: siparis.user_id ?? null,
      email: eposta,
      max_uses: 1,
      expires_at: bitis?.toISOString() ?? null,
      source: 'second_order',
      source_order_id: siparis.id,
    })
    if (!error) break
    if (deneme === 2) {
      console.error('[ikinci-siparis-kuponu] kupon yazılamadı:', error.message)
      return { uretildi: false, sebep: error.message }
    }
  }

  if (!(await bultenOnayiVar(supabase, eposta))) return { uretildi: true, kod, postaGitti: false }

  const { satici } = await siparisEkiGetir({ items: [], applied_campaign_id: null })
  const gonderim = await sendMail({
    to: eposta,
    ...secondOrderCouponEmail({
      orderNumber: siparis.order_number,
      kod,
      oran: Number(sablon.discount_value),
      tip: sablon.discount_type === 'fixed' ? 'fixed' : 'percent',
      minSepet: Number(sablon.min_cart_amount) || 0,
      sonKullanim: bitis,
      satici,
    }),
    label: 'Second order coupon',
  })
  return { uretildi: true, kod, postaGitti: !gonderim.error }
}

/** Müşterinin ekranında gösterilen kupon. */
export type SiparisKuponu = { kod: string; deger: string; minSepet: string | null; sonGun: string | null }

/**
 * Verilen siparişlerden doğan ve HÂLÂ KULLANILABİLİR kuponlar (sipariş id →
 * kupon). Çağıran, siparişin sahibini doğrulamış olmalıdır: kod başkasına
 * gösterilmez.
 */
export async function siparisKuponlari(
  supabase: SupabaseClient,
  siparisKimlikleri: string[]
): Promise<Record<string, SiparisKuponu>> {
  if (!siparisKimlikleri.length) return {}
  const { data } = await supabase
    .from('campaign_coupons')
    .select('code, used_count, max_uses, expires_at, source_order_id, campaigns(discount_type, discount_value, min_cart_amount)')
    .in('source_order_id', siparisKimlikleri)
    .eq('is_active', true)

  const sonuc: Record<string, SiparisKuponu> = {}
  for (const k of data ?? []) {
    const kural = k.campaigns as unknown as KuponKurali | null
    const deger = Number(kural?.discount_value) || 0
    if (!deger || (k.used_count ?? 0) >= (k.max_uses ?? 1)) continue
    if (k.expires_at && new Date(k.expires_at) < new Date()) continue
    const minSepet = Number(kural?.min_cart_amount) || 0
    sonuc[String(k.source_order_id)] = {
      kod: k.code,
      deger: kural?.discount_type === 'fixed' ? formatPrice(deger) : `%${deger}`,
      minSepet: minSepet > 0 ? formatPrice(minSepet) : null,
      sonGun: k.expires_at ? tarihYaz(k.expires_at) : null,
    }
  }
  return sonuc
}
