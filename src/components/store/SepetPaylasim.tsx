'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Check, MessageCircle, Send, Share2 } from 'lucide-react'
import { azamiAdet, useCart } from '@/hooks/useCart'
import { formatPrice } from '@/lib/utils'
import { vitrinFiyati } from '@/lib/campaigns/vitrinFiyat'
import { useVitrinIndirimi } from '@/components/store/KampanyaContext'
import { whatsappUrl } from '@/lib/contact'
import { paylasimCoz, paylasimKodla } from '@/lib/sepet/paylasim'
import { LISTING_COLUMNS } from '@/lib/catalog/listing'
import { vitrinOku } from '@/lib/supabase/oku'
import { dugmeSinifi } from '@/components/ui/Button'
import type { Product } from '@/types'
import { odakStili } from '@/lib/gorsel/vitrinOdagi'
import { kucukResim } from '@/lib/images'
import { useOdakBul } from '@/components/store/GorselContext'

type SepetSatirlari = { product: { id: string }; quantity: number }[]

const sepetBaglantisi = (items: SepetSatirlari) =>
  `${window.location.origin}/sepet?paylas=${paylasimKodla(items.map((i) => ({ id: i.product.id, adet: i.quantity })))}`

const DUGME =
  'inline-flex min-h-[44px] items-center gap-2 font-body text-[13px] text-ink-soft transition-colors hover:text-accent-deep'

/**
 * "Sepetinizi WhatsApp'a gönderin" (22 Ara 2026).
 *
 * Sepet yalnız o tarayıcıda durur; Instagram içinde dolan sepet Safari'de boş
 * görünür. Kararını erteleyen müşteri sepetini kendine (ya da hediyeyi alacak
 * kişiye) gönderip sonra istediği telefonda açar. Kime gideceğini WhatsApp'ta
 * kendisi seçer; siteye hiçbir numara verilmez.
 */
export function WhatsappaGonder({ className = '' }: { className?: string }) {
  const items = useCart((s) => s.items)
  if (!items.length) return null
  return (
    <button
      type="button"
      onClick={() =>
        window.open(
          `https://wa.me/?text=${encodeURIComponent(`NB Steelora sepetim: ${sepetBaglantisi(items)}`)}`,
          '_blank',
          'noopener'
        )
      }
      className={`${DUGME} ${className}`}
    >
      <Send size={14} aria-hidden />
      Sepetinizi WhatsApp&apos;a gönderin
    </button>
  )
}

/**
 * Kararsız kalan müşterinin soru yolu (22 Ara 2026). Yüzen WhatsApp düğmesi
 * çekmece açıkken gizli; çekmecede yalnız "ödemeye geç" ve "devam et" vardı.
 * Mesaj sepet bağlantısıyla hazır gelir ki hangi ürünü sorduğu belli olsun.
 */
export function SepetSorusu({ className = '' }: { className?: string }) {
  const items = useCart((s) => s.items)
  if (!items.length) return null
  return (
    <button
      type="button"
      onClick={() =>
        window.open(
          whatsappUrl(`Merhaba, sepetimdeki ürünlerle ilgili bir sorum var: ${sepetBaglantisi(items)}`),
          '_blank',
          'noopener'
        )
      }
      className={`${DUGME} ${className}`}
    >
      <MessageCircle size={14} aria-hidden />
      Sorunuz mu var? WhatsApp&apos;tan yazın
    </button>
  )
}

/**
 * Sepeti paylaş düğmesi (Faz 35).
 *
 * Telefonda paylaşım menüsünü açar (WhatsApp, Mesajlar…); menü olmayan
 * tarayıcıda bağlantıyı panoya kopyalar.
 */
export function SepetiPaylasDugmesi() {
  const items = useCart((s) => s.items)
  const [kopyalandi, setKopyalandi] = useState(false)

  const paylas = async () => {
    const adres = sepetBaglantisi(items)
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'NB Steelora sepetim', url: adres })
        return
      } catch (e) {
        // Kullanıcı menüyü kapattıysa sessiz kal; başka hata varsa kopyalamaya düş.
        if (e instanceof DOMException && e.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(adres)
      setKopyalandi(true)
      setTimeout(() => setKopyalandi(false), 2500)
    } catch {
      window.prompt('Bağlantıyı kopyalayın:', adres)
    }
  }

  if (!items.length) return null
  return (
    <button type="button" onClick={paylas} className={DUGME}>
      {kopyalandi ? <Check size={14} aria-hidden /> : <Share2 size={14} aria-hidden />}
      {kopyalandi ? 'Bağlantı kopyalandı' : 'Sepeti paylaşın'}
    </button>
  )
}

type PaylasilanKalem = { product: Product; quantity: number; tukendi: boolean }

