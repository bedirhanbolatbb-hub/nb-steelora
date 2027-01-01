'use client'

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronDown } from 'lucide-react'
import Input, { AlanEtiketi, AlanNotu, alanSinifi } from '@/components/ui/Input'
import { dugmeSinifi } from '@/components/ui/Button'
import AramaKisayollari from '@/components/store/AramaKisayollari'
import CheckoutSteps from '@/components/store/CheckoutSteps'
import IlIlceSecici from '@/components/store/IlIlceSecici'
import KuponKutusu, { useKuponKodu } from '@/components/store/KuponKutusu'
import OdemeOzeti from '@/components/store/odeme/OdemeOzeti'
import OdemeUyelik from '@/components/store/odeme/OdemeUyelik'
import { BaglamliSaticiPuaniSatiri } from '@/components/store/SaticiPuaniContext'
import { useUyelikTesviki } from '@/components/store/UyelikTesvikContext'
import { useCart } from '@/hooks/useCart'
import { useOtomatikIndirim } from '@/hooks/useOtomatikIndirim'
import { useOturumVar } from '@/hooks/useOturumVar'
import { izle } from '@/lib/analytics/izle'
import { odemeYoluOku } from '@/lib/analytics/odemeYolu'
import { kampanyaEtiketi } from '@/lib/campaignLabel'
import { ILETISIM_EPOSTASI, WHATSAPP_DISPLAY, WHATSAPP_NUMBER, WHATSAPP_URL } from '@/lib/contact'
import { TRENDYOL_MAGAZA_URL } from '@/lib/kanallar'
import { CAYMA_SURESI_GUN, SOZLESME_SURUMU, SOZLESME_YOLLARI } from '@/lib/legal/sozlesme'
import { kartDenemesiOku, kartDenemesiYaz } from '@/lib/odeme/anahtarlar'
import {
  ALAN_SIRASI,
  cepTelefonu,
  epostaOnerisi,
  formHatalari,
  type OdemeAlani,
  type OdemeFormu,
} from '@/lib/odeme/dogrulama'
import { taslakOku, taslakSil, taslakYaz } from '@/lib/odeme/formTaslagi'
import { uyeBilgileri } from '@/lib/odeme/uyeBilgileri'
import { indirimNotu } from '@/lib/sepet/indirimNotu'
import { shippingCostFor } from '@/lib/shipping'
import { toslaOdemeSayfasiMi } from '@/lib/tosla/ortak'
import { formatPrice } from '@/lib/utils'

const aboneYok = () => () => {}

const BOS_FORM: OdemeFormu = { adSoyad: '', email: '', phone: '', city: '', district: '', address: '' }
const BOS_FATURA = { firma: '', vergiDairesi: '', vergiNo: '' }

/** Hatalı alana odaklanmak için; `odeme-` önekiyle sayfada tekil. */
const alanKimligi = (alan: OdemeAlani) => `odeme-${alan}`

const ALAN_ADLARI: Record<OdemeAlani, string> = {
  adSoyad: 'ad soyad',
  email: 'e-posta',
  phone: 'telefon',
  city: 'il',
  district: 'ilçe',
  address: 'adres',
  firma: 'firma unvanı',
  vergiDairesi: 'vergi dairesi',
  vergiNo: 'vergi numarası',
  sozlesme: 'sözleşme onayı',
}

type Yontem = 'kart' | 'havale'
type HavaleBilgisi = { hazir: boolean; banka?: string; alici?: string; iban?: string; kartNotu?: string }

/** 32 haneli rastgele numara: aynı siparişin iki kez açılmasını önler. */
const yeniIstekNo = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')

const KART_LOGOLARI = [
  { src: '/badges/visa.png', ad: 'Visa', en: 332, boy: 109, sinif: 'h-[10px]' },
  { src: '/badges/mastercard.svg', ad: 'Mastercard', en: 152, boy: 108, sinif: 'h-[20px]' },
  { src: '/badges/troy.svg', ad: 'Troy', en: 298, boy: 137, sinif: 'h-[13px]' },
]

/**
 * Ödeme sayfası — tek sayfa: teslimat, ödeme yöntemi, özet, onay.
 *
 * 22 Ara 2026'da yeniden kuruldu (denetim S2, S3, S12). Değişmeyen ilkeler:
 * tutarı yalnız sunucu hesaplar (hooks/useOtomatikIndirim → lib/campaigns/
 * sepetOzeti), sipariş uçları aynı hesabı yeniden yapar, kart bilgisi bu sayfaya
 * hiç girilmez, sözleşme onayı her siparişte yeniden verilir.
 */
