import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { guvenliDepo } from '@/lib/depo'

interface RecentlyViewedStore {
  items: string[]
  addItem: (slug: string) => void
  clear: () => void
}

export const useRecentlyViewed = create<RecentlyViewedStore>()(
  persist(
    (set, get) => ({
      items: [],
      addItem: (slug: string) => {
        const items = get().items.filter((s) => s !== slug)
        set({ items: [slug, ...items].slice(0, 8) })
      },
      clear: () => set({ items: [] }),
    }),
    { name: 'nb-steelora-recently-viewed', storage: createJSONStorage(() => guvenliDepo) }
  )
)
