'use client'

import { useEffect, useMemo, useRef } from 'react'
import Image from 'next/image'
import { kampanyaEtiketi } from '@/lib/campaignLabel'
import { vitrinFiyati } from '@/lib/campaigns/vitrinFiyat'
import { markaKategorisi } from '@/lib/catalog/categories'
import { secenekMetni } from '@/lib/catalog/secenek'
import { useVitrinIndirimi } from '@/components/store/KampanyaContext'
import { BOS_DURUM } from '@/lib/metin/bosDurum'
import { kaydirmaKilidi } from '@/lib/ui/kaydirmaKilidi'
import { useKatmanKlavyesi } from '@/hooks/useKatmanKlavyesi'
import { useOturumVar } from '@/hooks/useOturumVar'
import { X, Minus, Plus, Trash2, ShoppingBag, ShieldCheck, RotateCcw, Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatPrice } from '@/lib/utils'
import { azamiAdet, useCart } from '@/hooks/useCart'
import { dugmeSinifi } from '@/components/ui/Button'
import { FREE_SHIPPING_SHORT, tahminiTeslimEtiketi } from '@/lib/shipping'
import { GUVEN_METNI, odemeGuvenceKisa } from '@/lib/metin/guven'
import { GeriAlSatiri, useGeriAlinabilirKaldirma } from '@/components/store/SepetGeriAl'
import { kuponKodu } from '@/lib/campaigns/kuponKodu'
import { useOtomatikIndirim } from '@/hooks/useOtomatikIndirim'
import { SepetSorusu, WhatsappaGonder } from '@/components/store/SepetPaylasim'
import KatmanBaglantisi from '@/components/store/KatmanBaglantisi'
import EskiFiyat from '@/components/store/EskiFiyat'
import UyeTeklifiSatiri from '@/components/store/UyeTeklifiSatiri'
import { odemeYoluYaz } from '@/lib/analytics/odemeYolu'
import { indirimNotu } from '@/lib/sepet/indirimNotu'
import { beklerkenIndirim, beklerkenTeklif } from '@/lib/sepet/beklerken'
import { oku } from '@/lib/depo'
import { KUPON_ANAHTARI } from '@/lib/odeme/anahtarlar'
import { odakStili } from '@/lib/gorsel/vitrinOdagi'
import { kucukResim } from '@/lib/images'
import { useOdakBul } from '@/components/store/GorselContext'

interface CartDrawerProps {
  isOpen: boolean
  onClose: () => void
}

/**
 * Sepet çekmecesi.
 *
 * 22 Ara 2026'da yeniden kuruldu. Ölçüm: üç haftada 11 kişi sepete 21 ürün
 * ekledi, hiçbiri ödeme sayfasını açmadı. Bulunan sebepler ve karşılıkları:
 *  · Yeni eklenen ürün listenin sonunda ve ekran dışındaydı, "eklendi" sözü
 *    yoktu → en yeni üstte, altında tek satır onay.
 *  · Kartlarda yazan üyelik indirimi burada hiç geçmiyordu → tutarıyla yazılır
 *    (sunucudan, sepet özeti `uyeTeklifi`).
 *  · Alttaki sabit alan ekranın yarısını kaplıyordu → karar için gereken
 *    (toplam, indirim, düğme) sabit kalır; güven satırları ve paylaşım kayan
 *    alana indi.
 *  · Güven satırı yanıt gelince belirip düğmeleri 24 px kaydırıyordu → sabit
 *    yükseklik.
 *  · Dokununca çekmece kapanıp eski sayfa görünüyordu → ödeme sayfası gelene
 *    kadar açık kalır (KatmanBaglantisi).
 */
