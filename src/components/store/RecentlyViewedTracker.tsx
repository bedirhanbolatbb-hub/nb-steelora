'use client'

import { useEffect } from 'react'
import { useRecentlyViewed } from '@/hooks/useRecentlyViewed'
import { izle } from '@/lib/analytics/izle'

/**
 * Ürün sayfası açıldığında: "son baktıklarınız" listesine ekler ve ürün
 * görüntülemeyi ölçer.
 *
 * 14 Kas 2026: ürün görüntüleme önceden sunucuda yazılıyordu (sayfa her
 * istekte çiziliyordu); ürün sayfası artık önbellekten veriliyor, ölçüm
 * buradan /api/analytics/track'e gider. Robot ve kendi trafiğimiz orada
 * süzülür; önceden yükleme zaten sayılmaz (yalnız açılan sayfa).
 */
export default function RecentlyViewedTracker({ slug, productId }: { slug: string; productId?: string }) {
  const addItem = useRecentlyViewed((s) => s.addItem)

  useEffect(() => {
    addItem(slug)
  }, [slug, addItem])

  useEffect(() => {
    if (productId) izle('product_view', { productId })
  }, [productId])

  return null
}