export default function OdemePage() {
  // Sepet tarayıcıda durur; sunucu çiziminde ve hidrasyonda "boş" görünür. Bayrak
  // olmadan sayfa her açılışta bir an "Sepetiniz boş" diyordu.
  const hazir = useSyncExternalStore(aboneYok, () => true, () => false)
  const items = useCart((s) => s.items)
  const clearCart = useCart((s) => s.clearCart)
  const router = useRouter()
  const tesvik = useUyelikTesviki()

  // ── Form ve taslağı ─────────────────────────────────────────────────────
  const [form, setForm] = useState<OdemeFormu>(BOS_FORM)
  const [hediyeNotu, setHediyeNotu] = useState('')
  const [notAcik, setNotAcik] = useState(false)
  /**
   * Kurumsal fatura (Faz 28): vergi bilgisi yalnız isteyene sorulur; şahıs
   * faturasında kimlik numarası istenmez.
   */
  const [kurumsal, setKurumsal] = useState(false)
  const [fatura, setFatura] = useState(BOS_FATURA)
  /**
   * Mesafeli satış onayı (Faz 19, Mesafeli Sözleşmeler Yönetmeliği m.5/m.6).
   * Taslağa yazılmaz; sunucu da ayrıca doğrular.
   */
  const [sozlesmeOnay, setSozlesmeOnay] = useState(false)
  const [siparisAlindi, setSiparisAlindi] = useState(false)

  /** Son gönderilen içerik ve istek numarası: aynı içerik ikinci sipariş açmaz. */
  const sonIstek = useRef<{ govde: string; no: string } | null>(null)
  const taslakOkundu = useRef(false)
  /** Bu sekmede form zaten dolduruldu: kurumsal fatura seçimi müşterinindir. */
  const taslakVardi = useRef(false)
  useEffect(() => {
    const t = taslakOku()
    if (t) {
      // Yalnız ad yazılmış taslak fatura seçimi sayılmaz: giriş yapan kurumsal
      // üyenin kutusu işaretlenmiyor, vergi bilgisi siparişe geçmiyordu.
      taslakVardi.current = Object.values(t.fatura).some(Boolean)
      sonIstek.current = t.istek ?? null
      setForm(t.form)
      setHediyeNotu(t.hediyeNotu)
      setKurumsal(t.kurumsal)
      setFatura(t.fatura)
    }
    taslakOkundu.current = true
  }, [])
  useEffect(() => {
    if (!taslakOkundu.current || siparisAlindi) return
    const bos = !Object.values(form).some(Boolean) && !hediyeNotu && !kurumsal
    const zaman = setTimeout(() => {
      if (bos) taslakSil()
      else taslakYaz({ form, hediyeNotu, kurumsal, fatura, istek: sonIstek.current })
    }, 300)
    return () => clearTimeout(zaman)
  }, [form, hediyeNotu, kurumsal, fatura, siparisAlindi])

  // ── Üyelik ──────────────────────────────────────────────────────────────
  const oturumVar = useOturumVar()
  const [uye, setUye] = useState<{ id: string; email: string } | null>(null)
  /** Oturum çerezi var ama geçersizse kişi misafirdir. */
  const [oturumGecersiz, setOturumGecersiz] = useState(false)
  const [uyelikSonucu, setUyelikSonucu] = useState<'acildi' | 'giris' | null>(null)
  const misafir = !oturumVar || oturumGecersiz

  useEffect(() => {
    if (!oturumVar) return
    let canli = true
    void uyeBilgileri().then((b) => {
      if (!canli) return
      if (!b) {
        setOturumGecersiz(true)
        return
      }
      setUye({ id: b.id, email: b.email })
      // Yalnız boş alanlar dolar; müşterinin yazdığı ezilmez.
      setForm((onceki) => {
        const yeni = { ...onceki, email: b.email }
        // İl, ilçe ve adres birlikte dolar: yarısı eski, yarısı yeni adres olmasın.
        const adresBos = !onceki.city && !onceki.district && !onceki.address
        if (!yeni.adSoyad) yeni.adSoyad = b.form.adSoyad ?? ''
        if (!yeni.phone) yeni.phone = b.form.phone ?? ''
        if (adresBos) {
          yeni.city = b.form.city ?? ''
          yeni.district = b.form.district ?? ''
          yeni.address = b.form.address ?? ''
        }
        return yeni
      })
      if (b.fatura) {
        const f = b.fatura
        setFatura((onceki) => (Object.values(onceki).some(Boolean) ? onceki : f))
        if (!taslakVardi.current) setKurumsal(true)
      }
    })
    return () => {
      canli = false
    }
  }, [oturumVar])

  // ── Sepet özeti ─────────────────────────────────────────────────────────
  // Sunucudan gelir (Faz 17): indirim seçimi, tavan ve toplam sipariş uçlarıyla
  // birebir aynı fonksiyondan hesaplanır. İstemci hiçbir tutar üretmez.
  const [kod, setKod] = useKuponKodu()
  const {
    ozet,
    indirim: secilenIndirim,
    kodHatasi,
    kuponBilgiMi,
    kuponUygulandi,
    kodBitti,
    ilkSiparisMetni,
    havale,
    kartAcik,
    uyeTeklifi,
    yuklendi: ozetYuklendi,
    guncel,
    hata: ozetHatasi,
    yenile: ozetiYenile,
    esitlemeNotu,
  } = useOtomatikIndirim(
    items.map((i) => ({ productId: i.product.id, adet: Number(i.quantity) || 1 })),
    kod || null,
    // Üyede e-postayı sunucu oturumdan okur.
    misafir ? form.email : null,
    { uye: uye?.id ?? null }
  )

  /**
   * Havale/EFT bilgisi (7 Kas 2026). Hesap sahibi sitedeki satıcıyla aynı
   * kişidir; müşteri parayı kime göndereceğini sipariş ÖNCESİ görür.
   */
  const [havaleBilgi, setHavaleBilgi] = useState<HavaleBilgisi | null>(null)
  const [havaleHatasi, setHavaleHatasi] = useState(false)
  const havaleyiOku = useCallback(async () => {
    setHavaleHatasi(false)
    // Tek kopuk istek havale seçeneğini yok ediyordu; iki kez daha denenir.
    for (const ara of [0, 800, 2500]) {
      if (ara) await new Promise((devam) => setTimeout(devam, ara))
      // Askıda kalan istek kartla ödemeyi de "Yükleniyor"da bekletiyordu.
      const denetim = new AbortController()
      const sure = setTimeout(() => denetim.abort(), 6000)
      try {
        const r = await fetch('/api/odeme/havale-bilgisi', { cache: 'no-store', signal: denetim.signal })
        if (!r.ok) continue
        const d = await r.json()
        setHavaleBilgi(d && typeof d.hazir === 'boolean' ? d : { hazir: false })
        return
      } catch {
        // yeniden dene
      } finally {
        clearTimeout(sure)
      }
    }
    setHavaleHatasi(true)
  }, [])
  useEffect(() => {
    void havaleyiOku()
  }, [havaleyiOku])

  // ── Ödeme yöntemi (12 Kas 2026) ─────────────────────────────────────────
  // Kart (Tosla) açık mı sorusunu sunucu cevaplar; ödeme başlatma ucu aynı
  // kararı yeniden verir. Müşteri seçmediyse kart öne gelir; seçtiği yol
  // kapanırsa açık olana düşülür. Kaynaklar gelmeden seçenek çizilmez.
  const [secilenYontem, setSecilenYontem] = useState<Yontem | null>(null)
  useEffect(() => {
    // 21 Kas 2026: kart bankada reddedilince sonuç sayfası "Havale / EFT ile
    // öde" bağlantısı verir (/odeme?yontem=havale).
    try {
      if (new URLSearchParams(window.location.search).get('yontem') === 'havale') setSecilenYontem('havale')
    } catch {
      // adres okunamadıysa varsayılan sürer
    }
  }, [])
  /** Sunucu ödeme anında "kart kapalı" dediyse (503) bu sayfada kart gizlenir. */
  const [kartKapandi, setKartKapandi] = useState(false)
  const kartKullanilabilir = kartAcik && !kartKapandi
  const havaleHazir = havaleBilgi?.hazir === true
  const seceneklerHazir = ozetYuklendi && (havaleBilgi !== null || havaleHatasi)
  const seceneklerOkunamadi =
    (ozetHatasi && !ozetYuklendi) || (seceneklerHazir && havaleHatasi && !kartKullanilabilir)
  const yontem: Yontem | null = !seceneklerHazir
    ? null
    : secilenYontem === 'havale' && havaleHazir
      ? 'havale'
      : kartKullanilabilir
        ? 'kart'
        : havaleHazir
          ? 'havale'
          : null
  const ikiYolAcik = kartKullanilabilir && havaleHazir

  // ── Tutar ───────────────────────────────────────────────────────────────
  const araToplam = items.reduce((t, i) => t + i.product.display_price * i.quantity, 0)
  const toplamAdet = items.reduce((t, i) => t + i.quantity, 0)
  // Ek havale/EFT indirimi yalnız havale seçiliyken düşer; tutarı sunucudan.
  const havaleIndirimi = yontem === 'havale' ? (havale?.tutar ?? 0) : 0
  const indirimli = Math.max(0, araToplam - ozet.indirimToplami - havaleIndirimi)
  const kargo = shippingCostFor(indirimli)
  /**
   * Sunucunun son reddinde bildirdiği tutar (22 Ara 2026). Özet ile sipariş ucu
   * bir gün yine ayrışırsa müşteri kilitlenmez: güncel tutarı görür, ikinci
   * onayında o tutarla sipariş açılır. Sepet, kod, yöntem ya da üyelik değişince
   * geçersizdir.
   */
  const [sunucuToplami, setSunucuToplami] = useState<{ icin: string; tutar: number } | null>(null)
  const tutarAnahtari = [
    ...items.map((i) => `${i.product.id}x${i.quantity}`),
    kod,
    yontem,
    uye?.id,
    misafir ? form.email : '',
  ].join('|')
  const toplam = sunucuToplami?.icin === tutarAnahtari ? sunucuToplami.tutar : indirimli + kargo

  const indirimNotuMetni = indirimNotu(
    {
      satirSayisi: ozet.uygulananlar.length + (havaleIndirimi > 0 ? 1 : 0),
      toplam: ozet.indirimToplami + havaleIndirimi,
      tavanUygulandi: ozet.tavanUygulandi,
      kuponDusmedi: Boolean(kod && !kuponUygulandi),
    },
    formatPrice
  )

  // ── Doğrulama ───────────────────────────────────────────────────────────
  // Aynı kurallar sipariş uçlarında da çalışır (lib/odeme/dogrulama).
  const hatalar = formHatalari(form, { sozlesmeOnay, fatura: kurumsal ? fatura : null })
  const hataliAlanlar = ALAN_SIRASI.filter((a) => hatalar[a])
  const [denendi, setDenendi] = useState(false)
  const [birakilan, setBirakilan] = useState<OdemeAlani[]>([])
  /** Hata, müşteri alanı bitirince ya da siparişi vermeyi deneyince görünür. */
  const hataMetni = (alan: OdemeAlani) => (denendi || birakilan.includes(alan) ? hatalar[alan] : undefined)
  const alanBirakildi = (alan: OdemeAlani, deger: string) => {
    if (deger.trim()) setBirakilan((b) => (b.includes(alan) ? b : [...b, alan]))
  }
  const teslimatTamam = !hataliAlanlar.some((a) => a in BOS_FORM)
  const oneri = denendi || birakilan.includes('email') ? epostaOnerisi(form.email) : null

  const [odemeHatasi, setOdemeHatasi] = useState('')
  const alanYaz = (alan: keyof OdemeFormu, deger: string) => {
    setForm((f) => ({ ...f, [alan]: deger }))
    setOdemeHatasi('')
  }

  // Ödemeye başlama ölçümü — bir kez (Faz 12).
  const olcuyuYazdi = useRef(false)
  useEffect(() => {
    if (olcuyuYazdi.current || items.length === 0) return
    olcuyuYazdi.current = true
    const yer = odemeYoluOku()
    izle('begin_checkout', { value: araToplam, meta: { kalem: items.length, ...(yer ? { yer } : {}) } })
  }, [items.length, araToplam])

  // ── Sipariş ─────────────────────────────────────────────────────────────
  const [gonderiliyor, setGonderiliyor] = useState(false)
  /** Sonucu henüz gelmemiş önceki kart denemesinin sipariş numarası. */
  const [oncekiDeneme, setOncekiDeneme] = useState<string | null>(null)

  /**
   * Ödeme Tosla'nın sayfasına geçtikten sonra "geri" basılırsa sayfa önbellekten
   * "yönlendiriliyor" hâlinde döner; düğme kilitli kalmasın.
   */
  useEffect(() => {
    const geriDonuldu = (e: PageTransitionEvent) => {
      if (e.persisted) setGonderiliyor(false)
      setOncekiDeneme(kartDenemesiOku())
    }
    setOncekiDeneme(kartDenemesiOku())
    window.addEventListener('pageshow', geriDonuldu)
    return () => window.removeEventListener('pageshow', geriDonuldu)
  }, [])

  const alanaGit = (alan: OdemeAlani) => {
    const el = document.getElementById(alanKimligi(alan))
    if (!el) return
    const azHareket = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.focus({ preventScroll: true })
    el.scrollIntoView({ block: 'center', behavior: azHareket ? 'auto' : 'smooth' })
  }

  const siparisiVer = async () => {
    // Gönderirken düğme kilitlenmez (klavye odağı kaybolurdu), basış yok sayılır.
    if (gonderiliyor) return
    // Düğme pasif değildir: basınca eksik alanı gösterir ve oraya götürür.
    setDenendi(true)
    if (hataliAlanlar.length > 0) {
      setOdemeHatasi('')
      alanaGit(hataliAlanlar[0])
      return
    }
    if (!yontem) return
    setOdemeHatasi('')
    setGonderiliyor(true)
    // Kartta sayfa Tosla'ya geçerken düğme kilitli kalır (çift sipariş olmasın).
    let yonlendirildi = false
    const denetim = new AbortController()
    const sure = setTimeout(() => denetim.abort(), 45_000)
    try {
      // İki yol AYNI gövdeyi gönderir; tutar ve fiyat iki uçta da sunucuda
      // hesaplanır. İstemcinin gördüğü fiyat ve toplam yalnız karşılaştırma
      // içindir: farklıysa sipariş açılmaz.
      const govde = {
        items: items.map((i) => ({
          productId: i.product.id,
          quantity: i.quantity,
          price: i.product.display_price,
        })),
        buyer: { adSoyad: form.adSoyad, email: form.email, phone: form.phone },
        shippingAddress: { city: form.city, district: form.district, address: form.address },
        giftNote: hediyeNotu.trim() || null,
        fatura: kurumsal ? fatura : null,
        discountCode: kod || null,
        sozlesmeOnay: true,
        sozlesmeSurumu: SOZLESME_SURUMU,
        beklenenToplam: Math.round(toplam * 100) / 100,
      }
      // Aynı içerik yeniden gönderilirse numara aynı kalır: yanıt yolda
      // kaybolduysa sunucu ikinci sipariş açmaz, ilkini döner.
      const metin = JSON.stringify(govde)
      if (sonIstek.current?.govde !== metin) {
        sonIstek.current = { govde: metin, no: yeniIstekNo() }
        taslakYaz({ form, hediyeNotu, kurumsal, fatura, istek: sonIstek.current })
      }

      const res = await fetch(yontem === 'kart' ? '/api/payment/initialize' : '/api/odeme/havale', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...govde, istekNo: sonIstek.current.no }),
        signal: denetim.signal,
      })
      const veri = await res.json().catch(() => ({}))

      if (yontem === 'kart') {
        // Sepet BURADA boşaltılmaz: ödeme yarıda kalırsa müşteri aynı sepetle
        // yeniden dener. Ödeme onaylanınca teşekkür sayfası boşaltır.
        if (res.ok && veri.success && toslaOdemeSayfasiMi(veri.yonlendir)) {
          yonlendirildi = true
          if (veri.orderNumber) kartDenemesiYaz(String(veri.orderNumber))
          window.location.assign(veri.yonlendir)
          return
        }
        if (veri.code === 'KART_KAPALI') setKartKapandi(true)
      } else if (res.ok && veri.success && veri.orderNumber) {
        yonlendirildi = true
        setSiparisAlindi(true)
        window.scrollTo(0, 0)
        clearCart()
        router.push(`/siparis-tamamlandi?siparis=${encodeURIComponent(veri.orderNumber)}&odeme=havale`)
        return
      }

      // Tutar, fiyat, stok ya da ürün sayfa açıkken değiştiyse özet yenilenir ve
      // sepet sunucuyla eşitlenir; müşteri güncel tutarı görüp yeniden onaylar.
      if (typeof veri.toplam === 'number') setSunucuToplami({ icin: tutarAnahtari, tutar: veri.toplam })
      if (['TUTAR_DEGISTI', 'FIYAT_DEGISTI', 'URUN_YOK', 'STOK_YETERSIZ'].includes(veri.code)) ozetiYenile()
      setOdemeHatasi(
        veri.error
          ? String(veri.error)
          : yontem === 'kart'
            ? 'Ödeme sayfası açılamadı, kartınızdan para çekilmedi. Lütfen yeniden deneyin ya da havaleyi seçin.'
            : 'Siparişiniz oluşturulamadı. Lütfen yeniden deneyin ya da WhatsApp’tan yazın.'
      )
    } catch {
      setOdemeHatasi('Bağlantı kesildi. İnternetinizi kontrol edip yeniden deneyin; siparişiniz iki kez açılmaz.')
    } finally {
      clearTimeout(sure)
      if (!yonlendirildi) setGonderiliyor(false)
    }
  }

  // ── Ekranlar ────────────────────────────────────────────────────────────
  /* Başlık her durumda aynı yerde, sayfa en az bir ekran boyunda: form gelince
     başlık ve alt bilgi yerinden oynamaz (ölçülen düzen kayması 0,28). */
  const sayfa = 'mx-auto min-h-screen max-w-6xl px-4 py-5 sm:py-12 lg:px-8'
  const baslik = 'mb-4 font-heading text-[28px] font-semibold text-ink sm:mb-6 lg:text-[38px]'

  if (!hazir || siparisAlindi) {
    return (
      <div className={sayfa}>
        <h1 className={baslik}>{siparisAlindi ? 'Siparişiniz alındı' : 'Ödeme'}</h1>
        <p role="status" className="font-body text-[14px] text-ink-soft">
          {siparisAlindi ? 'Ödeme bilgileri açılıyor…' : 'Ödeme sayfası hazırlanıyor…'}
        </p>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className={sayfa}>
        <h1 className={baslik}>Sepetiniz henüz boş</h1>
        <p className="mb-6 font-body text-[14px] text-ink-soft">
          {esitlemeNotu ?? 'Ödeme yapabilmek için sepetinize ürün ekleyin.'}
        </p>
        <Link prefetch={false} href="/urunler" className={dugmeSinifi('primary', 'md')}>
          Tüm ürünleri görün
        </Link>
        <div className="mt-10">
          <AramaKisayollari />
        </div>
      </div>
    )
  }

  const ozetIcerik = (
    <OdemeOzeti
      items={items}
      araToplam={araToplam}
      ozet={ozet}
      havale={yontem === 'havale' ? havale : null}
      indirimNotu={indirimNotuMetni}
      kargo={kargo}
      toplam={toplam}
      bekliyor={!guncel && !ozetHatasi}
    />
  )
  const kutu = 'rounded-[4px] border border-line bg-surface p-4 sm:p-6'
  const altBaslik = 'font-heading text-[20px] font-semibold text-ink'
  const baglanti = 'text-accent-deep underline underline-offset-2'

  return (
    /* Alt pay footer'da (globals.css #odeme-cubuk): yapışık çubuk sayfa sonunu örtmez. */
    <div className={sayfa}>
      <h1 className={baslik}>Ödeme</h1>
      {/* Salt görsel adım çizgisi; teslimat alanları tamamlanınca Ödeme'ye geçer. */}
      <CheckoutSteps current={teslimatTamam ? 2 : 1} />

      {/* Telefonda özet formun ÜSTÜNDE, kapalı (24 Kas 2026 tasarım denetimi). */}
      <details className="mb-4 rounded-[4px] border border-line bg-surface lg:hidden">
        <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-3 px-4 font-body text-[14px] text-ink [&::-webkit-details-marker]:hidden">
          <span>Sipariş özeti · {toplamAdet} ürün</span>
          <span className="flex items-center gap-2">
            <span className="price text-[15px]">{formatPrice(toplam)}</span>
            <ChevronDown size={16} className="text-muted" aria-hidden />
          </span>
        </summary>
        <div className="border-t border-line p-4">{ozetIcerik}</div>
      </details>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3 lg:gap-12">
        <div className="space-y-4 sm:space-y-6 lg:col-span-2">
          {misafir &&
            (tesvik && (!ozetYuklendi || uyeTeklifi) ? (
              <OdemeUyelik
                tesvik={tesvik}
                teklif={uyeTeklifi}
                eposta={form.email}
                onEposta={(v) => alanYaz('email', v)}
                ad={form.adSoyad}
                onUye={({ id, email, yeni }) => {
                  setUye({ id, email })
                  setOturumGecersiz(false)
                  alanYaz('email', email)
                  setUyelikSonucu(yeni ? 'acildi' : 'giris')
                }}
              />
            ) : (
              <p className="font-body text-[13px] text-ink-soft">
                Üye olmadan sipariş verebilirsiniz. Hesabınız varsa{' '}
                <Link prefetch={false} href="/giris?donus=/odeme" className={baglanti}>
                  giriş yapın
                </Link>
                .
              </p>
            ))}
          {uyelikSonucu && guncel && (
            <p
              role="status"
              className="rounded-[4px] border border-accent-line/40 bg-accent-soft/60 px-4 py-3 font-body text-[14px] text-ink"
            >
              {uyelikSonucu === 'acildi' ? 'Hesabınız açıldı.' : 'Giriş yaptınız.'}{' '}
              {secilenIndirim
                ? `${kampanyaEtiketi(secilenIndirim.ad)} uygulandı: ${formatPrice(secilenIndirim.tutar)}.`
                : 'İlk sipariş indirimi bu hesapta uygulanmadı; daha önce sipariş verdiyseniz indirim geçerli değildir.'}
            </p>
          )}

          <section className={kutu}>
            <h2 className={`${altBaslik} mb-4`}>Teslimat bilgileri</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                id={alanKimligi('adSoyad')}
                etiket="Ad soyad"
                required
                autoComplete="name"
                autoCapitalize="words"
                value={form.adSoyad}
                onChange={(e) => alanYaz('adSoyad', e.target.value)}
                onBlur={(e) => alanBirakildi('adSoyad', e.target.value)}
                hata={hataMetni('adSoyad')}
              />
              {uye ? (
                <div className="font-body">
                  <p className="mb-1.5 text-[13px] text-ink-soft">E-posta</p>
                  <p className="mb-1 break-all text-[15px] text-ink">{uye.email}</p>
                  <p className="text-[12px] leading-snug text-muted">
                    Sipariş onayı ve kargo takip bilgisi üyelik adresinize gönderilir.
                  </p>
                </div>
              ) : (
                <div>
                  <Input
                    id={alanKimligi('email')}
                    etiket="E-posta"
                    required
                    ipucu="Sipariş onayı ve kargo takip bilgisi bu adrese gönderilir."
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => alanYaz('email', e.target.value)}
                    onBlur={(e) => alanBirakildi('email', e.target.value)}
                    hata={hataMetni('email')}
                  />
                  {oneri && (
                    <button
                      type="button"
                      onClick={() => alanYaz('email', oneri)}
                      className={`mt-1 min-h-[36px] break-all text-left font-body text-[13px] ${baglanti}`}
                    >
                      {oneri} mu demek istediniz?
                    </button>
                  )}
                </div>
              )}
              <div className="sm:col-span-2">
                <Input
                  id={alanKimligi('phone')}
                  etiket="Cep telefonu"
                  required
                  placeholder="05XX XXX XX XX"
                  ipucu="Kargo teslimatında size ulaşılabilmesi için."
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={form.phone}
                  onChange={(e) => alanYaz('phone', e.target.value)}
                  onBlur={(e) => {
                    alanBirakildi('phone', e.target.value)
                    const t = cepTelefonu(e.target.value)
                    if (t) alanYaz('phone', t.replace(/^(\d{4})(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3 $4'))
                  }}
                  hata={hataMetni('phone')}
                />
              </div>
              <IlIlceSecici
                il={form.city}
                ilce={form.district}
                onIl={(v) => alanYaz('city', v)}
                onIlce={(v) => alanYaz('district', v)}
                kimlikler={{ il: alanKimligi('city'), ilce: alanKimligi('district') }}
                hatalar={{ il: hataMetni('city'), ilce: hataMetni('district') }}
              />
              <div className="sm:col-span-2">
                {/* İki satır: tek satırlık kutuda adresin sonu görünmüyor,
                    müşteri daire numarasını denetleyemiyordu. */}
                <AlanEtiketi htmlFor={alanKimligi('address')} zorunlu>
                  Açık adres
                </AlanEtiketi>
                <textarea
                  id={alanKimligi('address')}
                  rows={2}
                  required
                  placeholder="Mahalle, sokak, bina ve daire no"
                  autoComplete="street-address"
                  value={form.address}
                  onChange={(e) => alanYaz('address', e.target.value.slice(0, 500))}
                  onBlur={(e) => alanBirakildi('address', e.target.value)}
                  aria-invalid={hataMetni('address') ? true : undefined}
                  aria-describedby={hataMetni('address') ? 'odeme-address-not' : undefined}
                  className={alanSinifi(hataMetni('address'), 'block resize-none')}
                />
                <AlanNotu id="odeme-address-not" hata={hataMetni('address')} />
              </div>
            </div>
          </section>

          {/* Ödeme (12 Kas 2026). Kart (Tosla) açıksa iki yol, kart öne gelir;
              kapalıysa yalnız havale/EFT ve kartla almak isteyene Trendyol. */}
          <section className={kutu}>
            <h2 className={`${altBaslik} mb-3`}>
              {!seceneklerHazir || ikiYolAcik || yontem === null
                ? 'Ödeme yöntemi'
                : yontem === 'kart'
                  ? 'Ödeme: kart'
                  : 'Ödeme: havale / EFT'}
            </h2>
            {seceneklerOkunamadi ? (
              <div role="alert" className="font-body text-[14px] text-ink">
                <p>Ödeme seçenekleri yüklenemedi. İnternetinizi kontrol edip yeniden deneyin.</p>
                <button
                  type="button"
                  onClick={() => {
                    ozetiYenile()
                    void havaleyiOku()
                  }}
                  className={dugmeSinifi('outline', 'sm', 'mt-3')}
                >
                  Yeniden dene
                </button>
              </div>
            ) : !seceneklerHazir ? (
              <p className="min-h-[150px] font-body text-[13px] text-muted">Ödeme seçenekleri yükleniyor…</p>
            ) : (
              <>
                {ikiYolAcik && (
                  <div role="radiogroup" aria-label="Ödeme yöntemi" className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(
                      [
                        { deger: 'kart', baslik: 'Kartla öde', alt: 'Tek çekim' },
                        {
                          deger: 'havale',
                          baslik: 'Havale / EFT',
                          alt: havale ? `Ek %${havale.oran} indirim` : 'Banka hesabımıza ödeme',
                        },
                      ] as const
                    ).map((y) => {
                      const secili = yontem === y.deger
                      return (
                        <label
                          key={y.deger}
                          className={`flex min-h-[60px] cursor-pointer items-center gap-3 rounded-[4px] border px-4 py-2.5 transition-colors ${
                            secili ? 'border-ink bg-bg' : 'border-line-strong hover:border-ink'
                          }`}
                        >
                          <input
                            type="radio"
                            name="odeme-yontemi"
                            value={y.deger}
                            checked={secili}
                            onChange={() => {
                              setSecilenYontem(y.deger)
                              setOdemeHatasi('')
                            }}
                            className="h-5 w-5 shrink-0 cursor-pointer accent-ink"
                          />
                          <span className="min-w-0 flex-1 font-body">
                            <span className="block text-[14px] font-medium text-ink">{y.baslik}</span>
                            <span className={`block text-[12px] ${y.deger === 'havale' && havale ? 'text-accent-deep' : 'text-muted'}`}>
                              {y.alt}
                            </span>
                          </span>
                          {y.deger === 'kart' && <KartLogolari />}
                        </label>
                      )
                    })}
                  </div>
                )}

                {yontem === 'kart' && (
                  <div className="font-body text-[13px] leading-relaxed text-ink-soft">
                    {!ikiYolAcik && (
                      <div className="mb-2">
                        <KartLogolari />
                      </div>
                    )}
                    {/* 1 Oca 2027: panelden yazılan not (Ayarlar → Kartla ödeme notu).
                        Geçmeyen kartı müşteri denemeden önce bilsin. */}
                    {havaleBilgi?.kartNotu && (
                      <p className="mb-2 rounded-[4px] border border-line bg-bg px-3 py-2 text-ink">
                        {havaleBilgi.kartNotu}
                      </p>
                    )}
                    <p>
                      Kartınızı Tosla&apos;nın güvenli sayfasında girersiniz; bankanız 3D Secure ile onaylar, kart
                      bilginiz bize ulaşmaz. Tosla, Akbank iştiraki AkÖde&apos;nin ödeme hizmetidir. Ödeme tek
                      çekimdir; taksit ve kapıda ödeme yoktur.
                    </p>
                  </div>
                )}

                {yontem === 'havale' && havaleBilgi && (
                  <div className="font-body text-[13px] leading-relaxed text-ink-soft">
                    <p>
                      Siparişinizi onayladığınızda ödeme bilgileri ekranda ve e-postanızda yer alır. Ödemeniz
                      hesabımıza geçince siparişinizi onaylayıp kargoya hazırlarız.
                    </p>
                    <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-[4px] border border-line bg-bg px-4 py-3 text-[14px]">
                      <dt className="text-muted">Alıcı</dt>
                      <dd className="text-ink">{havaleBilgi.alici}</dd>
                      <dt className="text-muted">Banka</dt>
                      <dd className="text-ink">{havaleBilgi.banka}</dd>
                      <dt className="text-muted">IBAN</dt>
                      <dd className="col-span-2 font-mono text-[13px] text-ink min-[360px]:whitespace-nowrap sm:col-span-1">
                        {havaleBilgi.iban}
                      </dd>
                    </dl>
                    {/* 24 Kas 2026 tasarım denetimi: alıcı yalnız bir kişi adıydı ve
                        mağazayla bağı yazmıyordu. Yeni iddia yok: aynı ad İletişim
                        sayfasındaki satıcı bilgisidir. */}
                    <p className="mt-2">
                      Hesap, mağazanın kayıtlı satıcısı {havaleBilgi.alici} adınadır (şahıs işletmesi). Satıcı
                      bilgileri{' '}
                      <a href="/iletisim" target="_blank" rel="noopener noreferrer" className={baglanti}>
                        İletişim
                      </a>{' '}
                      sayfasında yer alır.
                    </p>
                  </div>
                )}

                {yontem === null && (
                  <p className="font-body text-[13px] leading-relaxed text-ink-soft">
                    Ödeme sistemimizi yeniliyoruz; ödeme kısa süre içinde açılıyor.
                  </p>
                )}
                {!kartKullanilabilir && (
                  <p className="mt-3 font-body text-[13px] text-muted">
                    Kartla ödemek isterseniz ürünlerimiz{' '}
                    <a href={TRENDYOL_MAGAZA_URL} target="_blank" rel="noopener noreferrer" className={baglanti}>
                      Trendyol mağazamızda
                    </a>{' '}
                    da satışta.
                  </p>
                )}
              </>
            )}
          </section>

          {/* İsteğe bağlı üç bilgi tek kutuda ve kapalı (22 Ara 2026): ayrı ayrı
              kutular formu iki ekran uzatıyordu. */}
          <section aria-label="İsteğe bağlı bilgiler" className="rounded-[4px] border border-line bg-surface px-4 sm:px-6">
            <div className="border-b border-line py-1.5">
              <button
                type="button"
                onClick={() => setNotAcik((a) => !a)}
                aria-expanded={notAcik || Boolean(hediyeNotu)}
                className="flex min-h-[44px] w-full items-center justify-between gap-3 text-left font-body text-[14px] text-ink"
              >
                Hediye notu ekleyin (ücretsiz)
                <ChevronDown
                  size={16}
                  aria-hidden
                  className={`shrink-0 text-muted motion-safe:transition-transform ${notAcik || hediyeNotu ? 'rotate-180' : ''}`}
                />
              </button>
              {(notAcik || hediyeNotu) && (
                <div className="pb-3">
                  <textarea
                    aria-label="Hediye notu"
                    placeholder="Notunuzu buraya yazın"
                    value={hediyeNotu}
                    onChange={(e) => setHediyeNotu(e.target.value)}
                    rows={3}
                    maxLength={300}
                    className={alanSinifi(false, 'block resize-none')}
                  />
                  <p className="mt-1 text-right font-body text-[12px] text-muted">{hediyeNotu.length}/300</p>
                </div>
              )}
            </div>

            <div className="border-b border-line py-1.5">
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 font-body text-[14px] text-ink">
                <input
                  type="checkbox"
                  checked={kurumsal}
                  onChange={(e) => setKurumsal(e.target.checked)}
                  className="h-5 w-5 shrink-0 cursor-pointer accent-ink"
                />
                Kurumsal fatura istiyorum
              </label>
              {kurumsal && (
                <div className="space-y-3 pb-3 pt-1">
                  <Input
                    id={alanKimligi('firma')}
                    etiket="Firma unvanı"
                    required
                    autoComplete="organization"
                    value={fatura.firma}
                    onChange={(e) => setFatura((f) => ({ ...f, firma: e.target.value.slice(0, 150) }))}
                    hata={hataMetni('firma')}
                  />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Input
                      id={alanKimligi('vergiDairesi')}
                      etiket="Vergi dairesi"
                      required
                      value={fatura.vergiDairesi}
                      onChange={(e) => setFatura((f) => ({ ...f, vergiDairesi: e.target.value.slice(0, 80) }))}
                      hata={hataMetni('vergiDairesi')}
                    />
                    <Input
                      id={alanKimligi('vergiNo')}
                      etiket="Vergi numarası"
                      required
                      inputMode="numeric"
                      value={fatura.vergiNo}
                      onChange={(e) => setFatura((f) => ({ ...f, vergiNo: e.target.value.replace(/\D/g, '').slice(0, 11) }))}
                      onBlur={(e) => alanBirakildi('vergiNo', e.target.value)}
                      hata={hataMetni('vergiNo')}
                    />
                  </div>
                  <p className="font-body text-[12px] leading-relaxed text-muted">
                    Bu bilgiler yalnız faturanızın düzenlenmesi için saklanır. İşaretlemezseniz faturanız adınıza
                    kesilir; kimlik numarası istemiyoruz.
                  </p>
                </div>
              )}
            </div>

            <div className="py-1.5">
              {/* Sepetle AYNI bileşen, AYNI mesajlar (Faz 25). */}
              <KuponKutusu
                kod={kod}
                onKod={setKod}
                mesaj={kodHatasi}
                bilgiTonu={kuponBilgiMi}
                kodBitti={kodBitti}
                uygulanan={
                  kuponUygulandi && secilenIndirim
                    ? { ad: kampanyaEtiketi(secilenIndirim.ad), tutar: formatPrice(secilenIndirim.tutar) }
                    : null
                }
              />
              {/* İlk sipariş kuponu hatırlatması (Faz 19); sunucu otomatik
                  kampanya varken bu metni hiç göndermiyor. */}
              {ilkSiparisMetni && !kod && <p className="pb-2 font-body text-[13px] text-ink-soft">{ilkSiparisMetni}</p>}
            </div>
          </section>

          <section className={`${kutu} lg:hidden`}>
            <h2 className={`${altBaslik} mb-4`}>Sipariş özeti</h2>
            {ozetIcerik}
          </section>

          {esitlemeNotu && !odemeHatasi && (
            <p role="status" className="rounded-[4px] border border-line bg-surface px-4 py-3 font-body text-[13px] text-ink">
              {esitlemeNotu}
            </p>
          )}
          {ozetHatasi && ozetYuklendi && (
            <div role="alert" className="rounded-[4px] border border-line bg-surface px-4 py-3 font-body text-[13px] text-ink">
              Sepet tutarı güncellenemedi.{' '}
              <button type="button" onClick={ozetiYenile} className={`min-h-[36px] ${baglanti}`}>
                Yeniden deneyin
              </button>
            </div>
          )}

          {/* Onay bloğu AKIŞTA, yalnız toplam + düğme yapışık (24 Kas 2026). */}
          <div className="rounded-[4px] border border-line bg-surface p-4 sm:border-0 sm:bg-transparent sm:p-0">
            {/* Cayma bilgisi onay kutusundan hemen önce ve 12 puntodan (16 px) küçük
                değil: Mesafeli Sözleşmeler Yön. m.6/1-2 (22 Ara 2026). Ürün, malzeme
                ve KDV dahil toplam hemen üstteki sipariş özetinde. */}
            <p className="mb-4 font-body text-[16px] leading-relaxed text-ink-soft">
              Ürünü teslim aldıktan sonra {CAYMA_SURESI_GUN} gün içinde sebep göstermeden vazgeçebilirsiniz.
              Bildiriminizi{' '}
              <a href="/kargo-takip" target="_blank" rel="noopener noreferrer" className={baglanti}>
                kargo takip sayfasından
              </a>{' '}
              ya da {ILETISIM_EPOSTASI} adresinden yaparsınız; ürünü bildirdiğimiz kargo firmasıyla ücretsiz gönderirsiniz.
              Bu hak yalnız kişiye özel hazırlanan ürünlerde yoktur.
            </p>
            {/* Mesafeli satış onayı — yasal zorunluluk (Faz 19). */}
            <label className="flex cursor-pointer items-start gap-3">
              <input
                id={alanKimligi('sozlesme')}
                type="checkbox"
                checked={sozlesmeOnay}
                onChange={(e) => setSozlesmeOnay(e.target.checked)}
                aria-invalid={hataMetni('sozlesme') ? true : undefined}
                aria-describedby={hataMetni('sozlesme') ? 'odeme-sozlesme-not' : undefined}
                className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-ink"
              />
              <span className="font-body text-[16px] leading-relaxed text-ink-soft">
                <a href={SOZLESME_YOLLARI.onBilgilendirme} target="_blank" rel="noopener noreferrer" className={baglanti}>
                  Ön bilgilendirme formunu
                </a>{' '}
                ve{' '}
                <a href={SOZLESME_YOLLARI.mesafeliSatis} target="_blank" rel="noopener noreferrer" className={baglanti}>
                  mesafeli satış sözleşmesini
                </a>{' '}
                okudum, onaylıyorum.
              </span>
            </label>
            {hataMetni('sozlesme') && (
              <p id="odeme-sozlesme-not" className="mt-2 font-body text-[13px] text-red-700">
                {hataMetni('sozlesme')}
              </p>
            )}
            {/* Mesafeli Sözleşmeler Yön.: sipariş onayının ödeme yükümlülüğü
                doğurduğu açıkça söylenir. */}
            {yontem && (
              <p className="mt-3 font-body text-[16px] leading-relaxed text-ink-soft">
                Siparişi onayladığınızda ödeme yükümlülüğü doğar;{' '}
                {yontem === 'kart'
                  ? 'ödemeyi bir sonraki adımda kartınızla yaparsınız.'
                  : 'ödemeyi havale/EFT ile yaparsınız.'}
              </p>
            )}
            <p className="mt-3 font-body text-[13px] leading-relaxed text-muted">
              Bilgileriniz siparişinizin hazırlanması ve teslimi için işlenir:{' '}
              <a href="/kvkk" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                KVKK Aydınlatma Metni
              </a>
              .
            </p>
          </div>

          <div
            id="odeme-cubuk"
            className="fixed inset-x-0 bottom-[var(--nb-consent-h,0px)] z-40 mb-0 border-t border-line bg-bg px-4 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:static sm:z-auto sm:mb-6 sm:border-0 sm:bg-transparent sm:p-0"
          >
            {/* Uyarı düğmenin hemen üstünde: akışta, ekranın dışında kaldığında
                "düğme çalışmıyor" sanılıyordu (22 Ara 2026). */}
            {(odemeHatasi || (denendi && hataliAlanlar.length > 0)) && (
              /* Eksik alanda odak zaten o alana gider ve hatası orada okunur;
                 bu satır yalnız sunucunun sözünde duyurulur. */
              <p
                role={odemeHatasi ? 'alert' : undefined}
                className="mb-2 font-body text-[13px] leading-snug text-red-700 sm:text-center"
              >
                {odemeHatasi || `Kontrol edin: ${hataliAlanlar.map((a) => ALAN_ADLARI[a]).join(', ')}`}
              </p>
            )}
            {/* Ödeyip dönüşü yarıda kalan da, ödemeden geri dönen de buraya gelir. Söz
                düğmenin üstünde: sayfa kaldığı yerden açılır, başındaki not görülmezdi. */}
            {oncekiDeneme && !odemeHatasi && !gonderiliyor && (
              <p role="status" className="mb-2 font-body text-[13px] leading-snug text-ink sm:text-center">
                Önceki kart ödemenizin ({oncekiDeneme}) sonucu henüz gelmedi. Ödemeyi tamamladıysanız yeniden
                ödemeyin.{' '}
                {/* Düz bağlantı: bankaya soran uç, önceden yüklenmemeli. */}
                <a
                  href={`/api/payment/tosla-donus?OrderId=${oncekiDeneme}`}
                  className={`-my-2.5 inline-block py-2.5 ${baglanti}`}
                >
                  Sonucu kontrol et
                </a>
              </p>
            )}
            <div className="flex items-center gap-3">
              <div className="shrink-0 sm:hidden">
                <p className="font-body text-[12px] text-muted">Toplam</p>
                <p className={`price text-[18px] leading-tight text-ink ${!guncel && !ozetHatasi ? 'opacity-50' : ''}`}>
                  {formatPrice(toplam)}
                </p>
              </div>
              <button
                type="button"
                onClick={siparisiVer}
                disabled={yontem === null && hataliAlanlar.length === 0}
                aria-disabled={gonderiliyor || undefined}
                className="basis min-h-[52px] flex-1 rounded-[4px] border border-ink bg-ink px-4 font-body text-[13px] font-semibold uppercase tracking-[0.1em] text-bg transition-colors hover:border-accent-deep hover:bg-accent-deep disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:cursor-wait aria-disabled:opacity-60"
              >
                {gonderiliyor ? (
                  yontem === 'kart' ? 'Ödeme sayfası açılıyor…' : 'Siparişiniz oluşturuluyor…'
                ) : !seceneklerHazir ? (
                  seceneklerOkunamadi ? 'Siparişi onayla' : 'Yükleniyor…'
                ) : yontem === null ? (
                  'Ödeme kısa süre içinde açılıyor'
                ) : (
                  <>
                    {yontem === 'kart' ? 'Kartla öde' : 'Siparişi onayla'}
                    <span className="hidden sm:inline"> · {formatPrice(toplam)}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="font-body">
            {/* 8 Kas 2026: aynı satıcının Trendyol'daki tarihli puanı (yoksa basılmaz). */}
            <BaglamliSaticiPuaniSatiri />
            {/* 24 Kas 2026: ödeme sayfasında bir insana ulaşmanın yolu yoktu (yüzen
                WhatsApp düğmesi burada bilerek gizli). */}
            <p className="mt-4 text-center text-[13px] text-ink-soft">
              Yardım için{' '}
              <a href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer" className={baglanti}>
                WhatsApp&apos;tan yazabilir
              </a>{' '}
              ya da{' '}
              <a href={`tel:+${WHATSAPP_NUMBER}`} className={baglanti}>
                {WHATSAPP_DISPLAY}
              </a>{' '}
              numarasını arayabilirsiniz.
            </p>
          </div>
        </div>

        <aside className="hidden h-fit rounded-[4px] border border-line bg-surface p-6 lg:sticky lg:top-24 lg:block">
          <h2 className={`${altBaslik} mb-5`}>Sipariş özeti</h2>
          {ozetIcerik}
        </aside>
      </div>
    </div>
  )
}

/** Kabul edilen kartlar — dosyalar ve kaynakları: components/store/OdemeLogolari. */
function KartLogolari() {
  return (
    <span className="flex shrink-0 items-center gap-1.5" aria-label="Visa, Mastercard, Troy" role="img">
      {KART_LOGOLARI.map((l) => (
        <span key={l.ad} className="flex h-7 w-10 items-center justify-center rounded-[3px] border border-line bg-white px-1">
          <Image src={l.src} alt="" width={l.en} height={l.boy} unoptimized className={`${l.sinif} w-auto max-w-full`} />
        </span>
      ))}
    </span>
  )
}
