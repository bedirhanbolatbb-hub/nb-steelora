'use client'

import { useRecentlyViewed } from '@/hooks/useRecentlyViewed'
import { LISTING_COLUMNS } from '@/lib/catalog/listing'
import { vitrinOku } from '@/lib/supabase/oku'
import { useEffect, useState } from 'react'
import ProductCardV2 from './ProductCardV2'

export default function RecentlyViewed({ currentSlug }: { currentSlug: string }) {
  const { items } = useRecentlyViewed()
  const [products, setProducts] = useState<any[]>([])

  useEffect(() => {
    const slugsToShow = items.filter((s) => s !== currentSlug).slice(0, 4)
    if (slugsToShow.length === 0) return

    // Kitaplıksız okuma (22 Ara 2026): dört kart için 54 KB'lık Supabase
    // istemcisi iniyordu. Tükenen ürün de gösterilir — müşteri ona bakmıştı.
    let iptal = false
    ;(async () => {
      const satirlar = await vitrinOku<any>(
        'products_display',
        `select=${LISTING_COLUMNS.replace(/\s/g, '')}&slug=in.(${slugsToShow.map(encodeURIComponent).join(',')})`
      )
      if (iptal || !satirlar) return
      setProducts(slugsToShow.map((slug) => satirlar.find((p) => p.slug === slug)).filter(Boolean))
    })()
    return () => {
      iptal = true
    }
  }, [items, currentSlug])

  if (products.length === 0) return null

  return (
    <div className="mt-12 border-t border-line pt-10 lg:mt-16 lg:pt-14">
      <h2 className="mb-5 font-heading text-[24px] font-medium text-ink lg:mb-8 lg:text-[32px]">
        Son baktıklarınız
      </h2>
      <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:gap-x-4 md:grid-cols-4 lg:gap-x-6">
        {products.map((product) => (
          <ProductCardV2 key={product.id} product={product} morph={false} />
        ))}
      </div>
    </div>
  )
}
