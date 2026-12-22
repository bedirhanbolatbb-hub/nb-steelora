'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { formatPrice } from '@/lib/utils'
import { useWishlist } from '@/hooks/useWishlist'
import ProductGrid from '@/components/store/ProductGrid'
import Input from '@/components/ui/Input'
import { dugmeSinifi } from '@/components/ui/Button'
import { BOS_DURUM } from '@/lib/metin/bosDurum'
import { siparisIzleriniSil } from '@/lib/odeme/anahtarlar'
import HesapSilme from '@/components/store/HesapSilme'
import Adreslerim, { KAYIT_HATASI } from '@/components/store/hesabim/Adreslerim'
import FaturaBilgilerim from '@/components/store/hesabim/FaturaBilgilerim'
import SonrakiSiparisKuponu from '@/components/store/SonrakiSiparisKuponu'
import { talepEtiketi } from '@/lib/iade/akis'
import { LISTING_COLUMNS } from '@/lib/catalog/listing'
import type { SiparisEkrani } from '@/lib/orders/siparisEkrani'

interface HesabimClientProps {
  user: { id: string; email?: string; user_metadata?: any }
  profile: any
  orders: any[]
  /** Teslim edilmiş siparişlerdeki ürünün sayfası: ürün kimliği → adres. */
  sayfalar: Record<string, string>
}

const statusColors: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  paid: 'bg-blue-100 text-blue-800',
  preparing: 'bg-indigo-100 text-indigo-800',
  shipped: 'bg-orange-100 text-orange-800',
  delivered: 'bg-green-100 text-green-800',
  cancelled: 'bg-red-100 text-red-800',
}

const statusLabels: Record<string, string> = {
  pending: 'Ödemeniz bekleniyor',
  paid: 'Ödendi',
  preparing: 'Hazırlanıyor',
  shipped: 'Kargoda',
  delivered: 'Teslim Edildi',
  cancelled: 'İptal',
}

function formatShippingSummary(addr: unknown): string | null {
  if (!addr || typeof addr !== 'object') return null
  const a = addr as Record<string, string | undefined>
  const line1 = [a.full_name, a.phone].filter(Boolean).join(' · ')
  const cityLine = [a.district, a.city].filter(Boolean).join(', ')
  const parts = [line1, cityLine, a.address].filter((p) => p && String(p).trim())
  return parts.length ? parts.join(' — ') : null
}

function orderLineItems(items: any[] | undefined) {
  if (!Array.isArray(items)) return []
  return items.filter((item) => {
    const id = item?.productId ?? item?.product_id
    return id !== 'KARGO'
  })
}

/** Okunamazsa boş döner: sipariş yine listelenir, yalnız ayrıntı satırları eksik kalır. */
async function ekraniOku(orderId: string): Promise<Record<string, SiparisEkrani>> {
  try {
    const res = await fetch(`/api/account/orders/${orderId}/requests`)
    return res.ok ? { [orderId]: await res.json() } : {}
  } catch {
    return {}
  }
}

const btnPrimary = dugmeSinifi('primary', 'md')
const btnOutline = dugmeSinifi('outline', 'sm', 'disabled:pointer-events-none')
const inputClass = 'w-full px-4 py-3 border border-line-strong bg-white font-body text-base sm:text-sm text-ink placeholder:text-muted focus:border-ink focus:outline-none transition-colors'

