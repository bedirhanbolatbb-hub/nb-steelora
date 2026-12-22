import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { Product } from '@/types'
import { izle } from '@/lib/analytics/izle'
import { digerSekmeDegisince, guvenliDepo } from '@/lib/depo'
import type { SepetKaynagi } from '@/lib/analytics/olayMeta'
import { esitlemeNotu, sepetiEsitle, type SunucuFiyati } from '@/lib/campaigns/sepetEsitleme'
import { siparisIzleriniSil } from '@/lib/odeme/anahtarlar'

// Sepete eklemenin yapıldığı yer (Faz 36) — tek kaynak lib/analytics/olayMeta.
export type { SepetKaynagi }

interface CartItem {
  product: Product
  quantity: number
}

/** Son sepete eklemenin sonucu — çekmece üstünde tek satır olarak okunur. */
export type SonEkleme = { ad: string; eklendi: boolean; stok: number | null }

/**
 * Ürünün sepete girebilecek azami adedi (22 Ara 2026). Stok bilinmiyorsa sınır
 * konmaz; son sözü sipariş uçları söyler (409 STOK_YETERSIZ).
 */
export function azamiAdet(product: Product): number {
  const stok = Number(product.trendyol_stock)
  return product.trendyol_stock === null || product.trendyol_stock === undefined || !Number.isFinite(stok)
    ? 99
    : Math.max(0, stok)
}

/**
 * Tarayıcıda saklanan sepet güvenilir değildir (22 Ara 2026): biçimi bozuk tek
 * bir kayıt her sayfayı çökertiyor, yenileme de düzeltmiyordu. Okunabilen
 * kalemler alınır, gerisi atılır.
 */
function saklananKalemler(ham: unknown): CartItem[] {
  const liste = (ham as { items?: unknown } | null)?.items
  if (!Array.isArray(liste)) return []
  return liste.filter(
    (i): i is CartItem =>
      Boolean(i?.product?.id) && Number.isFinite(Number(i.product.display_price)) && Number(i.quantity) > 0
  )
}

const kalemDegeri = (product: Product, adet: number) => Number(product.display_price) * adet || null

/**
 * Adet düğmesinin ölçümü (22 Ara 2026): adet değişimi yazılmadığı için sepette
 * kalan tutar kayıtlardan çıkmıyordu. Art arda dokunuşlar 1 saniye durulunca
 * tek kayıt olur (her kayıt sunucu süresi harcar). `adet: 1` işaretini rapor
 * okur: tutarı değiştirir, "sepete ekleme" sayısını şişirmez (lib/analytics/olayMeta).
 */
const adetBekleyen = new Map<string, { ilk: number; zaman: number }>()

function adetOlcumunuBirak(productId: string): number | undefined {
  const bekleyen = adetBekleyen.get(productId)
  window.clearTimeout(bekleyen?.zaman)
  adetBekleyen.delete(productId)
  return bekleyen?.ilk
}

function adediOlc(product: Product, onceki: number): void {
  const ilk = adetOlcumunuBirak(product.id) ?? onceki
  const zaman = window.setTimeout(() => {
    adetBekleyen.delete(product.id)
    const adet = useCart.getState().items.find((i) => i.product.id === product.id)?.quantity ?? ilk
    const fark = Math.abs(adet - ilk)
    if (fark === 0) return
    izle(adet > ilk ? 'add_to_cart' : 'remove_from_cart', {
      productId: product.id,
      value: kalemDegeri(product, fark),
      meta: { quantity: fark, adet: 1 },
    })
  }, 1000)
  adetBekleyen.set(product.id, { ilk, zaman })
}

interface CartStore {
  items: CartItem[]
  /**
   * Bu oturumda sepet sunucuyla eşitlendiyse müşteriye gösterilecek tek satır
   * (21 Kas 2026). Kalıcı DEĞİL (sayfa yenilenince silinir); eşitlemeyi hangi
   * ekran yaptıysa (sepet çekmecesi, sepet, ödeme) ödeme adımı bu notu gösterir.
   */
  esitlemeNotu: string | null
  /** Son ekleme (oturumluk): çekmece "… sepetinize eklendi." satırını buradan basar. */
  sonEkleme: SonEkleme | null
  sonEklemeyiSil: () => void
  addItem: (product: Product, quantity?: number, kaynak?: SepetKaynagi) => void
  removeItem: (productId: string) => void
  /**
   * Kaldırılan satırı geri koyar ("Geri al", 24 Kas 2026). Ölçümde `geri: 1`
   * taşır: sepetteki tutar geri gelir, "sepete ekleme" sayısı artmaz.
   */
  geriKoy: (item: CartItem) => void
  updateQuantity: (productId: string, quantity: number) => void
  /**
   * Sipariş tamamlandı: sepet, form taslağı ve kullanılan indirim kodu silinir.
   * Kod kalırsa sonraki siparişte "kullanılmış kod" uyarısı çıkıyordu.
   */
  clearCart: () => void
  /**
   * Sepeti sunucudaki güncel fiyatla eşitler, satışta olmayanı çıkarır
   * (21 Kas 2026 · lib/campaigns/sepetEsitleme). Sepet özeti her geldiğinde
   * çağrılır; değişiklik yoksa sepete hiç yazılmaz.
   */
  sunucuylaEsitle: (
    fiyatlar: SunucuFiyati[] | null | undefined,
    gecersizler: string[] | null | undefined
  ) => { degisti: boolean; fiyatiDegisen: number; cikarilan: number }
  totalItems: () => number
  totalPrice: () => number
}

