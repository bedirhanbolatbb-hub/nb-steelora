'use client'

import { useWishlist } from '@/hooks/useWishlist'
import { useEffect, useState } from 'react'
import { LISTING_COLUMNS } from '@/lib/catalog/listing'
import { vitrinOku } from '@/lib/supabase/oku'
import ProductGrid from '@/components/store/ProductGrid'
import Link from 'next/link'

export default function FavorilerimPage() {
  const { items, syncWithServer } = useWishlist()
  // undefined = daha okunmadı, null = okunamadı
  const [products, setProducts] = useState<any[] | null>()
  // Üyenin başka cihazda eklediği favoriler inmeden "favoriniz yok" denmez
  // (22 Ara 2026). Misafirde istek yapılmaz, hemen hazırdır.
  const [esitlendi, setEsitlendi] = useState(false)

  useEffect(() => {
    void syncWithServer().then(() => setEsitlendi(true))
  }, [syncWithServer])

  useEffect(() => {
    if (items.length === 0) return

    // Kitaplıksız okuma (22 Ara 2026): çerezleri engelleyen tarayıcıda Supabase
    // istemcisi kurulurken fırlatıyor, favorisi olan müşteride sayfa çöküyordu.
    let iptal = false
    void vitrinOku<any>(
      'products_display',
      `select=${LISTING_COLUMNS.replace(/\s/g, '')}&id=in.(${items.map(encodeURIComponent).join(',')})`
    ).then((satirlar) => {
      if (iptal) return
      setProducts(satirlar)
    })
    return () => {
      iptal = true
    }
  }, [items])

  return (
    <div className="min-h-[420px] max-w-[1400px] mx-auto px-4 lg:px-8 pt-6 pb-12 lg:py-14">
      <h1 className="font-heading text-[28px] lg:text-[40px] font-medium text-ink mb-6 lg:mb-10">
        Favorilerim
      </h1>

      {(items.length === 0 ? !esitlendi : products === undefined) ? (
        <p className="text-muted font-body text-[14px] py-16">Yükleniyor…</p>
      ) : items.length > 0 && products === null ? (
        <p className="max-w-[52ch] py-6 font-body text-[15px] leading-relaxed text-ink-soft">
          Favorileriniz şu an yüklenemedi. Bağlantınızı kontrol edip sayfayı yenileyin.
        </p>
      ) : items.length === 0 || !products?.length ? (
        <div className="max-w-[52ch] py-6">
          <p className="mb-6 font-body text-[15px] leading-relaxed text-ink-soft">
            {items.length === 0
              ? 'Henüz favori ürününüz yok. Beğendiğiniz ürünün sayfasındaki kalp simgesine dokunduğunuzda ürün bu sayfada görünür.'
              : 'Favorilerinizdeki ürünler şu anda satışta değil.'}
          </p>
          <Link
            prefetch={false}
            href="/urunler"
            className="basis inline-flex min-h-[52px] items-center rounded-[4px] bg-ink px-8 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:bg-accent-deep"
          >
            Tüm ürünleri görün
          </Link>
        </div>
      ) : (
        <ProductGrid products={products} />
      )}
    </div>
  )
}
