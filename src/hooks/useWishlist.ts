import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { izle } from '@/lib/analytics/izle'
import { digerSekmeDegisince, guvenliDepo } from '@/lib/depo'
import { oturumCereziVar } from './useOturumVar'

/**
 * Supabase istemcisi yalnız gerektiğinde iner (8 Kas 2026, ana sayfa hızı).
 * Bu dosya Navbar'daki favori sayacı ve her ürün kartındaki kalp yüzünden
 * vitrinin HER sayfasında yükleniyor. Statik içe aktarma Supabase
 * kütüphanesini ilk yüke ekliyordu (ölçüm: ana sayfada ~60 KB sıkıştırılmış,
 * ~220 KB açık JS — sayfanın tüm JS'inin beşte biri). Oysa sunucuya yalnız
 * oturum açık müşteri favoriye dokunduğunda gidilir: oturum çerezi yoksa
 * kütüphane hiç indirilmez (22 Ara 2026).
 */
async function uyeBaglantisi() {
  if (!oturumCereziVar()) return null
  const { createClient } = await import('@/lib/supabase/client')
  const supabase = createClient()
  const { data } = await supabase.auth.getUser()
  if (!data.user) return null
  const user_id = data.user.id
  return {
    supabase,
    user_id,
    /** Hesapta zaten olan satır hata değildir (aynı ürün başka cihazda da eklenmiş olabilir). */
    yaz: (urunler: string[]) =>
      supabase.from('wishlists').upsert(
        urunler.map((product_id) => ({ product_id, user_id })),
        { onConflict: 'user_id,product_id', ignoreDuplicates: true }
      ),
  }
}

interface Favoriler {
  items: string[]
  /**
   * `items` içinden hesaba YAZILMIŞ olanlar (22 Ara 2026). Farkı hesaba henüz
   * gitmemiş favorilerdir: misafirken eklenenler ve bağlantı yokken eklenenler.
   * Ayrı tutulduğu için başka cihazda silinen favori eşitlemede geri gelmez,
   * aynı tarayıcıda hesap değişince önceki üyenin favorisi yeni hesaba geçmez.
   */
  hesapta: string[]
}

/**
 * Hesaptan inen liste esastır; eşitleme SÜRERKEN eklenen ya da çıkarılan
 * favori kaybolmaz, hesaba yazılamamış olan da listede bekler.
 */
export function favoriBirlestir(once: Favoriler, simdi: Favoriler, hesaptaki: string[]): Favoriler {
  const inen = hesaptaki.filter((id) => !once.items.includes(id) || simdi.items.includes(id))
  const kalan = (liste: string[]) => liste.filter((id) => !hesaptaki.includes(id) && !once.hesapta.includes(id))
  return { items: [...inen, ...kalan(simdi.items)], hesapta: [...inen, ...kalan(simdi.hesapta)] }
}

interface WishlistStore extends Favoriler {
  addItem: (productId: string) => Promise<void>
  removeItem: (productId: string) => Promise<void>
  toggleItem: (productId: string) => Promise<void>
  isInWishlist: (productId: string) => boolean
  /**
   * Favorileri hesapla eşitler: önce hesapta olmayanlar yazılır, sonra
   * hesaptaki liste esas alınır. Oturum yoksa hiçbir şey yapmaz. Giriş ve
   * kayıttan sonra, favoriler ve hesap sayfası açılınca çağrılır.
   */
  syncWithServer: () => Promise<void>
}

// Misafir listesi yalnızca tarayıcıda tutulur. wishlists RLS politikası
// satırları auth.uid() = user_id ile sınırlıyor, oturumsuz yazma reddedilir;
// bu yüzden oturum yoksa sunucuya hiç gidilmez.
export const useWishlist = create<WishlistStore>()(
  persist(
    (set, get) => ({
      items: [],
      hesapta: [],

      addItem: async (productId) => {
        izle('favorite_add', { productId })
        set((state) => ({ items: [...state.items, productId] }))
        try {
          const uye = await uyeBaglantisi()
          if (!uye) return
          const { error } = await uye.yaz([productId])
          if (error) throw error
          set((state) => ({ hesapta: [...state.hesapta, productId] }))
        } catch (e) {
          console.error('Wishlist add error:', e)
        }
      },

      removeItem: async (productId) => {
        izle('favorite_remove', { productId })
        set((state) => ({
          items: state.items.filter((id) => id !== productId),
          hesapta: state.hesapta.filter((id) => id !== productId),
        }))
        try {
          const uye = await uyeBaglantisi()
          if (!uye) return
          await uye.supabase
            .from('wishlists')
            .delete()
            .eq('product_id', productId)
            .eq('user_id', uye.user_id)
        } catch (e) {
          console.error('Wishlist remove error:', e)
        }
      },

      toggleItem: async (productId) => {
        if (get().isInWishlist(productId)) {
          await get().removeItem(productId)
        } else {
          await get().addItem(productId)
        }
      },

      isInWishlist: (productId) => get().items.includes(productId),

      syncWithServer: async () => {
        try {
          const uye = await uyeBaglantisi()
          if (!uye) return
          const once = get()
          const yeniler = once.items.filter((id) => !once.hesapta.includes(id))
          if (yeniler.length > 0) await uye.yaz(yeniler)
          const { data, error } = await uye.supabase
            .from('wishlists')
            .select('product_id')
            .eq('user_id', uye.user_id)
          if (error) throw error
          set((simdi) => favoriBirlestir(once, simdi, data.map((w) => w.product_id as string)))
        } catch (e) {
          console.error('Wishlist sync error:', e)
        }
      },
    }),
    { name: 'nb-steelora-wishlist', storage: createJSONStorage(() => guvenliDepo) }
  )
)

// İki sekmede gezen müşterinin öteki sekmede eklediği favori silinmesin.
digerSekmeDegisince('nb-steelora-wishlist', () => void useWishlist.persist.rehydrate())

/**
 * Giriş ve kayıttan sonra: misafirken eklenen favoriler hesaba geçer. Hemen
 * ardından sayfa baştan yüklenebileceği için taşınacak favori varsa beklenir
 * (en çok 2 sn); yoksa giriş bekletilmez, hesaptaki liste arkada iner.
 */
export function favorileriHesabaTasi(): Promise<void> {
  const esitleme = useWishlist.getState().syncWithServer()
  if (useWishlist.getState().items.length === 0) return Promise.resolve()
  return Promise.race([esitleme, new Promise<void>((bitti) => setTimeout(bitti, 2000))])
}