export const useCart = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      esitlemeNotu: null,
      sonEkleme: null,
      sonEklemeyiSil: () => {
        if (get().sonEkleme) set({ sonEkleme: null })
      },

      addItem: (product, istenen = 1, kaynak) => {
        const items = get().items
        const existing = items.find(i => i.product.id === product.id)
        // Adet stoğu aşamaz: "Son 1 adet" yazan üründen altı adet
        // eklenebiliyor ve sipariş verilebiliyordu.
        const azami = azamiAdet(product)
        const quantity = Math.min(istenen, azami - (existing?.quantity ?? 0))
        if (quantity <= 0) {
          set({ sonEkleme: { ad: product.display_title, eklendi: false, stok: azami } })
          return
        }

        // Ölçüm (Faz 12) — ateşle-unut, sepet akışını etkilemez.
        izle('add_to_cart', {
          productId: product.id,
          value: kalemDegeri(product, quantity),
          meta: kaynak ? { quantity, kaynak } : { quantity },
        })

        set({ sonEkleme: { ad: product.display_title, eklendi: true, stok: null }, esitlemeNotu: null })
        if (existing) {
          set({
            items: items.map(i =>
              i.product.id === product.id
                ? { ...i, quantity: i.quantity + quantity }
                : i
            ),
          })
        } else {
          set({ items: [...items, { product, quantity }] })
        }
      },

      removeItem: (productId) => {
        const cikan = get().items.find((i) => i.product.id === productId)
        adetOlcumunuBirak(productId)
        izle('remove_from_cart', {
          productId,
          value: cikan ? kalemDegeri(cikan.product, cikan.quantity) : null,
          meta: cikan ? { quantity: cikan.quantity } : undefined,
        })
        set({ items: get().items.filter(i => i.product.id !== productId), esitlemeNotu: null })
      },

      geriKoy: (item) => {
        const items = get().items
        if (items.some((i) => i.product.id === item.product.id)) return
        izle('add_to_cart', {
          productId: item.product.id,
          value: kalemDegeri(item.product, item.quantity),
          meta: { quantity: item.quantity, geri: 1 },
        })
        set({ items: [...items, item] })
      },

      updateQuantity: (productId, quantity) => {
        if (quantity <= 0) {
          get().removeItem(productId)
          return
        }
        const kalem = get().items.find((i) => i.product.id === productId)
        if (kalem) adediOlc(kalem.product, kalem.quantity)
        set({
          esitlemeNotu: null,
          items: get().items.map(i =>
            i.product.id === productId
              ? { ...i, quantity: Math.max(1, Math.min(quantity, azamiAdet(i.product))) }
              : i
          ),
        })
      },

      clearCart: () => {
        siparisIzleriniSil()
        set({ items: [], sonEkleme: null, esitlemeNotu: null })
      },

      sunucuylaEsitle: (fiyatlar, gecersizler) => {
        const sonuc = sepetiEsitle(get().items, fiyatlar, gecersizler)
        if (sonuc.degisti) {
          // "X sepetinize eklendi" ile "X sepetinizden çıkarıldı" yan yana yazmasın.
          const son = get().sonEkleme
          set({
            items: sonuc.items,
            esitlemeNotu: esitlemeNotu(sonuc),
            ...(son && sonuc.cikarilanAdlar.includes(son.ad) ? { sonEkleme: null } : {}),
          })
        } else if (sonuc.yazilacak) set({ items: sonuc.items })
        return { degisti: sonuc.degisti, fiyatiDegisen: sonuc.fiyatiDegisen, cikarilan: sonuc.cikarilan }
      },

      totalItems: () => get().items.reduce((sum, i) => sum + i.quantity, 0),

      totalPrice: () =>
        get().items.reduce(
          (sum, i) => sum + i.product.display_price * i.quantity,
          0
        ),
    }),
    {
      name: 'nb-steelora-cart',
      storage: createJSONStorage(() => guvenliDepo),
      // Yalnız kalemler saklanır; eşitleme notu oturumluktur (21 Kas 2026).
      partialize: (s) => ({ items: s.items }),
      merge: (saklanan, durum) => ({ ...durum, items: saklananKalemler(saklanan) }),
    }
  )
)

/**
 * İki sekme, tek sepet (22 Ara 2026).
 *
 * Her sekme kendi belleğindeki listeyi tarayıcı deposunun üstüne yazıyordu:
 * ürünleri ayrı sekmelerde açan müşterinin (ChatGPT ve Google bağlantıları)
 * bir sekmede eklediği ürün, öteki sekmede ekleme yapınca siliniyordu. Başka
 * sekme sepeti değiştirdiyse yeniden okunur (lib/depo).
 */
digerSekmeDegisince('nb-steelora-cart', () => void useCart.persist.rehydrate())
