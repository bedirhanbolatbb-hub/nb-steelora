import { NextResponse } from 'next/server'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { createServiceClient } from '@/lib/supabase/service'
import { sepetHesabi, type HesapKampanyasi } from '@/lib/campaigns/hesap'
import { sepetiDogrula } from '@/lib/campaigns/sepetDogrula'
import { getCategory, kategoriyeUyuyor } from '@/lib/catalog/categories'

export const dynamic = 'force-dynamic'

/**
 * Panel canlı önizlemesi (Faz 17): kampanya KAYDEDİLMEDEN etkisi görülür.
 * Formdaki taslak kampanya, gerçek ürünlerden kurulan örnek sepete vitrindeki
 * motorla uygulanır — panelde görünen sayı ile müşterinin göreceği sayı aynı
 * fonksiyondan gelir.
 */
export async function POST(request: Request) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  const taslak = body?.kampanya as HesapKampanyasi | undefined
  if (!taslak?.tip) return NextResponse.json({ error: 'Kampanya taslağı gerekli' }, { status: 400 })

  const supabase = createServiceClient()

  // Panel koleksiyonu kimliğiyle yollar, hesap adresiyle (slug) arar; kayıtlı
  // kampanyada bu çeviriyi lib/campaigns/yukle yapar. Çevrilmeyince geçerli
  // kampanyaya "indirim üretmiyor" deniyordu (22 Ara 2026).
  let koleksiyonUrunleri: Set<string> | null = null
  if (taslak.kapsam === 'koleksiyon') {
    const { data: secili } = await supabase.from('collections').select('slug, product_ids').in('id', taslak.hedefler ?? [])
    taslak.hedefler = (secili ?? []).map((k) => k.slug)
    koleksiyonUrunleri = new Set((secili ?? []).flatMap((k) => (k.product_ids as string[] | null) ?? []))
  }

  // Örnek sepet: panel isterse kendi ürünlerini verir, vermezse kapsama uyan
  // gerçek ürünlerden iki kalem seçilir.
  let items = Array.isArray(body?.items) ? body.items : []
  if (items.length === 0) {
    let sorgu = supabase
      .from('products_display')
      .select('id, gender, display_title, trendyol_title, trendyol_category')
      .gt('trendyol_stock', 0)
    // Stok ya da fiyat sınırı olan kampanyada örnek de o sınıra uyan üründen seçilir.
    if (taslak.stokAzami) sorgu = sorgu.lte('trendyol_stock', taslak.stokAzami)
    if (taslak.fiyatMin) sorgu = sorgu.gte('display_price', taslak.fiyatMin)
    if (taslak.fiyatMax) sorgu = sorgu.lte('display_price', taslak.fiyatMax)
    const { data } = await sorgu
    const kategori = taslak.kapsam === 'kategori' ? getCategory(taslak.hedefler?.[0] ?? '') : undefined
    items = (data ?? [])
      .filter((u) => !kategori || kategoriyeUyuyor(kategori, u))
      .filter((u) => taslak.kapsam !== 'urun' || (taslak.hedefler ?? []).includes(u.id))
      .filter((u) => !koleksiyonUrunleri || koleksiyonUrunleri.has(u.id))
      .slice(0, 2)
      .map((u: { id: string }, i: number) => ({ productId: u.id, quantity: i === 0 ? 2 : 1 }))
  }

  const dogrulanmis = await sepetiDogrula(supabase, items)
  const ozet = sepetHesabi({
    kalemler: dogrulanmis.kalemler,
    kampanyalar: [{ ...taslak, id: taslak.id || 'taslak' }],
    musteri: { uyeMi: true, oncekiTeslimatVar: false },
  })

  return NextResponse.json({
    ozet,
    ornekSepet: dogrulanmis.kalemler.map((k) => ({ ad: k.ad, fiyat: k.fiyat, adet: k.adet })),
  })
}