export default function CartDrawer({ isOpen, onClose }: CartDrawerProps) {
  // Faz 11B: panel açıkken arka sayfa kayıyordu (kilit hiç konmamıştı).
  useEffect(() => kaydirmaKilidi(isOpen), [isOpen])
  // Denetim: Escape kapatmıyordu; kapalıyken ekran DIŞINDAKİ düğmeler Tab
  // sırasındaydı (odak görünmez ögelere gidiyordu) — inert ile çözülüyor.
  const kapRef = useRef<HTMLDivElement>(null)
  useKatmanKlavyesi(isOpen, onClose, kapRef)
  const items = useCart((s) => s.items)
  const updateQuantity = useCart((s) => s.updateQuantity)
  const sonEkleme = useCart((s) => s.sonEkleme)
  const sonEklemeyiSil = useCart((s) => s.sonEklemeyiSil)
  // Onay satırı o açılışa aittir; simgeyle yeniden açılınca görünmez.
  useEffect(() => {
    if (!isOpen) sonEklemeyiSil()
  }, [isOpen, sonEklemeyiSil])
  // 24 Kas 2026: kaldırma geri alınabilir (components/store/SepetGeriAl).
  const { silinen, kaldir, geriAl } = useGeriAlinabilirKaldirma()
  // Faz 11A: fiyat gösterimi vitrin kampanyasından türer (tek kaynak).
  const odak = useOdakBul()
  const kampanyaIndirimi = useVitrinIndirimi()
  const oturum = useOturumVar()
  const subtotal = items.reduce((t, i) => t + i.product.display_price * i.quantity, 0)
  const adet = items.reduce((t, i) => t + i.quantity, 0)
  // İndirim artık ödeme adımını beklemeden burada görünüyor (Faz 15).
  // Kapalı çekmece özet istemez: her sayfa açılışında boşuna bir sunucu isteği
  // gidiyordu.
  // Sepet sayfasında girilen kod burada da geçerlidir; yoksa çekmece kodsuz tutarı
  // ve koddan kötü bir teklifi gösterip kodun silindiğini düşündürüyordu.
  const kod = useMemo(() => (isOpen ? kuponKodu(oku(KUPON_ANAHTARI)) : ''), [isOpen])
  const { ozet, indirim, havale, kartAcik, yuklendi, uyeTeklifi, esitlemeNotu, guncel, hata } = useOtomatikIndirim(
    items.map((i) => ({ productId: i.product.id, adet: Number(i.quantity) || 1 })),
    kod || null,
    null,
    { etkin: isOpen }
  )
  // Yeni tutar yolda: eski indirim oranıyla taşınır, toplam soluk durur.
  const bekliyor = isOpen && !guncel && !hata
  const indirimTutari = beklerkenIndirim(ozet.indirimToplami, ozet.araToplam, subtotal, guncel)
  // Ek havale/EFT indirimi (7 Kas 2026) — sunucudan; ürün kartında yok,
  // yalnız sepette ve ödeme adımında görünür (BB kararı).
  // 12 Kas 2026: kart açıkken toplam KART tutarıdır; havale indirimi yalnız
  // bilgi satırı olur ve ödeme adımında havale seçilince düşer. Kart
  // kapalıyken tek yol havale olduğu için indirim doğrudan düşer.
  const havaleTutari = beklerkenIndirim(havale?.tutar ?? 0, ozet.araToplam, subtotal, guncel)
  const havaleDusulen = kartAcik ? 0 : havaleTutari
  const indirimVar = Boolean(indirim) || havaleDusulen > 0
  const indirimliToplam = Math.max(0, subtotal - indirimTutari - havaleDusulen)
  // Tek indirim satırında toplam yinelenmez (lib/sepet/indirimNotu).
  const indirimNotuMetni = indirimNotu(
    {
      satirSayisi: ozet.uygulananlar.length + (havaleDusulen > 0 ? 1 : 0),
      toplam: indirimTutari + havaleDusulen,
      tavanUygulandi: ozet.tavanUygulandi,
    },
    formatPrice
  )
  const hasItems = items.length > 0
  // Faz 36: teslim süresi tarih olarak (panel her açıldığında yeniden hesap).
  const teslimEtiketi = useMemo(() => (isOpen ? tahminiTeslimEtiketi() : ''), [isOpen])

  return (
    <>
      {/* Overlay */}
      <div
        className={cn(
          'fixed inset-0 bg-ink/50 z-50 transition-opacity duration-300',
          isOpen ? 'opacity-100' : 'opacity-0 pointer-events-none'
        )}
        onClick={onClose}
      />

      {/* Drawer */}
      <div
        ref={kapRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sepet-basligi"
        aria-describedby={sonEkleme && !silinen ? 'sepet-durumu' : undefined}
        inert={!isOpen}
        aria-hidden={!isOpen}
        className={cn(
          'sepet-cekmecesi fixed top-0 right-0 h-full w-full max-w-md bg-bg z-50 flex flex-col motion-safe:duration-300',
          // Görünürlük yalnız KAPANIRKEN geçişlidir: açılırken de geçişli olunca ilk
          // karede "gizli" kalıyor, klavye odağı çekmeceye taşınamıyordu.
          isOpen
            ? 'visible translate-x-0 motion-safe:transition-transform'
            : 'invisible translate-x-full motion-safe:transition-[transform,visibility]'
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-1.5">
          {/* Başlık etiketi değil: çekmece her sayfanın HTML'inde H1'den önce geliyor. */}
          <p id="sepet-basligi" className="font-heading text-[20px] font-medium lining-nums text-ink">
            Sepetiniz{hasItems ? ` (${adet})` : ''}
          </p>
          <button
            onClick={onClose}
            className="-mr-3 flex h-11 w-11 items-center justify-center text-ink-soft transition-colors hover:text-ink"
            aria-label="Kapat"
          >
            <X size={22} strokeWidth={1.6} />
          </button>
        </div>
        <GeriAlSatiri silinen={silinen} onGeriAl={geriAl} className="mx-5 mt-3" />
        {sonEkleme && !silinen && (
          /* Pencerenin açıklamasıdır (aria-describedby): ekran okuyucu çekmeceye
             girerken okur. role=status burada güvenilmezdi; satır çekmeceyle aynı
             anda çiziliyor. */
          <p
            id="sepet-durumu"
            className="mx-5 mt-3 flex items-start gap-2 rounded-[4px] bg-surface-muted px-3 py-2 font-body text-[13px] leading-snug text-ink"
          >
            {sonEkleme.eklendi ? (
              <>
                <Check size={15} strokeWidth={2} className="mt-px shrink-0 text-accent-deep" aria-hidden />
                <span>{sonEkleme.ad} sepetinize eklendi.</span>
              </>
            ) : (
              <span>
                {sonEkleme.ad}: stokta {sonEkleme.stok} adet var, hepsi sepetinizde.
              </span>
            )}
          </p>
        )}
        {/* 22 Ara 2026: sepetten kendiliğinden çıkan ya da adedi azalan ürün
            yalnız ödeme adımında, formun altında söyleniyordu. */}
        {esitlemeNotu && (
          <p
            role="status"
            className="mx-5 mt-3 rounded-[4px] border border-line bg-surface px-3 py-2 font-body text-[13px] leading-snug text-ink"
          >
            {esitlemeNotu}
          </p>
        )}

        {hasItems ? (
          <>
            {/* Ürünler — en son eklenen üstte */}
            <div className="sepet-listesi flex-1 overflow-y-auto overscroll-contain px-5 pt-4">
              <ul className="space-y-4">
                {[...items].reverse().map((item) => {
                  const imageUrl = item.product.display_images?.[0] || '/placeholder-product.jpg'
                  const f = vitrinFiyati(item.product.display_price, kampanyaIndirimi)
                  const doldu = item.quantity >= azamiAdet(item.product)
                  return (
                    <li key={item.product.id} className="flex gap-4 border-b border-line/50 pb-4">
                      {/* Faz 35: görsel ve ad ürün sayfasına gider (BB: "sepetteki
                          ürüne tıklayınca ürünün içine girmiyor"). */}
                      <KatmanBaglantisi
                        href={`/urun/${item.product.slug}`}
                        kapat={onClose}
                        className="relative block h-24 w-20 shrink-0 overflow-hidden bg-surface-muted"
                        aria-label={item.product.display_title}
                      >
                        <Image
                          {...kucukResim(imageUrl, 256)}
                          alt={item.product.display_title}
                          fill
                          className="object-cover"
                          style={odakStili(odak(imageUrl))}
                          sizes="80px"
                        />
                      </KatmanBaglantisi>
                      <div className="min-w-0 flex-1">
                        <h3 className="line-clamp-2 font-body text-[14px] font-medium leading-snug text-ink">
                          <KatmanBaglantisi
                            href={`/urun/${item.product.slug}`}
                            kapat={onClose}
                            className="transition-colors hover:text-accent-deep"
                          >
                            {item.product.display_title}
                          </KatmanBaglantisi>
                        </h3>
                        <p className="mt-0.5 font-body text-[12px] text-muted">
                          {[markaKategorisi(item.product.trendyol_category), secenekMetni(item.product)]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                        {/* Faz 11A: satır liste fiyatını gösteriyordu; ürün
                            sayfasında indirimli, burada tam fiyat çıkıyordu. */}
                        <p className="mt-1 font-body text-[14px]">
                          <span className="font-semibold text-ink">{formatPrice(f.gosterilen)}</span>
                          {f.ustuCizili != null && (
                            <EskiFiyat tutar={f.ustuCizili} className="ml-2 text-[12px] text-muted" />
                          )}
                        </p>
                        {/* 24 Kas 2026: adet düğmeleri 28 → 44 px, kaldır 14 → 44 px;
                            son adette eksi de geri alınabilir kaldırmadır. */}
                        <div className="mt-1.5 flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div className="flex items-center rounded-[4px] border border-line-strong">
                              <button
                                onClick={() =>
                                  item.quantity <= 1
                                    ? kaldir(item.product, item.quantity)
                                    : updateQuantity(item.product.id, item.quantity - 1)
                                }
                                className="flex h-11 w-11 items-center justify-center text-ink transition-colors hover:text-accent-deep"
                                aria-label={`${item.product.display_title}: adedi azalt`}
                              >
                                <Minus size={15} />
                              </button>
                              <span className="w-7 text-center font-body text-[14px] tabular-nums" aria-live="polite">
                                {item.quantity}
                              </span>
                              <button
                                onClick={() => updateQuantity(item.product.id, item.quantity + 1)}
                                disabled={doldu}
                                className="flex h-11 w-11 items-center justify-center text-ink transition-colors hover:text-accent-deep disabled:text-line-strong"
                                aria-label={`${item.product.display_title}: adedi artır`}
                              >
                                <Plus size={15} />
                              </button>
                            </div>
                            {doldu && (
                              <span className="font-body text-[12px] leading-tight text-muted">
                                Stokta {azamiAdet(item.product)} adet
                              </span>
                            )}
                          </div>
                          <button
                            onClick={() => kaldir(item.product, item.quantity)}
                            className="-mr-3 flex h-11 w-11 items-center justify-center text-muted transition-colors hover:text-ink"
                            aria-label={`${item.product.display_title} — sepetten kaldır`}
                          >
                            <Trash2 size={18} strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
              {/* 24 Kas 2026 tasarım denetimi: burada Trendyol puanı ve 10 px'lik
                  üç parça vardı; müşterinin bu noktadaki sorusu "nasıl
                  ödeyeceğim, güvenli mi?" idi ve yanıtı yoktu. Puan ana sayfa,
                  ürün sayfası ve ödeme adımında duruyor. Metinler tek
                  kaynaktan (lib/metin/guven); kart durumu sunucudan. */}
              <ul className="space-y-1.5 pt-4 font-body text-[13px] text-ink-soft">
                <li className={cn('flex items-center gap-2', !yuklendi && 'invisible')}>
                  <ShieldCheck size={15} strokeWidth={1.5} className="shrink-0 text-accent-deep" aria-hidden />
                  {odemeGuvenceKisa(yuklendi ? kartAcik : true)}
                </li>
                <li className="flex items-center gap-2">
                  <RotateCcw size={15} strokeWidth={1.5} className="shrink-0 text-accent-deep" aria-hidden />
                  {GUVEN_METNI.iade} · {GUVEN_METNI.hediye}
                </li>
              </ul>
              <div className="mb-2 flex flex-col items-start">
                <SepetSorusu />
                <WhatsappaGonder />
              </div>
            </div>

            {/* Karar alanı — yalnız toplam, indirim ve düğme sabit durur */}
            <div className="border-t border-line bg-bg px-5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-3">
              {/* Faz 36: teslim TARİHİ. Ölçülen kusur: ödeme kararının verildiği
                  bu panelde "ne zaman gelir" sorusunun cevabı yoktu. */}
              <p className="font-body text-[13px] text-ink-soft">
                {FREE_SHIPPING_SHORT}
                {/* Tarih ortasından bölünmez: "24–" ⏎ "31 Aralık" oluyordu. */}
                {teslimEtiketi && (
                  <>
                    {' '}
                    <span className="whitespace-nowrap">· Tahmini teslim {teslimEtiketi}</span>
                  </>
                )}
              </p>

              <div className="mt-2 space-y-1" aria-live="polite" aria-atomic="true">
                <div className="flex items-baseline justify-between">
                  <span className={`font-body ${indirimVar ? 'text-[14px] text-ink-soft' : 'text-[15px] font-medium text-ink'}`}>
                    {indirimVar ? 'Ara toplam' : 'Toplam'}
                  </span>
                  <span
                    aria-busy={bekliyor && !indirimVar}
                    className={cn(
                      'font-body',
                      indirimVar ? 'text-[14px] text-muted line-through' : 'text-[20px] font-semibold text-ink',
                      bekliyor && !indirimVar && 'opacity-50'
                    )}
                  >
                    {formatPrice(subtotal)}
                  </span>
                </div>

                {indirimVar && (
                  <>
                    {ozet.uygulananlar.map((u) => (
                      <div key={u.kampanyaId} className="flex items-baseline justify-between">
                        <span className="font-body text-[14px] text-ink-soft">{kampanyaEtiketi(u.ad)}</span>
                        <span className="font-body text-[14px] text-accent-deep">
                          −{formatPrice(beklerkenIndirim(u.tutar, ozet.araToplam, subtotal, guncel))}
                        </span>
                      </div>
                    ))}
                    {havale && havaleDusulen > 0 && (
                      <div className="flex items-baseline justify-between">
                        <span className="font-body text-[14px] text-ink-soft">Havale/EFT indirimi (%{havale.oran})</span>
                        <span className="font-body text-[14px] text-accent-deep">−{formatPrice(havaleDusulen)}</span>
                      </div>
                    )}
                    <div className="flex items-baseline justify-between">
                      <span className="font-body text-[15px] font-medium text-ink">Toplam</span>
                      <span aria-busy={bekliyor} className={cn('font-body text-[20px] font-semibold text-ink', bekliyor && 'opacity-50')}>
                        {formatPrice(indirimliToplam)}
                      </span>
                    </div>
                    {indirimNotuMetni && <p className="font-body text-[12px] text-ink-soft">{indirimNotuMetni}</p>}
                  </>
                )}
                {/* Kart açıkken havale indirimi toplamdan düşmez; müşteri
                    ödeme adımında seçebileceğini burada görür. */}
                {kartAcik && havale && havaleTutari > 0 && (
                  <p className="font-body text-[13px] text-ink-soft">
                    Havale/EFT ile öderseniz ek %{havale.oran} indirimle{' '}
                    <span className="font-medium text-ink">
                      {formatPrice(Math.max(0, indirimliToplam - havaleTutari))}
                    </span>
                  </p>
                )}
              </div>

              <UyeTeklifiSatiri
                teklif={beklerkenTeklif(uyeTeklifi, ozet.araToplam, subtotal, guncel)}
                yuklendi={yuklendi}
                className={cn('mt-2', bekliyor && 'opacity-50')}
              />

              <KatmanBaglantisi
                href="/odeme"
                kapat={onClose}
                onClick={() => odemeYoluYaz('cekmece')}
                beklerken="Ödeme sayfası açılıyor…"
                className="basis mt-3 flex min-h-[52px] w-full items-center justify-center rounded-[4px] border border-ink bg-ink text-center font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-white hover:border-accent-deep hover:bg-accent-deep"
              >
                Ödemeye geç
              </KatmanBaglantisi>
              <div className="flex items-center justify-between font-body text-[13px]">
                <button
                  onClick={onClose}
                  className="min-h-[44px] text-ink underline underline-offset-4 transition-colors hover:text-accent-deep"
                >
                  Alışverişe devam et
                </button>
                {!oturum && <span className="text-muted">Üyelik zorunlu değil</span>}
              </div>
            </div>
          </>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center px-6">
            <ShoppingBag size={48} className="mb-4 text-line" />
            <p className="font-body text-[14px] text-ink-soft">{BOS_DURUM.sepet.baslik}</p>
            <KatmanBaglantisi href="/urunler" kapat={onClose} className={dugmeSinifi('outline', 'md', 'mt-6')}>
              Alışverişe başla
            </KatmanBaglantisi>
          </div>
        )}
      </div>
    </>
  )
}
