'use client'

import Image from 'next/image'
import { isRemoteMedia } from '@/lib/images'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { ArrowLeft, Check, ExternalLink } from 'lucide-react'
import { formatPrice } from '@/lib/utils'
import { ORDER_STATUS, PBadge, PButton, PCard, PInput, PSelect } from '../../_components/ui'
import { PDialog, useToast } from '../../_components/overlays'
import KargoBlogu, { type KargoBloguProps } from './KargoBlogu'
import MailGecmisi from './MailGecmisi'
import type { BaskiKaydi } from '@/lib/emails/baskiListesi'
import IcNotlar from './IcNotlar'
import HavaleBlogu, { type HavaleBilgisi } from './HavaleBlogu'
import KartBlogu, { type KartBilgisi } from './KartBlogu'
import { toslaOdemesiMi } from '@/lib/tosla/ortak'

type Kalem = {
  productId: string
  ad: string
  adet: number
  birim: number
  slug: string | null
  image: string | null
  /** Trendyol barkodu ve model kodu — ürünü Trendyol'da bulmak için, yalnız panelde. */
  barkod?: string | null
  model?: string | null
  /** Ölçü/harf (products.variant_label) — paketlenecek seçenek. */
  secenek?: string | null
}

export type SiparisDetay = {
  id: string
  no: string
  durum: string
  secilebilirDurumlar: string[]
  email: string | null
  items: Kalem[]
  araToplam: number
  kargo: number
  indirim: number
  kuponKodu: string | null
  toplam: number
  adres: {
    full_name?: string
    phone?: string
    city?: string
    district?: string
    neighborhood?: string
    address?: string
    zip_code?: string
  } | null
  hediyeNotu: string | null
  /** Stoğu yetmeyen ürünler (lib/orders/stokEksigi); yoksa boş. */
  stokEksikleri: { ad: string; eksik: number }[]
  /** Kalem iptali bu siparişte mümkün mü (ödeme aşamasında + kargo yok). */
  kalemIptalMumkun: boolean
  /** Daha önce iptal edilmiş kalemler — iz olarak gösterilir. */
  iptalEdilenKalemler: {
    ad: string | null
    adet: number
    iadeTutari: number
    zaman: string
    sebep?: string | null
    saglayici?: string | null
    gonderildi_at?: string | null
  }[]
  /** Gönderilen müşteri maillerinin damgaları (tür → ISO zaman). */
  mailGecmisi: Record<string, string>
  icNotlar?: { t: string; m: string }[]
  mailDurumlari?: Record<string, { etiket: string; olay: string }>
  mailDurumuKisitli?: boolean
  /** Alıcı Resend baskı listesindeyse sebebi (Faz 34). */
  mailBaskisi?: BaskiKaydi | null
  /** Kurumsal fatura — yalnız müşteri istediyse dolu (Faz 28). */
  fatura: { firma: string; vergiDairesi: string; vergiNo: string } | null
  /** Aynı gün aynı müşteriye 5.000 TL (KDV hariç) üzeri satış yapıldıysa. */
  bsUyarisi: { gunlukToplam: number; matrah: number; siparisSayisi: number } | null
  /** Müşteri maili engellendiyse sebebi (Faz 15 sonrası güvenlik ağı). */
  mailEngeli?: 'alici-yok' | 'yonetici-adresi' | 'test-siparisi' | 'hata' | null
  /** Bu siparişte şu an açık (sonuçlanmamış) bir iade/iptal talebi var mı. */
  acikTalepVar: boolean
  iyzicoId: string | null
  /** Havale/EFT siparişiyse ödeme bilgisi (7 Kas 2026); değilse null. */
  havale?: HavaleBilgisi | null
  /** Kartla (Tosla) açılmış siparişse ödeme izi (12 Kas 2026); değilse null. */
  kart?: KartBilgisi | null
  takipNo: string | null
  createdAt: string
  updatedAt: string | null
  stockDeductedAt: string | null
  stockRestoredAt: string | null
  paymentRefundedAt: string | null
  reviewInviteSentAt: string | null
}

