import Link from 'next/link'
import { dugmeSinifi } from '@/components/ui/Button'
import { redirect } from 'next/navigation'
import GiftBoxAnimation from '@/components/store/GiftBoxAnimation'
import SiparisNoKarti from '@/components/store/SiparisNoKarti'
import HavaleBilgiKarti from '@/components/store/HavaleBilgiKarti'
import { createServiceClient } from '@/lib/supabase/service'
import { ibanBicimle } from '@/lib/odeme/havale'
import { BaglamliSaticiPuaniSatiri } from '@/components/store/SaticiPuaniContext'
import SepetiBosalt from '@/components/store/SepetiBosalt'
import { KART_SIPARIS_DESENI } from '@/lib/tosla/ortak'
import { whatsappUrl } from '@/lib/contact'
import { havaleGecikmeGunu, sonOdemeGunu } from '@/lib/orders/havaleTakibi'
import { havaleMi, type SiparisSatiri } from '@/lib/orders/siparisTipi'
import { takipDurumu } from '@/lib/orders/takipDurumu'

export const dynamic = 'force-dynamic'

type Okunan = { sonuc: 'bulundu'; order: SiparisSatiri } | { sonuc: 'yok' } | { sonuc: 'okunamadi' }

/**
 * Yalnız durum, tutar ve satıcının hesap bilgisi okunur — müşterinin adı,
 * adresi gibi kişisel veri bu sayfaya hiç gelmez.
 */
async function siparisiOku(siparisNo: string): Promise<Okunan> {
  try {
    const { data, error } = await createServiceClient()
      .from('orders')
      .select('order_number, status, total, metadata, created_at, iyzico_payment_id, payment_refunded_at')
      .eq('order_number', siparisNo)
      .maybeSingle()
    if (error) return { sonuc: 'okunamadi' }
    return data ? { sonuc: 'bulundu', order: data as SiparisSatiri } : { sonuc: 'yok' }
  } catch {
    return { sonuc: 'okunamadi' }
  }
}

/**
 * Sipariş sonrası sayfa.
 *
 * KARARI ADRES DEĞİL KAYIT VERİR (22 Ara 2026). Sayfa, okuyamadığı her durumda
 * "Ödemeniz başarıyla tamamlandı" yazıyordu: iptal edilmiş, reddedilmiş ve hiç
 * olmayan siparişte de. Ödeme cümlesi artık yalnız sunucunun ödendiğini
 * gördüğü siparişte çıkar; adresten gelen metin sayfaya basılmaz.
 */