/** Bağlantıdaki ürünler bugünkü hâliyle; satıştan kalkan listeye girmez. Okunamazsa null. */
async function paylasilaniGetir(ham: string | null): Promise<PaylasilanKalem[] | null> {
  const istenen = paylasimCoz(ham)
  if (!istenen.length) return []
  const urunler = await vitrinOku<Product>(
    'products_display',
    `select=${LISTING_COLUMNS.replace(/\s/g, '')}&id=in.(${istenen.map((k) => k.id).join(',')})`
  )
  if (!urunler) return null
  return istenen.flatMap(({ id, adet }) => {
    const product = urunler.find((u) => u.id === id)
    return product ? [{ product, quantity: adet, tukendi: Number(product.trendyol_stock ?? 0) <= 0 }] : []
  })
}

/**
 * Size paylaşılan sepet (Faz 35). Ürünler güncel fiyatıyla gösterilir;
 * tek düğmeyle açan kişinin kendi sepetine eklenir.
 */
export function PaylasilanSepet() {
  const [kalemler, setKalemler] = useState<PaylasilanKalem[] | null>([])
  useEffect(() => {
    paylasilaniGetir(new URLSearchParams(window.location.search).get('paylas')).then(setKalemler)
  }, [])
  const router = useRouter()
  const addItem = useCart((s) => s.addItem)
  const sonEklemeyiSil = useCart((s) => s.sonEklemeyiSil)
  const sepet = useCart((s) => s.items)
  const odak = useOdakBul()
  const kampanyaIndirimi = useVitrinIndirimi()

  if (!kalemler) {
    return (
      <p role="alert" className="mb-6 rounded-[4px] border border-line bg-surface px-3 py-2 font-body text-[13px] leading-snug text-ink">
        Size gönderilen sepet şu an açılamadı. Bağlantıyı birazdan yeniden açın.
      </p>
    )
  }
  if (!kalemler.length) return null
  // Müşteri sepetini kendine gönderip aynı telefonda açabilir: yalnız eksik adet
  // eklenir, yoksa her ürün iki katına çıkıyordu.
  const eksik = (k: PaylasilanKalem) =>
    Math.min(k.quantity, azamiAdet(k.product)) - (sepet.find((i) => i.product.id === k.product.id)?.quantity ?? 0)
  const eklenebilir = kalemler.filter((k) => !k.tukendi)
  const eklenecek = eklenebilir.filter((k) => eksik(k) > 0)

  const hepsiniEkle = () => {
    for (const k of eklenecek) addItem(k.product, eksik(k), 'paylasim')
    sonEklemeyiSil()
    setKalemler([])
    router.replace('/sepet', { scroll: false })
  }

  return (
    <section className="mb-10 rounded-[6px] border border-accent-line/60 bg-surface-muted/40 p-5">
      <p className="eyebrow">Paylaşılan sepet</p>
      <h2 className="font-heading text-[22px] text-ink mt-1">Size bir sepet gönderildi</h2>
      <ul className="mt-4 divide-y divide-line/60">
        {kalemler.map(({ product, quantity, tukendi }) => {
          const gorsel = product.display_images?.[0]
          const f = vitrinFiyati(product.display_price, kampanyaIndirimi)
          return (
            <li key={product.id} className="flex items-center gap-3 py-3">
              <Link
                prefetch={false}
                href={`/urun/${product.slug}`}
                className="relative w-14 aspect-[4/5] shrink-0 overflow-hidden rounded-[4px] bg-surface-muted"
              >
                {gorsel && (
                  <Image
                    {...kucukResim(gorsel, 256)}
                    alt={product.display_title}
                    fill
                    className="object-cover"
                    style={odakStili(odak(gorsel))}
                    sizes="56px"
                  />
                )}
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  prefetch={false}
                  href={`/urun/${product.slug}`}
                  className="font-heading text-[15px] text-ink hover:text-accent-deep transition-colors block truncate"
                >
                  {product.display_title}
                </Link>
                <p className="text-[12px] font-body text-muted mt-0.5">
                  {quantity} adet · {formatPrice(f.gosterilen)}
                  {tukendi && <span className="ml-2 text-red-700">Tükendi</span>}
                </p>
              </div>
            </li>
          )
        })}
      </ul>
      {eklenecek.length > 0 ? (
        <button
          type="button"
          onClick={hepsiniEkle}
          className={dugmeSinifi('primary', 'md', 'mt-4')}
        >
          Hepsini sepetime ekle
        </button>
      ) : (
        eklenebilir.length > 0 && (
          <p className="mt-4 font-body text-[14px] text-ink-soft">Bu ürünler zaten sepetinizde.</p>
        )
      )}
    </section>
  )
}