export default function HesabimClient({ user, profile, orders, sayfalar }: HesabimClientProps) {
  const [tab, setTab] = useState('siparisler')
  const [profileForm, setProfileForm] = useState({
    full_name: profile?.full_name || user.user_metadata?.full_name || '',
    phone: profile?.phone || '',
  })
  const [profilDurumu, setProfilDurumu] = useState<'kaydediliyor' | 'kaydedildi' | 'hata' | null>(null)
  // undefined = yükleniyor, null = okunamadı
  const [favProducts, setFavProducts] = useState<any[] | null>()
  const wishlistItems = useWishlist((s) => s.items)
  const router = useRouter()
  const supabase = createClient()

  // Siparişin sunucudan gelen güncel hâli: durum cümlesi, kargo, talep, kupon.
  const [ekranlar, setEkranlar] = useState<Record<string, SiparisEkrani>>({})
  const [orderRequestOpenForm, setOrderRequestOpenForm] = useState<{
    orderId: string
    kind: 'cancel' | 'return'
  } | null>(null)
  const [orderRequestFormReason, setOrderRequestFormReason] = useState('')
  const [orderRequestSubmittingId, setOrderRequestSubmittingId] = useState<string | null>(null)
  const [orderRequestFlash, setOrderRequestFlash] = useState<
    Record<string, { type: 'success' | 'error'; msg: string }>
  >({})

  // Başka cihazda eklenen favoriler de görünsün (22 Ara 2026).
  useEffect(() => { void useWishlist.getState().syncWithServer() }, [])

  useEffect(() => {
    if (wishlistItems.length === 0) { setFavProducts([]); return }
    // Yalnız kart alanları: görünümde panel notu ve ham pazaryeri metni de duruyor.
    supabase.from('products_display').select(LISTING_COLUMNS).in('id', wishlistItems)
      .then(({ data }) => setFavProducts(data))
  }, [wishlistItems])

  useEffect(() => {
    if (tab !== 'siparisler' || orders.length === 0) {
      return
    }
    let cancelled = false
    ;(async () => {
      const entries = await Promise.all(orders.map((o) => ekraniOku(o.id)))
      if (!cancelled) setEkranlar(Object.assign({}, ...entries))
    })()
    return () => {
      cancelled = true
    }
  }, [tab, orders])

  const refreshOrderRequests = async (orderId: string) => {
    const yeni = await ekraniOku(orderId)
    setEkranlar((prev) => ({ ...prev, ...yeni }))
  }

  const submitOrderRequest = async (orderId: string, kind: 'cancel' | 'return') => {
    setOrderRequestSubmittingId(orderId)
    setOrderRequestFlash((prev) => {
      const n = { ...prev }
      delete n[orderId]
      return n
    })
    try {
      const path =
        kind === 'cancel' ? 'cancel-request' : 'return-request'
      const res = await fetch(`/api/account/orders/${orderId}/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reason: orderRequestFormReason.trim() || undefined,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setOrderRequestFlash((prev) => ({
          ...prev,
          [orderId]: {
            type: 'error',
            msg:
              typeof json.error === 'string'
                ? json.error
                : 'İşlem tamamlanamadı. Lütfen tekrar deneyin.',
          },
        }))
        return
      }
      setOrderRequestOpenForm(null)
      setOrderRequestFormReason('')
      setOrderRequestFlash((prev) => ({
        ...prev,
        [orderId]: {
          type: 'success',
          msg:
            kind === 'cancel'
              ? 'İptal talebiniz alındı. Teyit e-postası gönderildi; talebinizi onayladığımızda siparişiniz iptal edilir ve size e-posta göndeririz.'
              : 'İade talebiniz alındı. Teyit e-postası gönderildi; talebinizi onayladığımızda kargo firmasını ve nasıl göndereceğinizi yine e-postayla bildireceğiz.',
        },
      }))
      await refreshOrderRequests(orderId)
      router.refresh()
    } catch {
      setOrderRequestFlash((prev) => ({
        ...prev,
        [orderId]: { type: 'error', msg: 'Talebiniz gönderilemedi. Bağlantınızı kontrol edip yeniden deneyin.' },
      }))
    } finally {
      setOrderRequestSubmittingId(null)
    }
  }

  /** "Kaydedildi." yazısı, kaydedilmemiş yeni değerin altında kalmasın. */
  const profilYaz = (alan: 'full_name' | 'phone') => (e: React.ChangeEvent<HTMLInputElement>) => {
    setProfileForm({ ...profileForm, [alan]: e.target.value })
    setProfilDurumu(null)
  }

  const saveProfile = async () => {
    setProfilDurumu('kaydediliyor')
    const { error } = await supabase
      .from('user_profiles')
      .upsert({ id: user.id, ...profileForm, updated_at: new Date().toISOString() })
    setProfilDurumu(error ? 'hata' : 'kaydedildi')
  }

  const signOut = async () => {
    await supabase.auth.signOut()
    // Ödeme formunda kalan ad ve adres, aynı sekmede giren sonraki kişiye geçmesin.
    siparisIzleriniSil()
    router.push('/')
    router.refresh()
  }

  const tabs = [
    { id: 'siparisler', label: 'Siparişlerim' },
    { id: 'favoriler', label: 'Favorilerim' },
    { id: 'adresler', label: 'Adreslerim' },
    { id: 'fatura', label: 'Fatura bilgilerim' },
    { id: 'profil', label: 'Profilim' },
  ]

  return (
    <div className="max-w-4xl mx-auto px-4 lg:px-8 py-16">
      <h1 className="font-heading text-[36px] font-light text-ink mb-2">Hesabım</h1>
      <div className="w-16 h-px bg-accent mb-8" />

      {/* Tabs */}
      {/* Telefonda tek satır, yana kayar; büyük harfli beş sekme iki satıra bölünüyordu. */}
      <div className="-mx-4 mb-8 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className="flex w-max min-w-full gap-x-6 border-b border-line">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`-mb-px inline-flex min-h-[44px] items-center whitespace-nowrap font-body text-[14px] transition-colors ${
              tab === t.id ? 'border-b-2 border-ink text-ink font-medium' : 'border-b-2 border-transparent text-ink-soft hover:text-ink'
            }`}>
            {t.label}
          </button>
        ))}
      </div>
      </div>

      {/* ── Profil ── */}
      {tab === 'profil' && (
        <div className="space-y-4">
          <div className="max-w-md space-y-4">
          <div>
            <p className="mb-1.5 font-body text-[13px] text-ink-soft">E-posta</p>
            <p className="font-body text-[14px] text-ink">{user.email}</p>
          </div>
          <Input etiket="Ad soyad" autoComplete="name" value={profileForm.full_name} onChange={profilYaz('full_name')} />
          <Input etiket="Telefon" type="tel" autoComplete="tel" value={profileForm.phone} onChange={profilYaz('phone')} />
          <button onClick={saveProfile} disabled={profilDurumu === 'kaydediliyor'} className={btnPrimary}>
            {profilDurumu === 'kaydediliyor' ? 'Kaydediliyor…' : 'Kaydet'}
          </button>
          <p role="status" className={`min-h-[20px] font-body text-[13px] ${profilDurumu === 'hata' ? 'text-red-700' : 'text-ink-soft'}`}>
            {profilDurumu === 'hata' ? KAYIT_HATASI : profilDurumu === 'kaydedildi' ? 'Kaydedildi.' : ''}
          </p>
          <div className="pt-8 border-t border-line">
            <button onClick={signOut} className="inline-flex min-h-[44px] items-center text-[14px] font-body text-ink-soft underline underline-offset-4 hover:text-ink transition-colors">
              Çıkış Yap
            </button>
          </div>
          </div>

          {/* KVKK m.7: silme hakkı hesabın kendi ekranından kullanılabilir. */}
          <div className="max-w-2xl pt-8">
            <HesapSilme />
          </div>
        </div>
      )}

      {/* ── Siparişler ── */}
      {tab === 'siparisler' && (
        <div>
          {orders.length === 0 ? (
            <div>
              <p className="mb-6 font-body text-[15px] text-ink-soft">
                {BOS_DURUM.siparis.baslik}. {BOS_DURUM.siparis.metin}
              </p>
              <Link prefetch={false} href="/urunler" className={btnPrimary}>
                Tüm ürünleri görün
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              {orders.map((order: any) => {
                const ekran = ekranlar[order.id]
                const talep = ekran?.talep?.talepler[0]
                const shippingLine = formatShippingSummary(order.shipping_address)
                const lines = orderLineItems(order.items)
                const busy = orderRequestSubmittingId === order.id
                // Hangi talebin açılabileceğini sunucu söyler; talep ucu da aynı
                // kurala bakar (lib/iade/talepAc).
                const showCancelBtn = ekran?.talep?.acilabilir === 'cancel'
                const showReturnBtn = ekran?.talep?.acilabilir === 'return'
                const flash = orderRequestFlash[order.id]
                const formOpen =
                  orderRequestOpenForm && orderRequestOpenForm.orderId === order.id
                    ? orderRequestOpenForm.kind
                    : null

                return (
                  <div key={order.id} className="border border-line p-6 bg-white/40">
                    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 mb-4">
                      <div>
                        <p className="font-body text-[12px] uppercase tracking-[0.08em] text-muted mb-1">
                          Sipariş numarası
                        </p>
                        <p className="font-body text-[15px] font-medium text-ink">
                          {order.order_number}
                        </p>
                        <p suppressHydrationWarning className="text-[14px] font-body text-muted mt-1">
                          {new Date(order.created_at).toLocaleString('tr-TR', {
                            dateStyle: 'long',
                            timeStyle: 'short',
                            timeZone: 'Europe/Istanbul',
                          })}
                        </p>
                      </div>
                      <div className="text-left sm:text-right shrink-0">
                        <span
                          className={`inline-block text-[12px] font-medium font-body px-2.5 py-1 rounded-[2px] ${
                            statusColors[order.status] || 'bg-gray-100'
                          }`}
                        >
                          {/* Bekleyen siparişte üç ayrı hâl var (havale, sonucu
                              gelmeyen kart, tamamlanmayan kart); hangisi olduğunu
                              sunucu söyler. */}
                          {order.status === 'pending' && ekran
                            ? ekran.baslik
                            : statusLabels[order.status] || order.status}
                        </span>
                        <p className="font-body text-[16px] font-medium text-accent-deep mt-2">
                          {formatPrice(order.total)}
                        </p>
                      </div>
                    </div>

                    {ekran?.mesaj ? (
                      <div className="mb-4 p-3 bg-bg/80 border border-line/50">
                        <p className="text-[14px] font-body text-ink-soft leading-relaxed">{ekran.mesaj}</p>
                        {ekran.eylem === 'odeme-bilgileri' ? (
                          <Link
                            prefetch={false}
                            href={`/siparis-tamamlandi?siparis=${encodeURIComponent(order.order_number)}&odeme=havale`}
                            className="mt-1 inline-flex min-h-[44px] items-center text-[14px] font-body text-accent-deep underline underline-offset-4 hover:text-ink transition-colors"
                          >
                            Ödeme bilgilerini aç
                          </Link>
                        ) : null}
                      </div>
                    ) : null}

                    {shippingLine ? (
                      <div className="mb-4 pb-4 border-b border-line/40">
                        <p className="text-[12px] uppercase tracking-[0.08em] text-muted font-body mb-1">
                          Teslimat adresi
                        </p>
                        <p className="text-[14px] font-body text-ink-soft leading-relaxed">
                          {shippingLine}
                        </p>
                      </div>
                    ) : null}

                    {order.status === 'shipped' && order.tracking_number ? (
                      <div className="mb-4 p-3 bg-bg/80 border border-line/50">
                        <p className="text-[12px] uppercase tracking-[0.08em] text-muted font-body mb-1">
                          Kargo takip
                        </p>
                        <p className="text-[15px] font-body text-ink font-medium tracking-wide">
                          {String(order.tracking_number)}
                        </p>
                        {/* Faz 10A: durum çizelgesi kargo takip sayfasında. */}
                        <Link
                          prefetch={false}
                          href={`/kargo-takip?no=${encodeURIComponent(order.order_number)}&kod=${encodeURIComponent(String(order.tracking_number))}`}
                          className="mt-2 inline-block text-[14px] font-body text-accent-deep underline underline-offset-4 hover:text-ink transition-colors"
                        >
                          Kargoyu takip et →
                        </Link>
                      </div>
                    ) : null}

                    <div className="mb-4">
                      <p className="text-[12px] uppercase tracking-[0.08em] text-muted font-body mb-2">
                        Ürünler
                      </p>
                      <ul className="space-y-1">
                        {lines.length === 0 ? (
                          <li className="text-[14px] font-body text-muted">Ürün satırı yok.</li>
                        ) : (
                          lines.map((item: any, i: number) => {
                            const sayfa = order.status === 'delivered' && !talep && sayfalar[item.productId ?? item.product_id]
                            return (
                              <li
                                key={i}
                                className="text-[14px] font-body text-ink-soft flex items-baseline justify-between gap-4"
                              >
                                <span>
                                  {item.name}
                                  {sayfa && (
                                    <Link
                                      prefetch={false}
                                      href={`/urun/${sayfa}#yorum`}
                                      className="ml-2 inline-block py-1 text-accent-deep underline underline-offset-4 transition-colors hover:text-ink"
                                    >
                                      Değerlendirin
                                    </Link>
                                  )}
                                </span>
                                <span className="shrink-0 text-muted">× {item.quantity}</span>
                              </li>
                            )
                          })
                        )}
                      </ul>
                    </div>

                    {talep ? (
                      <div className="mb-4 p-3 border border-line/60 bg-bg/30 space-y-1">
                        <p className="text-[12px] uppercase tracking-[0.08em] text-muted font-body">
                          {talep.tip === 'cancel' ? 'İptal talebiniz' : 'İade talebiniz'}
                        </p>
                        <p className="text-[14px] font-body font-medium text-ink">
                          {talepEtiketi(talep.tip, talep.durum)}
                        </p>
                        {talep.sonGun ? (
                          <p className="text-[14px] font-body leading-relaxed text-ink-soft">
                            Ürünü {talep.sonGun} tarihine kadar
                            {talep.kargoFirmasi ? ` ${talep.kargoFirmasi} ile` : ''} gönderebilirsiniz
                            {talep.iadeKodu ? `; iade kodunuz ${talep.iadeKodu}` : ''}. Ayrıntı e-postanızda.
                          </p>
                        ) : null}
                        <p suppressHydrationWarning className="text-[12px] font-body text-muted">
                          {new Date(talep.tarih).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul' })}
                        </p>
                      </div>
                    ) : null}
                    {ekran?.talep?.not ? (
                      <p className="mb-4 text-[14px] font-body leading-relaxed text-ink-soft">{ekran.talep.not}</p>
                    ) : null}
                    {ekran?.kupon ? <SonrakiSiparisKuponu {...ekran.kupon} className="mb-4" /> : null}

                    {flash ? (
                      <div
                        className={`mb-4 text-[14px] font-body px-3 py-2 border ${
                          flash.type === 'success'
                            ? 'bg-green-50 border-green-200 text-green-900'
                            : 'bg-red-50 border-red-200 text-red-900'
                        }`}
                      >
                        {flash.msg}
                      </div>
                    ) : null}

                    <div className="flex flex-col gap-3">
                      {showCancelBtn ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setOrderRequestOpenForm({ orderId: order.id, kind: 'cancel' })
                            setOrderRequestFormReason('')
                            setOrderRequestFlash((p) => {
                              const n = { ...p }
                              delete n[order.id]
                              return n
                            })
                          }}
                          className={btnOutline}
                        >
                          Sipariş İptal Talebi Oluştur
                        </button>
                      ) : null}
                      {showReturnBtn ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setOrderRequestOpenForm({ orderId: order.id, kind: 'return' })
                            setOrderRequestFormReason('')
                            setOrderRequestFlash((p) => {
                              const n = { ...p }
                              delete n[order.id]
                              return n
                            })
                          }}
                          className={btnOutline}
                        >
                          İade Talebi Oluştur
                        </button>
                      ) : null}
                    </div>

                    {formOpen ? (
                      <div className="mt-4 pt-4 border-t border-line/40 space-y-3">
                        <label className="block">
                          <span className="text-[13px] text-ink-soft font-body block mb-1.5">
                            Açıklama{' '}
                            <span className="normal-case tracking-normal text-muted">
                              (isteğe bağlı)
                            </span>
                          </span>
                          <textarea
                            className={`${inputClass} resize-none min-h-[88px]`}
                            value={orderRequestFormReason}
                            onChange={(e) => setOrderRequestFormReason(e.target.value)}
                            disabled={busy}
                            placeholder="Talebinizle ilgili kısa bir not ekleyebilirsiniz."
                            maxLength={4000}
                          />
                        </label>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => submitOrderRequest(order.id, formOpen)}
                            className={dugmeSinifi('primary', 'sm', 'px-5')}
                          >
                            {busy ? 'Gönderiliyor…' : 'Talebi Gönder'}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setOrderRequestOpenForm(null)
                              setOrderRequestFormReason('')
                            }}
                            className={btnOutline}
                          >
                            Vazgeç
                          </button>
                        </div>
                        <p className="font-body text-[13px] leading-relaxed text-ink-soft">
                          Bilgileriniz talebinizin yürütülmesi için işlenir:{' '}
                          <a href="/kvkk" className="text-accent-deep underline underline-offset-4 hover:text-ink">
                            KVKK Aydınlatma Metni
                          </a>
                        </p>
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'adresler' && <Adreslerim uyeId={user.id} />}
      {tab === 'fatura' && <FaturaBilgilerim uyeId={user.id} />}

      {/* ── Favoriler ── */}
      {tab === 'favoriler' && (
        <div>
          {favProducts?.length ? (
            <ProductGrid products={favProducts} />
          ) : (
            <p className="text-muted font-body text-[15px]">
              {wishlistItems.length === 0
                ? 'Henüz favoriye eklediğiniz ürün yok.'
                : favProducts === undefined
                ? 'Yükleniyor…'
                : favProducts === null
                ? 'Favorileriniz şu an yüklenemedi. Bağlantınızı kontrol edip sayfayı yenileyin.'
                : 'Favorilerinizdeki ürünler şu anda satışta değil.'}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