export default async function SiparisTamamlandiPage({
  searchParams,
}: {
  searchParams: Promise<{ siparis?: string; odeme?: string }>
}) {
  const { siparis, odeme } = await searchParams
  const no = typeof siparis === 'string' && KART_SIPARIS_DESENI.test(siparis) ? siparis : null
  const okunan: Okunan = no ? await siparisiOku(no) : { sonuc: 'yok' }

  if (!no || okunan.sonuc !== 'bulundu') {
    return (
      <Bilgi baslik="Siparişinizi burada gösteremiyoruz" no={no}>
        {okunan.sonuc === 'okunamadi' && odeme === 'havale'
          ? 'Havale/EFT ile sipariş verdiyseniz ödeme bilgileri e-postanıza gönderildi. '
          : ''}
        Sipariş numaranız ve e-posta adresinizle siparişinizin durumunu kargo takip sayfasından
        görebilirsiniz.
      </Bilgi>
    )
  }

  const { order } = okunan
  if (order.status === 'cancelled') {
    return (
      <Bilgi baslik="Bu sipariş iptal edildi" no={no} yaz>
        Ödeme yaptıysanız ya da bir sorunuz varsa bize yazın.
      </Bilgi>
    )
  }

  if (order.status === 'pending') {
    const h = order.metadata?.havale
    if (!havaleMi(order) || !h) redirect(`/odeme/basarisiz?siparis=${no}`)

    const sonGun = sonOdemeGunu(order)
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center">
        <h1 className="font-heading text-[34px] lg:text-[40px] font-medium text-ink mb-3">
          Siparişiniz Alındı
        </h1>
        <p className="text-[15px] font-body text-ink-soft mb-6 leading-relaxed">
          Ödemenizi aşağıdaki hesaba havale/EFT ile gönderdiğinizde siparişinizi onaylayıp
          kargoya hazırlıyoruz. Onaylandığında size{' '}
          <span className="whitespace-nowrap">e-posta</span> göndereceğiz.
        </p>
        <HavaleBilgiKarti
          siparisNo={no}
          tutar={Number(order.total) || 0}
          alici={String(h.alici ?? '')}
          banka={String(h.banka ?? '')}
          iban={ibanBicimle(String(h.iban ?? ''))}
        />
        <p className="text-[14px] font-body text-ink-soft mb-2 leading-relaxed">
          <strong>Açıklama alanına yalnız sipariş numaranızı yazın;</strong> ödemenizi bununla
          eşleştiriyoruz.{' '}
          {sonGun &&
            (havaleGecikmeGunu(order) > 0
              ? `Ödeme günü ${sonGun} idi; göndermeden önce bize yazın, ürünlerinizin hazır olduğunu teyit edelim.`
              : `Ödemenizi ${sonGun} gününe kadar yapmanızı rica ederiz.`)}
        </p>
        {/* 8 Kas 2026: ödemeyi göndermeden önceki son güven anı (bağlamdan;
            puan yoksa satır basılmaz, boşluk değişmez). */}
        <div className="mb-8 space-y-5">
          <p className="text-[13px] font-body leading-relaxed text-muted">
            Bu bilgiler e-postanıza da gönderildi — birkaç dakika içinde gelmezse gereksiz (spam)
            klasörünü kontrol edin.
          </p>
          <BaglamliSaticiPuaniSatiri />
        </div>
        <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
          <Link
            prefetch={false}
            href="/urunler"
            className={dugmeSinifi('outline', 'md')}
          >
            Alışverişe devam et
          </Link>
        </div>
      </div>
    )
  }

  // Ödemesi alınmış sipariş.
  const durum = takipDurumu(order)
  const yeni = ['paid', 'preparing'].includes(String(order.status))
  return (
    <div className="max-w-lg mx-auto px-4 py-20 text-center">
      {!havaleMi(order) && <SepetiBosalt siparisNo={no} />}
      <div className="mb-6">
        <GiftBoxAnimation />
      </div>
      <h1 className="font-heading text-[34px] lg:text-[40px] font-medium text-ink mb-3">
        {yeni ? 'Siparişiniz Alındı' : durum.baslik}
      </h1>
      <p className="text-[15px] font-body text-ink-soft mb-4 leading-relaxed">
        {yeni
          ? `${havaleMi(order) ? 'Havale/EFT ödemeniz hesabımıza ulaştı.' : 'Ödemeniz başarıyla tamamlandı.'} Siparişinizi hazırlayıp kargoya vereceğiz.`
          : (durum.mesaj ?? 'Güncel durumu kargo takip sayfasından görebilirsiniz.')}
        {yeni && durum.tahminiTeslim && (
          <>
            <br />
            Tahmini teslim: <strong className="font-medium text-ink">{durum.tahminiTeslim}</strong>
          </>
        )}
      </p>
      {/* Faz 11C: onay maili ulaşmazsa müşterinin elindeki tek kayıt bu
          ekran — numara büyük, kopyalanabilir, "not alın" uyarılı ve mail
          gelmezse tekrar gönderme düğmeli. */}
      <SiparisNoKarti orderNumber={no} />
      <p className="text-[13px] font-body leading-relaxed text-muted mb-8">
        Sipariş onay e-postası kayıtlı adresinize gönderildi — birkaç dakika içinde
        gelmezse gereksiz (spam) klasörünü kontrol edin.
      </p>
      <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
        {/* 24 Kas 2026: birincil eylem "Siparişlerim" idi; üyeliksiz müşteri
            (çoğunluk) giriş ekranına düşüyordu. Takip sayfası üyelik
            istemez ve sipariş numarası hazır gelir. */}
        <Link prefetch={false} href={`/kargo-takip?no=${no}`} className={dugmeSinifi('primary', 'md')}>
          Siparişimi takip et
        </Link>
        <Link prefetch={false} href="/urunler" className={dugmeSinifi('outline', 'md')}>
          Alışverişe devam et
        </Link>
      </div>
      <p className="mt-5 text-[13px] font-body text-muted">
        Üyeyseniz siparişiniz{' '}
        <Link
          prefetch={false}
          href="/hesabim"
          className="text-ink-soft underline underline-offset-4 hover:text-ink"
        >
          Hesabım
        </Link>{' '}
        sayfasında da görünür.
      </p>
    </div>
  )
}

/** Ödeme cümlesi olmayan hâller: bulunamayan, okunamayan ve iptal edilmiş sipariş. */
function Bilgi({
  baslik,
  no,
  yaz = false,
  children,
}: {
  baslik: string
  no: string | null
  yaz?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="max-w-lg mx-auto px-4 py-20 text-center">
      <h1 className="font-heading text-[32px] font-medium leading-tight text-ink mb-3">{baslik}</h1>
      <p className="text-[15px] font-body text-ink-soft mb-8 leading-relaxed">{children}</p>
      <div className="flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
        {yaz && (
          <a
            href={whatsappUrl(no ? `Sipariş numaram: ${no}` : undefined)}
            target="_blank"
            rel="noopener noreferrer"
            className={dugmeSinifi('primary', 'md')}
          >
            WhatsApp&apos;tan yazın
          </a>
        )}
        <Link
          prefetch={false}
          href={`/kargo-takip${no ? `?no=${no}` : ''}`}
          className={dugmeSinifi(yaz ? 'outline' : 'primary', 'md')}
        >
          Kargo takip
        </Link>
        <Link prefetch={false} href="/urunler" className={dugmeSinifi('ghost', 'md', 'underline underline-offset-4')}>
          Alışverişe devam et
        </Link>
      </div>
    </div>
  )
}
