'use client'

import Image from 'next/image'
import { kampanyaEtiketi } from '@/lib/campaignLabel'
import { vitrinFiyati } from '@/lib/campaigns/vitrinFiyat'
import AramaKisayollari from '@/components/store/AramaKisayollari'
import { useVitrinIndirimi } from '@/components/store/KampanyaContext'
import { BOS_DURUM } from '@/lib/metin/bosDurum'
import Link from 'next/link'
import { useSyncExternalStore } from 'react'
import { Minus, Plus, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react'
import { cn, formatPrice } from '@/lib/utils'
import { azamiAdet, useCart } from '@/hooks/useCart'
import { useKlavyeAcik } from '@/hooks/useKlavyeAcik'
import { secenekMetni } from '@/lib/catalog/secenek'
import { FREE_SHIPPING_LABEL, SHIPPING_LINE_LABEL, shippingCostFor, tahminiTeslimEtiketi } from '@/lib/shipping'
import { useOtomatikIndirim } from '@/hooks/useOtomatikIndirim'
import KuponKutusu, { useKuponKodu } from '@/components/store/KuponKutusu'
import { PaylasilanSepet, SepetiPaylasDugmesi, WhatsappaGonder } from '@/components/store/SepetPaylasim'
import OdemeyeGecYazisi from '@/components/store/OdemeyeGecYazisi'
import UyeTeklifiSatiri from '@/components/store/UyeTeklifiSatiri'
import EskiFiyat from '@/components/store/EskiFiyat'
import { odakStili } from '@/lib/gorsel/vitrinOdagi'
import { kucukResim } from '@/lib/images'
import { useOdakBul } from '@/components/store/GorselContext'
import { GeriAlSatiri, useGeriAlinabilirKaldirma } from '@/components/store/SepetGeriAl'
import { GUVEN_METNI, odemeGuvenceKisa } from '@/lib/metin/guven'
import { indirimNotu } from '@/lib/sepet/indirimNotu'
import { beklerkenIndirim, beklerkenTeklif } from '@/lib/sepet/beklerken'
import { odemeYoluYaz } from '@/lib/analytics/odemeYolu'

// Sepet localStorage'da tutuluyor; ilk sunucu çıktısıyla uyumsuzluk olmasın diye
// içerik yalnızca hidrasyondan sonra basılır.
const subscribeNoop = () => () => {}

/**
 * Sepet sayfası. 22 Ara 2026: çekmeceyle aynı kurallar — fiyat yalnız
 * `display_price`, adet stoğu aşmaz, sepette bir şey değiştiyse sebebi yazar,
 * misafire üyelik indirimi tutarıyla söylenir. Telefonda toplam ve düğme altta
 * sabit: eskiden düğme ilk ekranın 500–900 px altındaydı.
 */
export default function CartPageClient() {
  const hydrated = useSyncExternalStore(subscribeNoop, () => true, () => false)
  const items = useCart((s) => s.items)
  const updateQuantity = useCart((s) => s.updateQuantity)
  const { silinen, kaldir, geriAl } = useGeriAlinabilirKaldirma()

  const subtotal = items.reduce((t, i) => t + i.product.display_price * i.quantity, 0)
  const adet = items.reduce((t, i) => t + i.quantity, 0)
  const shipping = shippingCostFor(subtotal)
  // Kampanya indirimi ödeme adımını beklemeden burada da görünür (Faz 15).
  // Kupon artık SEPETTE de girilebiliyor (Faz 25); kod ödeme adımına taşınır.
  const [kod, setKod] = useKuponKodu()
  const odak = useOdakBul()
  const kampanyaIndirimi = useVitrinIndirimi()
  const klavye = useKlavyeAcik()
  const {
    ozet,
    indirim,
    kodHatasi,
    kuponBilgiMi,
    kuponUygulandi,
    kodBitti,
    ilkSiparisMetni,
    havale,
    kartAcik,
    yuklendi,
    uyeTeklifi,
    esitlemeNotu,
    guncel,
    hata,
  } = useOtomatikIndirim(
    items.map((i) => ({ productId: i.product.id, adet: Number(i.quantity) || 1 })),
    kod || null
  )
  // Yeni tutar yolda: eski indirim oranıyla taşınır, toplam soluk durur.
  const bekliyor = !guncel && !hata
  const indirimTutari = beklerkenIndirim(ozet.indirimToplami, ozet.araToplam, subtotal, guncel)
  // 12 Kas 2026: kart açıkken toplam KART tutarıdır; havale indirimi bilgi
  // satırı olur ve ödeme adımında havale seçilince düşer. Kart kapalıyken
  // tek yol havale olduğu için doğrudan düşer (7 Kas düzeni).
  const havaleTutari = beklerkenIndirim(havale?.tutar ?? 0, ozet.araToplam, subtotal, guncel)
  const havaleDusulen = kartAcik ? 0 : havaleTutari
  const sepetToplami = Math.max(0, subtotal - indirimTutari - havaleDusulen) + shipping
  // Tek indirim satırında toplam yinelenmez (lib/sepet/indirimNotu).
  const indirimNotuMetni = indirimNotu(
    {
      satirSayisi: ozet.uygulananlar.length + (havaleDusulen > 0 ? 1 : 0),
      toplam: indirimTutari + havaleDusulen,
      tavanUygulandi: ozet.tavanUygulandi,
    },
    formatPrice
  )
  const hasItems = hydrated && items.length > 0
  // Teslim süresi tarih olarak; tarayıcının gününe bağlı, sunucu çiziminde boş.
  const teslimEtiketi = hydrated ? tahminiTeslimEtiketi() : ''

  return (
    // Denetim (Faz 11D): sepet durumu istemcide (localStorage) şekillendiği
    // için boş-durum bloğu hidrasyon SONRASI büyüyüp footer'ı itiyordu
    // (CLS 0.058). Asgari yükseklik yeri baştan tutar; 22 Ara 2026'da bir tam
    // ekrana çıkarıldı (480 px'te alt bilgi hâlâ ilk ekrandaydı, CLS 0.076).
    <div className="min-h-screen max-w-[1400px] mx-auto px-4 lg:px-8 py-6 lg:py-16">
      <header className="mb-4 border-b border-line pb-3 lg:mb-10 lg:pb-5">
        <h1 className="font-heading text-[30px] lg:text-[44px] font-medium lining-nums text-ink">
          Sepetiniz{hasItems ? ` (${adet})` : ''}
        </h1>
      </header>

      {/* Faz 35: paylaşılan sepet bağlantısıyla gelindiyse. */}
      <PaylasilanSepet />

      <GeriAlSatiri silinen={silinen} onGeriAl={geriAl} className="mb-5" />
      {esitlemeNotu && (
        <p role="status" className="mb-5 rounded-[4px] border border-line bg-surface px-3 py-2 font-body text-[13px] leading-snug text-ink">
          {esitlemeNotu}
        </p>
      )}

      {!hydrated ? (
        <p className="text-muted font-body text-sm">Sepet yükleniyor…</p>
      ) : !hasItems ? (
        <div>
          <p className="mb-6 max-w-[52ch] font-body text-[15px] leading-relaxed text-ink-soft">
            {BOS_DURUM.sepet.baslik}. {BOS_DURUM.sepet.metin} {FREE_SHIPPING_LABEL}.
          </p>
          <Link
            prefetch={false}
            href="/urunler"
            className="inline-flex min-h-[52px] items-center rounded-[4px] bg-ink px-8 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white transition-colors hover:bg-accent-deep"
          >
            Tüm ürünleri görün
          </Link>
          <div className="mt-10">
            <AramaKisayollari />
          </div>
        </div>
      ) : (
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-12">
          {/* Ürünler */}
          <ul className="flex-1 space-y-4">
            {items.map(({ product, quantity }) => {
              const f = vitrinFiyati(product.display_price, kampanyaIndirimi)
              const azami = azamiAdet(product)
              return (
                <li key={product.id} className="flex gap-4 border-b border-line pb-4">
                  <Link prefetch={false} href={`/urun/${product.slug}`} className="relative w-24 aspect-[4/5] rounded-[4px] bg-surface-muted shrink-0 overflow-hidden">
                    {product.display_images?.[0] && (
                      <Image
                        {...kucukResim(product.display_images[0], 256)}
                        alt={product.display_title}
                        fill
                        className="object-cover"
                        style={odakStili(odak(product.display_images[0]))}
                        sizes="96px"
                      />
                    )}
                  </Link>

                  <div className="flex-1 min-w-0">
                    <Link
                      prefetch={false}
                      href={`/urun/${product.slug}`}
                      className="font-body text-[15px] font-medium text-ink hover:text-accent-deep transition-colors block leading-snug"
                    >
                      {product.display_title}
                    </Link>
                    {secenekMetni(product) && (
                      <p className="mt-0.5 font-body text-[13px] text-ink-soft">{secenekMetni(product)}</p>
                    )}
                    {/* Satır tutarı; birim fiyat yalnız adet birden fazlaysa yazar. */}
                    <p className="mt-1.5 font-body text-[13px] text-muted">
                      <span className="price text-[15px] text-ink">{formatPrice(f.gosterilen * quantity)}</span>
                      {f.ustuCizili != null && (
                        <EskiFiyat tutar={f.ustuCizili * quantity} className="ml-2 text-[12px]" />
                      )}
                      {quantity > 1 && <span className="ml-2">({quantity} × {formatPrice(f.gosterilen)})</span>}
                    </p>

                    {/* 24 Kas 2026: adet 26 → 44 px, kaldır 16 → 44 px; kaldırma geri alınabilir. */}
                    <div className="mt-2 flex items-center gap-2">
                      <div className="flex items-center rounded-[4px] border border-line-strong">
                        <button
                          onClick={() =>
                            quantity <= 1 ? kaldir(product, quantity) : updateQuantity(product.id, quantity - 1)
                          }
                          className="flex h-11 w-11 items-center justify-center text-ink transition-colors hover:text-accent-deep"
                          aria-label={`${product.display_title}: adedi azalt`}
                        >
                          <Minus size={15} />
                        </button>
                        <span className="w-7 text-center font-body text-[14px] tabular-nums" aria-live="polite">{quantity}</span>
                        <button
                          onClick={() => updateQuantity(product.id, quantity + 1)}
                          disabled={quantity >= azami}
                          className="flex h-11 w-11 items-center justify-center text-ink transition-colors hover:text-accent-deep disabled:text-line-strong"
                          aria-label={`${product.display_title}: adedi artır`}
                        >
                          <Plus size={15} />
                        </button>
                      </div>
                      {quantity >= azami && (
                        <span className="font-body text-[12px] leading-tight text-muted">Stokta {azami} adet</span>
                      )}

                      <button
                        onClick={() => kaldir(product, quantity)}
                        className="ml-auto flex h-11 w-11 items-center justify-center text-muted transition-colors hover:text-ink"
                        aria-label={`${product.display_title} — sepetten kaldır`}
                      >
                        <Trash2 size={18} strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>

          {/* Özet */}
          <aside className="w-full lg:w-80 shrink-0">
            <div className="bg-surface border border-line rounded-[4px] p-5 lg:p-6 space-y-3 lg:sticky lg:top-28">
              <div className="flex justify-between text-[14px] font-body text-ink-soft">
                <span>Ara toplam</span>
                <span>{formatPrice(subtotal)}</span>
              </div>
              {ozet.uygulananlar.map((u) => (
                <div key={u.kampanyaId} className="flex justify-between gap-4 text-[14px] font-body text-accent-deep">
                  <span>{kampanyaEtiketi(u.ad)}</span>
                  <span className="shrink-0">−{formatPrice(beklerkenIndirim(u.tutar, ozet.araToplam, subtotal, guncel))}</span>
                </div>
              ))}
              {havale && havaleDusulen > 0 && (
                <div className="flex justify-between gap-4 text-[14px] font-body text-accent-deep">
                  <span>Havale/EFT indirimi (%{havale.oran})</span>
                  <span className="shrink-0">−{formatPrice(havaleDusulen)}</span>
                </div>
              )}
              <div className="flex justify-between text-[14px] font-body text-ink-soft">
                <span>Kargo</span>
                <span>{shipping === 0 ? SHIPPING_LINE_LABEL : formatPrice(shipping)}</span>
              </div>
              <div className="flex justify-between text-[14px] font-body text-ink-soft">
                <span>Tahmini teslim</span>
                <span>{teslimEtiketi}</span>
              </div>
              <div className="flex items-baseline justify-between border-t border-line pt-3 font-body text-ink">
                <span className="text-[15px] font-medium">Toplam (KDV dahil)</span>
                <span className={cn('price text-[20px]', bekliyor && 'opacity-50')} aria-live="polite" aria-busy={bekliyor}>
                  {formatPrice(sepetToplami)}
                </span>
              </div>
              {indirimNotuMetni && (
                <p className="text-[12px] font-body text-ink-soft">{indirimNotuMetni}</p>
              )}
              {/* Kart açıkken havale indirimi toplamdan düşmez; müşteri
                  ödeme adımında seçebileceğini burada görür. */}
              {kartAcik && havale && havaleTutari > 0 && (
                <p className="text-[13px] font-body text-ink-soft">
                  Havale/EFT ile öderseniz ek %{havale.oran} indirimle{' '}
                  <span className="font-medium text-ink">{formatPrice(Math.max(0, sepetToplami - havaleTutari))}</span>
                </p>
              )}
              {ozet.yaklasanlar.length > 0 && (
                <p className="text-[12px] font-body text-accent-deep">
                  {formatPrice(ozet.yaklasanlar[0].kalanTutar)} daha ekleyin,{' '}
                  {ozet.yaklasanlar[0].oran
                    ? `%${Math.round(ozet.yaklasanlar[0].oran)} kazanın`
                    : `${kampanyaEtiketi(ozet.yaklasanlar[0].ad)} kampanyasından yararlanın`}
                </p>
              )}

              <UyeTeklifiSatiri
                teklif={beklerkenTeklif(uyeTeklifi, ozet.araToplam, subtotal, guncel)}
                yuklendi={yuklendi}
                className={bekliyor ? 'opacity-50' : ''}
              />

              {/* Telefonda bu düğmenin yerini alttaki sabit çubuk tutar. */}
              <Link
                prefetch={false}
                href="/odeme"
                onClick={() => odemeYoluYaz('sepet')}
                className="basis hidden min-h-[52px] w-full items-center justify-center rounded-[4px] border border-ink bg-ink text-center font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:border-accent-deep hover:bg-accent-deep lg:flex"
              >
                <OdemeyeGecYazisi />
              </Link>

              <div className="border-t border-line pt-2">
                <KuponKutusu
                  kod={kod}
                  onKod={setKod}
                  mesaj={kodHatasi}
                  bilgiTonu={kuponBilgiMi}
                  kodBitti={kodBitti}
                  uygulanan={
                    // Kuponun kazanıp kazanmadığını SUNUCU söyler; ekranda
                    // ada bakarak tahmin etmek NB30'u kupon sanmaya yol açardı.
                    kuponUygulandi && indirim
                      ? { ad: kampanyaEtiketi(indirim.ad), tutar: formatPrice(indirimTutari) }
                      : null
                  }
                />
                {/* İlk sipariş kuponu hatırlatması (Faz 19). Sunucu yalnız
                    otomatik bir vitrin kampanyası YOKKEN dolduruyor; ikisi
                    hiç çakışmaz. */}
                {ilkSiparisMetni && !kod && (
                  <p className="font-body text-[13px] text-ink-soft">{ilkSiparisMetni}</p>
                )}
              </div>
              {/* 24 Kas 2026: ödemenin nasıl alındığı ödeme adımından ÖNCE de yazar
                  (lib/metin/guven; kart durumu sunucudan). Eskiden burada
                  Trendyol puanı vardı. */}
              <ul className="space-y-1.5 border-t border-line pt-3 font-body text-[13px] text-ink-soft">
                <li className={cn('flex items-center gap-2', !yuklendi && 'invisible')}>
                  <ShieldCheck size={15} strokeWidth={1.5} className="shrink-0 text-accent-deep" aria-hidden />
                  {odemeGuvenceKisa(yuklendi ? kartAcik : true)}
                </li>
                <li className="flex items-center gap-2">
                  <RotateCcw size={15} strokeWidth={1.5} className="shrink-0 text-accent-deep" aria-hidden />
                  {GUVEN_METNI.iade} · {GUVEN_METNI.hediye}
                </li>
              </ul>
              <div className="flex flex-col items-start border-t border-line pt-1">
                <WhatsappaGonder />
                <SepetiPaylasDugmesi />
                <Link
                  prefetch={false}
                  href="/urunler"
                  className="flex min-h-[44px] items-center font-body text-[13px] text-ink underline underline-offset-4 transition-colors hover:text-accent-deep"
                >
                  Alışverişe devam et
                </Link>
              </div>
            </div>
          </aside>

          <div
            className="sticky-buy fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 backdrop-blur-sm lg:hidden"
            data-show={klavye ? 'false' : 'true'}
          >
            <div className="flex items-center gap-4 px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
              <p className="shrink-0 font-body">
                <span className="block text-[12px] text-muted">Toplam</span>
                <span className={cn('price block text-[18px] leading-tight text-ink', bekliyor && 'opacity-50')} aria-busy={bekliyor}>
                  {formatPrice(sepetToplami)}
                </span>
              </p>
              <Link
                prefetch={false}
                href="/odeme"
                onClick={() => odemeYoluYaz('sepet')}
                tabIndex={klavye ? -1 : 0}
                className="basis flex min-h-[48px] flex-1 items-center justify-center rounded-[4px] border border-ink bg-ink font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white"
              >
                <OdemeyeGecYazisi kisa />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