/** Geri alınamaz geçişler — onay diyaloğu ister. */
const GERI_ALINAMAZ: Record<string, string> = {
  shipped: 'Kargoya verildi olarak işaretlenecek ve müşteriye kargo e-postası gidecek (sipariş başına bir kez). Gönderiyi bu sayfadan oluşturduysanız gerek yok: kargo hareket edince kendiliğinden olur.',
  delivered: 'Teslim edildi olarak işaretlenecek ve müşteriye teslim e-postası gidecek (sipariş başına bir kez). Bu son adımdır.',
  cancelled: 'Sipariş iptal edilecek: kartla ödendiyse para karta otomatik geri verilir, stok geri yüklenir ve müşteriye iptal e-postası gider. Bu geçiş geri alınamaz.',
}

const ts = (t: string | null) =>
  t
    ? new Date(t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul' })
    : null

export default function SiparisDetayClient({
  siparis,
  kargo,
}: {
  siparis: SiparisDetay
  kargo: KargoBloguProps
}) {
  const router = useRouter()
  /** Faz 30: kalem iptali — tedarik edilemeyen ürünü çıkar, bedelini iade et. */
  const [iptalKalem, setIptalKalem] = useState<Kalem | null>(null)
  const [iptalSebep, setIptalSebep] = useState('')
  /** Ön bilgilendirme formu: "tek taraflı iptal etmeyiz" — önce müşteriyle görüşülür. */
  const [gorusuldu, setGorusuldu] = useState(false)
  const [kalemIsleniyor, setKalemIsleniyor] = useState(false)

  const kalemIptalEt = async () => {
    if (!iptalKalem) return
    setKalemIsleniyor(true)
    try {
      const res = await fetch(`/api/panel/orders/${siparis.id}/kalem-iptal`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: iptalKalem.productId, sebep: iptalSebep.trim() || null, gorusuldu }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d?.error || 'İptal edilemedi')
      toast(
        `${iptalKalem.ad} çıkarıldı · ${formatPrice(d.iadeEdilen)} ${siparis.havale ? 'geri gönderilecek' : 'iade edildi'}` +
          (d.mailGonderildi ? ' · müşteriye bildirildi' : ' · MAİL GİTMEDİ'),
        'success'
      )
      setIptalKalem(null)
      setIptalSebep('')
      router.refresh()
    } catch (e: any) {
      toast(e?.message || 'İptal edilemedi', 'danger')
    }
    setKalemIsleniyor(false)
  }

  const { push: toast } = useToast()

  /**
   * Faz 33: müşteri adına iade talebi açma.
   *
   * Müşteri talebi kendi açamadığında (telefonla aradı, maille yazdı, ekranı
   * bulamadı) akışı başlatan düğme buydu ve yoktu. Kayıt, teyit maili ve iade
   * defteri adımı müşterinin kendi açtığı taleple birebir aynı yoldan geçer.
   */
  const [iadeAcik, setIadeAcik] = useState(false)
  const [iadeGerekce, setIadeGerekce] = useState('')
  const [iadeIsleniyor, setIadeIsleniyor] = useState(false)

  const iadeTalebiAc = async () => {
    setIadeIsleniyor(true)
    try {
      const res = await fetch('/api/panel/order-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: siparis.id, reason: iadeGerekce.trim() || null }),
      })
      const d = await res.json()
      if (!res.ok) throw new Error(d?.error || 'Talep açılamadı')
      toast(
        'İade talebi açıldı' +
          (d.mailAdresiVar ? ' · müşteriye teyit maili gönderildi' : ' · MAİL GİTMEDİ (adres yok)') +
          (d.sureDoldu ? ` · teslimden bu yana ${d.gecenGun} gün geçmiş` : ''),
        d.sureDoldu ? 'neutral' : 'success'
      )
      setIadeAcik(false)
      setIadeGerekce('')
      router.refresh()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Talep açılamadı', 'danger')
    }
    setIadeIsleniyor(false)
  }


  const [hedefDurum, setHedefDurum] = useState(siparis.durum)
  const [takipNo, setTakipNo] = useState(siparis.takipNo ?? '')
  // Gönderi açılınca sipariş kendiliğinden ilerler; kutu eski durumda kalıyor,
  // kayıtlı takip kodu boş görünüyordu.
  useEffect(() => {
    setHedefDurum(siparis.durum)
    setTakipNo(siparis.takipNo ?? '')
  }, [siparis.durum, siparis.takipNo])
  const [onayAcik, setOnayAcik] = useState(false)
  const [isleniyor, setIsleniyor] = useState(false)

  const durumDegisti = hedefDurum !== siparis.durum
  const takipZorunlu = hedefDurum === 'shipped' && !takipNo.trim()

  const uygula = async () => {
    setIsleniyor(true)
    try {
      // Mevcut admin ucu: geçiş doğrulaması, iptalde iade+stok, kargoda ve
      // teslimde mail tetikleri hep bu uçta — panel yeni mantık yazmaz.
      const res = await fetch(`/api/admin/orders/${siparis.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: hedefDurum,
          ...(takipNo.trim() ? { tracking_number: takipNo.trim() } : {}),
        }),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'Geçiş başarısız')
      toast(`Durum güncellendi${data.mailler?.length ? ' · müşteriye e-posta gitti' : ''}`, 'success')
      setOnayAcik(false)
      router.refresh()
    } catch (e: any) {
      toast(e.message, 'danger')
    }
    setIsleniyor(false)
  }

  const durumRozet = ORDER_STATUS[siparis.durum] ?? { label: siparis.durum, tone: 'neutral' as const }

  // Zaman çizelgesi mevcut alanlardan türetilir.
  const iptalDali = siparis.durum === 'cancelled'
  const adimSirasi = ['pending', 'paid', 'preparing', 'shipped', 'delivered']
  const mevcutIdx = adimSirasi.indexOf(siparis.durum)
  const cizelge = iptalDali
    ? [
        { ad: 'Oluşturuldu', zaman: ts(siparis.createdAt), oldu: true },
        { ad: 'İptal edildi', zaman: ts(siparis.updatedAt), oldu: true },
        ...(siparis.stockRestoredAt ? [{ ad: 'Stok iade edildi', zaman: ts(siparis.stockRestoredAt), oldu: true }] : []),
        ...(siparis.paymentRefundedAt ? [{ ad: 'Ödeme iade edildi', zaman: ts(siparis.paymentRefundedAt), oldu: true }] : []),
      ]
    : [
        { ad: 'Oluşturuldu', zaman: ts(siparis.createdAt), oldu: true },
        { ad: 'Ödendi', zaman: ts(siparis.stockDeductedAt), oldu: mevcutIdx >= 1 },
        { ad: 'Hazırlanıyor', zaman: null, oldu: mevcutIdx >= 2 },
        { ad: 'Kargoda', zaman: siparis.takipNo ? null : null, oldu: mevcutIdx >= 3 },
        { ad: 'Teslim edildi', zaman: ts(siparis.reviewInviteSentAt), oldu: mevcutIdx >= 4 },
      ]

  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link prefetch={false} href="/panel/siparisler" className="flex min-h-[44px] items-center gap-1 text-[13px] text-[var(--p-muted)] hover:text-[var(--p-ink)]">
          <ArrowLeft size={14} /> Siparişler
        </Link>
        <span className="ml-auto flex items-center gap-2">
          <span className="text-[14px] font-semibold">{siparis.no}</span>
          <PBadge tone={durumRozet.tone}>{durumRozet.label}</PBadge>
        </span>
      </div>

      {/* Müşteri maili uyarısı: bu siparişte bilgilendirme mailleri gitmez. */}
      {siparis.mailEngeli && (
        <div className="rounded-[6px] border border-[var(--p-danger)] bg-[#FDECEC] p-4">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--p-danger)]">
            ⚠ Müşteri maili gönderilmiyor
          </p>
          <p className="text-[13px] leading-relaxed text-[var(--p-ink)]">
            {siparis.mailEngeli === 'alici-yok'
              ? 'Bu siparişte geçerli bir müşteri e-postası yok; sipariş/kargo/iptal bildirimleri gönderilemez.'
              : siparis.mailEngeli === 'yonetici-adresi'
                ? 'Müşteri e-postası mağaza bildirim adresiyle aynı. Müşteri maili yöneticiye düşmesin diye gönderim engellendi.'
                : siparis.mailEngeli === 'test-siparisi'
                  ? 'Sipariş numarası test verisi olarak işaretli (NBS-TEST…); müşteri maili gönderilmez.'
                  : 'Son gönderim başarısız oldu; sunucu kayıtlarını kontrol edin.'}
          </p>
        </div>
      )}

      {/* 22 Ara 2026 · Son parça Trendyol'da satılmışken gelen sipariş. */}
      {siparis.stokEksikleri.length > 0 && (
        <div className="rounded-[6px] border border-[var(--p-danger)] bg-[#FDECEC] p-4">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--p-danger)]">
            Stok yetmiyor
          </p>
          <ul className="text-[13px] leading-relaxed text-[var(--p-ink)]">
            {siparis.stokEksikleri.map((k, i) => (
              <li key={i}>
                <strong>{k.ad}</strong>: {k.eksik} adet eksik
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--p-ink)]">
            {siparis.durum === 'pending'
              ? 'Sipariş verildikten sonra satılmış görünüyor. Ödemeyi onaylamadan önce ürünün elinizde olduğuna bakın; yoksa siparişi iptal edip gelen parayı geri gönderin.'
              : 'Satıldığı anda Trendyol\'da tükenmişti. Paketi hazırlamadan önce ürünün elinizde olduğuna bakın; yoksa ürünü siparişten çıkarın ya da siparişi iptal edin. Olmayan parça stoğa geri eklenmez.'}
          </p>
        </div>
      )}

      {/* Faz 28 · Bs bildirimi eşiği.
          Nihai tüketiciye kesilen faturada kimlik numarası zorunlu DEĞİL; tek
          istisna aynı müşteriye aynı gün 5.000 TL (KDV hariç) üzeri satış.
          Numara otomatik toplanmıyor, gerektiğinde bu uyarı çıkıyor. */}
      {siparis.bsUyarisi && (
        <div className="rounded-[6px] border border-[var(--p-warning)]/50 bg-[var(--p-warning-bg)] p-4">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--p-warning)]">
            Bs bildirimi eşiği aşıldı
          </p>
          <p className="text-[13px] leading-relaxed text-[var(--p-ink)]">
            Bu müşteriye aynı gün içinde{' '}
            <strong>{siparis.bsUyarisi.siparisSayisi} siparişte </strong>
            toplam <strong>{formatPrice(siparis.bsUyarisi.gunlukToplam)}</strong> satış yapıldı
            (KDV hariç {formatPrice(siparis.bsUyarisi.matrah)}). Form Bs bildirimi için
            müşteriden <strong>TC kimlik numarası istenmesi gerekebilir</strong>.
            Mali müşavirinize danışın.
          </p>
        </div>
      )}

      {siparis.iptalEdilenKalemler.length > 0 && (
        <PCard title="İptal edilen kalemler">
          <ul className="divide-y divide-[var(--p-line)] text-[13px]">
            {siparis.iptalEdilenKalemler.map((k, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2 py-2">
                <span className="text-[var(--p-ink)]">{k.ad ?? 'Ürün'}</span>
                {k.adet > 1 && <span className="text-[var(--p-muted)]">×{k.adet}</span>}
                {k.sebep && <span className="text-[11px] text-[var(--p-muted)]">· {k.sebep}</span>}
                <span
                  className={`ml-auto tabular-nums ${k.saglayici === 'havale' && !k.gonderildi_at ? 'text-[var(--p-warning)]' : 'text-[var(--p-success)]'}`}
                >
                  {formatPrice(k.iadeTutari)}{' '}
                  {k.saglayici !== 'havale' ? 'iade' : k.gonderildi_at ? 'geri gönderildi' : 'geri gönderilecek'}
                </span>
                <span className="text-[11px] tabular-nums text-[var(--p-muted)]">
                  {new Date(k.zaman).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                </span>
              </li>
            ))}
          </ul>
        </PCard>
      )}

      <PDialog
        open={iptalKalem !== null}
        onClose={() => setIptalKalem(null)}
        title={`"${iptalKalem?.ad}" siparişten çıkarılacak`}
        footer={
          <>
            <PButton variant="ghost" onClick={() => setIptalKalem(null)} disabled={kalemIsleniyor}>
              Vazgeç
            </PButton>
            <PButton variant="danger" onClick={kalemIptalEt} disabled={kalemIsleniyor || !gorusuldu}>
              {kalemIsleniyor ? 'İşleniyor…' : siparis.havale ? 'Siparişten çıkar' : 'Çıkar ve iade et'}
            </PButton>
          </>
        }
      >
        <p className="text-[13px] leading-relaxed">
          {siparis.havale ? (
            <>
              Bu ürün siparişten çıkarılacak, stok geri eklenecek (bizde ve Trendyol&apos;da) ve müşteriye
              açıklayıcı bir e-posta gidecek. Havaleyle ödendi: <strong>bedelini müşterinin hesabına bankadan
              siz göndereceksiniz</strong>; tutar &quot;Havale / EFT&quot; kutusunda durur. Geri alınamaz.
            </>
          ) : (
            <>
              Bu ürün siparişten çıkarılacak, <strong>bedeli karta iade edilecek</strong>, stok geri
              eklenecek (bizde ve Trendyol&apos;da) ve müşteriye açıklayıcı bir e-posta gidecek.
              Geri alınamaz.
            </>
          )}
        </p>
        <label className="mt-3 flex items-start gap-2 rounded-[4px] border border-[var(--p-line)] p-3 text-[13px]">
          <input
            type="checkbox"
            className="mt-0.5"
            checked={gorusuldu}
            onChange={(e) => setGorusuldu(e.target.checked)}
          />
          <span>Müşteriyle görüştüm, bu ürünün çıkarılmasını kabul etti.</span>
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-[12px] text-[var(--p-muted)]">
            Müşteriye yazılacak açıklama (isteğe bağlı)
          </span>
          <PInput
            value={iptalSebep}
            onChange={(e) => setIptalSebep(e.target.value.slice(0, 300))}
            placeholder="Örn: Bu ürünün stoğu tükendi, en kısa sürede yeniden getireceğiz."
          />
        </label>
      </PDialog>

      {/* Faz 33 · müşteri adına iade talebi.
          Panelin iade adımlarının hepsi açık bir talebe bağlı; talebi
          başlatacak düğme yoktu. Yalnız teslim edilmiş siparişte görünür. */}
      {siparis.durum === 'delivered' && (
        <PCard title="İade talebi">
          {siparis.acikTalepVar ? (
            <p className="text-[13px] leading-relaxed text-[var(--p-ink-soft)]">
              Bu siparişte açık bir talep zaten var. Adımları{' '}
              <Link prefetch={false} href="/panel/siparisler?tab=talepler" className="underline">
                Müşteri talepleri
              </Link>{' '}
              sekmesinden yürütün.
            </p>
          ) : (
            <>
              <p className="text-[13px] leading-relaxed text-[var(--p-ink-soft)]">
                Müşteri iade talebini kendi açamadıysa (telefon, e-posta) siz açabilirsiniz.
                Kayıt müşterinin kendi açtığı taleple aynıdır: müşteriye teyit e-postası gider
                ve talep <strong>Müşteri talepleri</strong> sekmesinde işlem bekler.
              </p>
              <PButton className="mt-3" onClick={() => setIadeAcik(true)}>
                Müşteri adına iade talebi aç
              </PButton>
            </>
          )}
        </PCard>
      )}

      <PDialog
        open={iadeAcik}
        onClose={() => setIadeAcik(false)}
        title="Müşteri adına iade talebi açılacak"
        footer={
          <>
            <PButton variant="ghost" onClick={() => setIadeAcik(false)} disabled={iadeIsleniyor}>
              Vazgeç
            </PButton>
            <PButton onClick={iadeTalebiAc} disabled={iadeIsleniyor}>
              {iadeIsleniyor ? 'Açılıyor…' : 'Talebi aç'}
            </PButton>
          </>
        }
      >
        <p className="text-[13px] leading-relaxed">
          Müşteriye <strong>talebinizi aldık</strong> e-postası gider. Para ŞİMDİ iade edilmez;
          sonraki adımları (iade kodu, ürünün teslim alınması, para iadesi) Müşteri talepleri
          sekmesinden siz yürütürsünüz. 14 günlük cayma süresi dolmuş olsa da talep açılır —
          süresi geçmiş bir iadeyi kabul etmek sizin kararınız.
        </p>
        <label className="mt-3 block">
          <span className="mb-1 block text-[12px] text-[var(--p-muted)]">
            Müşterinin söylediği sebep (isteğe bağlı)
          </span>
          <PInput
            value={iadeGerekce}
            onChange={(e) => setIadeGerekce(e.target.value.slice(0, 300))}
            placeholder="Örn: Beden küçük geldi — telefonla bildirdi."
          />
        </label>
      </PDialog>

      {/* Kurumsal fatura bilgisi — yalnız müşteri istediyse (Faz 28). */}
      {siparis.fatura && (
        <div className="rounded-[6px] border border-[var(--p-line)] bg-[var(--p-surface)] p-4">
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[var(--p-muted)]">
            Kurumsal fatura
          </p>
          <dl className="grid grid-cols-1 gap-2 text-[13px] sm:grid-cols-3">
            <div>
              <dt className="text-[11px] text-[var(--p-muted)]">Firma</dt>
              <dd className="mt-0.5 text-[var(--p-ink)]">{siparis.fatura.firma}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[var(--p-muted)]">Vergi dairesi</dt>
              <dd className="mt-0.5 text-[var(--p-ink)]">{siparis.fatura.vergiDairesi}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-[var(--p-muted)]">Vergi no</dt>
              <dd className="mt-0.5 tabular-nums text-[var(--p-ink)]">{siparis.fatura.vergiNo}</dd>
            </div>
          </dl>
        </div>
      )}

      {/* Sipariş/hediye notu — sayfanın altında gözden kaçıyordu (Faz 15).
          Not yoksa kutu hiç basılmaz. */}
      {siparis.hediyeNotu && (
        <div className="rounded-[6px] border border-[#E8C97A] bg-[#FFF8E6] p-4">
          <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8A6D1F]">
            🎁 Sipariş notu
          </p>
          <p className="text-[14px] leading-relaxed text-[#2A1E1E]">{siparis.hediyeNotu}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          {/* Kalemler */}
          <PCard title={`Kalemler (${siparis.items.length})`}>
            <ul className="divide-y divide-[var(--p-line)]/60">
              {siparis.items.map((k, i) => (
                <li key={i} className="flex items-center gap-3 py-2 first:pt-0 last:pb-0">
                  <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-[4px] bg-[var(--p-bg)]">
                    {k.image && <Image src={k.image} unoptimized={isRemoteMedia(k.image)} alt="" width={44} height={44} sizes="44px" className="h-11 w-11 object-cover" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    {k.slug ? (
                      <a href={`/urun/${k.slug}`} target="_blank" rel="noopener noreferrer" className="block text-[13px] text-[var(--p-ink)] hover:text-[var(--p-accent-deep)]">
                        {k.ad} <ExternalLink size={11} className="mb-0.5 inline" />
                      </a>
                    ) : (
                      <span className="block truncate text-[13px]">{k.ad}</span>
                    )}
                    {k.secenek && !k.ad.endsWith(` ${k.secenek}`) && (
                      <span className="mr-2 rounded-[3px] bg-[var(--p-ink)] px-1.5 py-0.5 text-[11px] font-medium text-white">
                        Seçenek: {k.secenek}
                      </span>
                    )}
                    <span className={k.adet > 1 ? 'text-[13px] font-semibold text-[var(--p-danger)]' : 'text-[12px] text-[var(--p-muted)]'}>
                      {k.adet} adet × {formatPrice(k.birim)}
                    </span>
                    {(k.barkod || k.model) && (
                      <span className="block break-words text-[11px] tabular-nums text-[var(--p-ink-soft)]">
                        Barkod {k.barkod ?? '—'}
                        {k.model ? ` · Model ${k.model}` : ''}
                      </span>
                    )}
                  </span>
                  <span className="tabular-nums text-[13px]">{formatPrice(k.adet * k.birim)}</span>
                  {siparis.kalemIptalMumkun && (
                    <button
                      type="button"
                      onClick={() => {
                        setGorusuldu(false)
                        setIptalKalem(k)
                      }}
                      className="shrink-0 text-[11px] text-[var(--p-muted)] underline underline-offset-2 hover:text-[var(--p-danger)]"
                    >
                      iptal
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1.5 border-t border-[var(--p-line)] pt-3 text-[13px]">
              <div className="flex justify-between"><dt className="text-[var(--p-ink-soft)]">Ara toplam</dt><dd className="tabular-nums">{formatPrice(siparis.araToplam)}</dd></div>
              {siparis.indirim > 0 && (
                <div className="flex justify-between text-[var(--p-success)]">
                  <dt>İndirim{siparis.kuponKodu ? ` (${siparis.kuponKodu})` : ''}</dt>
                  <dd className="tabular-nums">-{formatPrice(siparis.indirim)}</dd>
                </div>
              )}
              <div className="flex justify-between"><dt className="text-[var(--p-ink-soft)]">Kargo</dt><dd className="tabular-nums">{siparis.kargo === 0 ? 'Ücretsiz' : formatPrice(siparis.kargo)}</dd></div>
              <div className="flex justify-between border-t border-[var(--p-line)] pt-1.5 font-semibold"><dt>Toplam</dt><dd className="tabular-nums">{formatPrice(siparis.toplam)}</dd></div>
            </dl>
          </PCard>

          {/* Adres + notlar */}
          <PCard title="Teslimat">
            <div className="space-y-2 text-[13px]">
              <p className="font-medium">{siparis.adres?.full_name ?? '—'}</p>
              <p className="text-[var(--p-ink-soft)]">
                {[siparis.adres?.address, siparis.adres?.neighborhood, siparis.adres?.district, siparis.adres?.city, siparis.adres?.zip_code]
                  .filter(Boolean)
                  .join(', ') || '—'}
              </p>
              <p className="text-[var(--p-muted)]">{siparis.adres?.phone ?? ''} · {siparis.email ?? ''}</p>
              {/* Ödeme kimliği: Tosla siparişinde `tosla:<sipariş no>`; ayrıntı
                  "Kart ödemesi" bloğunda. Diğer dolu kimlik 7 Kas 2026 öncesi
                  iyzico siparişidir (eski firma). */}
              {siparis.iyzicoId && !toslaOdemesiMi(siparis.iyzicoId) && (
                <p className="text-[11px] text-[var(--p-muted)]">Kart ödemesi (iyzico, 7 Kas 2026 öncesi): {siparis.iyzicoId}</p>
              )}
            </div>
          </PCard>
        </div>

        <div className="space-y-4">
          {/* Kargo (Faz 10A) — durum akışının hemen üstünde: gönderi buradan
              oluşturulur, durumu ondan sonra kargo olayı ilerletir. */}
          {siparis.havale && (
            <HavaleBlogu
              siparisId={siparis.id}
              siparisNo={siparis.no}
              h={siparis.havale}
              stokEksik={siparis.stokEksikleri.map((k) => k.ad)}
            />
          )}
          {siparis.kart && (
            <KartBlogu k={siparis.kart} siparisId={siparis.id} odenmedi={siparis.durum === 'pending'} />
          )}

          <KargoBlogu {...kargo} />

          {/* Durum akışı */}
          <PCard title="Durum akışı">
            <div className="space-y-3">
              <PSelect value={hedefDurum} onChange={(e) => setHedefDurum(e.target.value)} aria-label="Yeni durum">
                {siparis.secilebilirDurumlar.map((s) => (
                  <option key={s} value={s}>{ORDER_STATUS[s]?.label ?? s}</option>
                ))}
              </PSelect>

              {hedefDurum === 'shipped' && (
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[var(--p-ink-soft)]">
                    Takip numarası <span className="text-[var(--p-danger)]">*</span>
                  </label>
                  <PInput value={takipNo} onChange={(e) => setTakipNo(e.target.value)} placeholder="Kargo takip no" />
                  {takipZorunlu && (
                    <p className="mt-1 text-[11px] text-[var(--p-danger)]">Kargoya verme adımında takip numarası zorunlu.</p>
                  )}
                </div>
              )}

              <PButton
                className="w-full"
                disabled={!durumDegisti || isleniyor || takipZorunlu}
                onClick={() => {
                  if (GERI_ALINAMAZ[hedefDurum]) setOnayAcik(true)
                  else uygula()
                }}
              >
                {isleniyor ? 'Uygulanıyor…' : 'Durumu uygula'}
              </PButton>

              <p className="text-[11px] leading-relaxed text-[var(--p-muted)]">
                Kargo hareket edince durum ve müşteri e-postası kendiliğinden ilerler. Burayı yalnız
                kendiliğinden ilerlemeyen siparişte ya da iptalde kullanın.
              </p>
            </div>
          </PCard>

          {/* Zaman çizelgesi */}
          <PCard title="Zaman çizelgesi">
            <ol className="space-y-2.5">
              {cizelge.map((adim) => (
                <li key={adim.ad} className="flex items-start gap-2.5 text-[13px]">
                  <span
                    className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                      adim.oldu
                        ? 'border-[var(--p-success)] bg-[var(--p-success-bg)] text-[var(--p-success)]'
                        : 'border-[var(--p-line)] text-transparent'
                    }`}
                  >
                    {adim.oldu && <Check size={10} strokeWidth={3} />}
                  </span>
                  <span className={adim.oldu ? 'text-[var(--p-ink)]' : 'text-[var(--p-muted)]'}>
                    {adim.ad}
                    {adim.zaman && <span className="ml-1.5 text-[11px] text-[var(--p-muted)]">{adim.zaman}</span>}
                  </span>
                </li>
              ))}
            </ol>
            {siparis.takipNo && (
              <p className="mt-3 border-t border-[var(--p-line)] pt-2 text-[12px] text-[var(--p-ink-soft)]">
                Takip no: <span className="font-medium">{siparis.takipNo}</span>
              </p>
            )}
          </PCard>
        </div>
      </div>

      {/* Telefonda önce ne paketlenecek ve nereye gidecek görünsün (22 Ara 2026). */}
      {/* Faz 30 · müşteri mail geçmişi.
          "Bildirimler çok çok önemli" — hangisinin gittiği görünmüyordu ve
          ilk gerçek siparişte iki mailin gitmediği ancak sonradan anlaşıldı. */}
      <MailGecmisi
        siparisId={siparis.id}
        gecmis={siparis.mailGecmisi}
        durumlar={siparis.mailDurumlari ?? {}}
        durumKisitli={Boolean(siparis.mailDurumuKisitli)}
        baski={siparis.mailBaskisi ?? null}
        eposta={siparis.email}
        havale={Boolean(siparis.havale)}
      />

      <IcNotlar siparisId={siparis.id} notlar={siparis.icNotlar ?? []} />

      {/* Geri alınamaz geçiş onayı */}
      <PDialog
        open={onayAcik}
        onClose={() => setOnayAcik(false)}
        title={`${ORDER_STATUS[hedefDurum]?.label ?? hedefDurum} — emin misiniz?`}
        footer={
          <>
            <PButton variant="ghost" onClick={() => setOnayAcik(false)}>Vazgeç</PButton>
            <PButton variant={hedefDurum === 'cancelled' ? 'danger' : 'primary'} onClick={uygula} disabled={isleniyor}>
              {isleniyor ? 'Uygulanıyor…' : 'Evet, uygula'}
            </PButton>
          </>
        }
      >
        {hedefDurum === 'cancelled' && kargo.gonderi?.durum === 'kayip' && (
          <p className="mb-3 text-[13px] font-medium text-[var(--p-ink)]">
            Paket kayıp görünüyor: içindeki ürünler stoğa geri eklenmez.
          </p>
        )}
        {hedefDurum === 'cancelled' && siparis.durum === 'shipped' && kargo.gonderi?.durum !== 'kayip' && (
          <p className="mb-3 rounded-[4px] bg-[var(--p-danger-bg)] px-3 py-2 text-[var(--p-danger)]">
            Sipariş &quot;Kargoda&quot; görünüyor. Paket gerçekten yola çıktıysa iptal etmeyin: para geri verilir,
            ürün de müşteriye gider.
          </p>
        )}
        <p>
          {hedefDurum === 'cancelled' && siparis.havale
            ? siparis.havale.durum === 'pending'
              ? 'Ödemesi gelmemiş havale siparişi iptal edilecek; müşteriye iptal maili gider. Bu geçiş geri alınamaz.'
              : 'Sipariş iptal edilecek, stok geri yüklenecek ve müşteriye iptal maili gider. Havale ile ödendiği için para otomatik dönmez: tutarı müşterinin para gönderdiği hesaba bankadan gönderin, sonra "Havale / EFT" kutusundaki "Para geri gönderildi"ye basın. Bu geçiş geri alınamaz.'
            : hedefDurum === 'cancelled' && siparis.kart && siparis.kart.durum !== 'odendi'
              ? siparis.kart.durum === 'bekliyor'
                ? 'Bu kart siparişinin sonucu henüz gelmedi; müşteri şu an ödeme sayfasında olabilir. İptal ederseniz ve ödeme yine de tamamlanırsa size uyarı gelir, tutarı Tosla İşim panelinden iade etmeniz gerekir. Bu geçiş geri alınamaz.'
                : 'Ödemesi tamamlanmamış kart siparişi iptal edilecek; karttan çekim olmadığı için iade gerekmez. Bu geçiş geri alınamaz.'
              : GERI_ALINAMAZ[hedefDurum]}
        </p>
      </PDialog>
    </div>
  )
}
