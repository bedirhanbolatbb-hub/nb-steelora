import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/service'
import { redirect } from 'next/navigation'
import HesabimClient from '@/components/store/HesabimClient'
import { kalemKimligi, siparisKalemleri } from '@/lib/orders/siparisTipi'

/** Teslim edilmiş siparişlerdeki ürünlerin sayfası ("Değerlendirin" bağlantısı): ürün kimliği → adres. */
async function urunSayfalari(siparisler: { status: string; items: unknown }[]): Promise<Record<string, string>> {
  const kimlikler = siparisler
    .filter((o) => o.status === 'delivered')
    .flatMap((o) => siparisKalemleri(o.items).map(kalemKimligi))
    .filter((k) => k !== null)
  if (kimlikler.length === 0) return {}
  // Satıştan kalkan ürünün sayfası da açılır; bu yüzden vitrin görünümünden okunmaz.
  const { data } = await createServiceClient().from('products').select('id, slug').in('id', [...new Set(kimlikler)])
  return Object.fromEntries((data ?? []).filter((u) => u.slug).map((u) => [u.id, u.slug]))
}

export default async function HesabimPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/giris')

  const [{ data: profile }, { data: orders }] = await Promise.all([
    supabase.from('user_profiles').select('full_name, phone').eq('id', user.id).single(),
    // Yalnız ekranda basılan alanlar: `metadata` mağazanın iç notlarını da
    // taşıyor, sayfayla birlikte müşterinin tarayıcısına gitmemeli (22 Ara 2026).
    supabase
      .from('orders')
      .select('id, order_number, status, total, created_at, items, shipping_address, tracking_number')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
  ])

  return (
    <HesabimClient
      user={{ id: user.id, email: user.email, user_metadata: user.user_metadata }}
      profile={profile}
      orders={orders || []}
      sayfalar={await urunSayfalari(orders ?? [])}
    />
  )
}
