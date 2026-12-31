import Link from 'next/link'
import { redirect } from 'next/navigation'
import KartDenemesiniSil from '@/components/store/odeme/KartDenemesiniSil'
import { dugmeSinifi } from '@/components/ui/Button'
import { Clock, XCircle } from 'lucide-react'
import { whatsappUrl } from '@/lib/contact'
import { TRENDYOL_MAGAZA_URL } from '@/lib/kanallar'
import { havaleHazirMi, havaleIndirimiAktifMi } from '@/lib/odeme/havale'
import { havaleAyariOku } from '@/lib/odeme/havaleAyari'
import type { SiparisSatiri } from '@/lib/orders/siparisTipi'
import { createServiceClient } from '@/lib/supabase/service'
import { bankaYanitiAciklamasi, kartSistemindenOlabilir } from '@/lib/tosla/bankaYaniti'
import { KART_SIPARIS_DESENI } from '@/lib/tosla/ortak'

export const dynamic = 'force-dynamic'

async function siparisiOku(no: string): Promise<Pick<SiparisSatiri, 'status' | 'metadata'> | null> {
  try {
    const { data } = await createServiceClient()
      .from('orders')
      .select('status, metadata')
      .eq('order_number', no)
      .maybeSingle()
    return data as Pick<SiparisSatiri, 'status' | 'metadata'> | null
  } catch {
    return null
  }
}

/**
 * Kartla ödeme sonucu (12 Kas 2026 · Tosla).
 *
 * İki ayrı durum, iki ayrı söz:
 *  - Banka reddetti / ödeme tamamlanmadı → "tekrar deneyin".
 *  - Sonuç belirsiz (dönüş yarıda kaldı, sorgu cevap vermedi, tutar
 *    incelemede) → ödeme alınmış OLABİLİR. "Tekrar deneyin" denirse müşteri
 *    ikinci kez ödeyebilir; bu yüzden önce sonucu kontrol etmesi istenir.
 *
 * 22 Ara 2026: karar ve bankanın yanıtı sipariş KAYDINDAN okunur (metadata.kart).
 * Eskiden adresle taşınıyordu: herkes mağaza adına metin bastırabiliyordu.
 * Kontrol ekranı müşteriyi ertesi sabaha kadar bekletiyor, hiç gitmeyen bir
 * e-postayı da vaat ediyordu; artık sonucu o anda soran düğme var.
 */
export default async function BasarisizPage({
  searchParams,
}: {
  searchParams: Promise<{ durum?: string; siparis?: string }>
}) {
  const { durum, siparis } = await searchParams
  const siparisNo = typeof siparis === 'string' && KART_SIPARIS_DESENI.test(siparis) ? siparis : null
  const order = siparisNo ? await siparisiOku(siparisNo) : null
  const kart = order?.metadata?.kart ?? null
  if (siparisNo && order && !['pending', 'cancelled'].includes(String(order.status))) {
    redirect(`/siparis-tamamlandi?siparis=${siparisNo}&odeme=kart`)
  }

  const reddedildi = kart?.durum === 'basarisiz'
  const inceleme = kart?.durum === 'inceleme'
  if (!reddedildi && order?.status !== 'cancelled' && (durum === 'kontrol' || kart)) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-6">
          <Clock size={30} className="text-amber-700" />
        </div>
        <h1 className="font-heading text-[32px] text-ink mb-3">Ödemeniz Kontrol Ediliyor</h1>
        <p className="text-[15px] font-body text-ink-soft mb-4 leading-relaxed">
          {inceleme
            ? 'Ödemenizin sonucunu inceliyoruz. Yeni bir ödeme yapmayın; sonucu öğrenmek için sipariş numaranızla bize yazabilirsiniz.'
            : `Ödemenizin sonucunu bankadan henüz alamadık. ${
                siparisNo ? 'Birkaç saniye bekleyip aşağıdaki düğmeyle yeniden kontrol edin. ' : ''
              }Ödemeyi tamamladıysanız yeniden ödemeyin; sonuç gelince siparişiniz onaylanır ve size e-posta göndeririz. Tamamlamadan çıktıysanız sepetinizden yeniden sipariş verebilirsiniz.`}
        </p>
        {siparisNo && (
          <p className="text-[13px] font-body text-ink-soft mb-8">
            Sipariş numaranız: <span className="font-mono text-ink">{siparisNo}</span>
          </p>
        )}
        <div className="mx-auto flex max-w-[340px] flex-col items-stretch gap-3">
          {siparisNo && !inceleme && (
            /* Düz bağlantı: bankaya soran uç, önceden yüklenmemeli. */
            <a
              href={`/api/payment/tosla-donus?OrderId=${siparisNo}`}
              className={dugmeSinifi('primary', 'md')}
            >
              Sonucu şimdi kontrol et
            </a>
          )}
          <a
            href={whatsappUrl(siparisNo ? `Ödememin sonucunu öğrenmek istiyorum. Sipariş numaram: ${siparisNo}` : undefined)}
            target="_blank"
            rel="noopener noreferrer"
            className={dugmeSinifi('outline', 'md')}
          >
            WhatsApp&apos;tan yazın
          </a>
          <Link
            prefetch={false}
            href="/urunler"
            className={dugmeSinifi('ghost', 'md', 'underline underline-offset-4')}
          >
            Alışverişe devam et
          </Link>
        </div>
      </div>
    )
  }

  // 21 Kas 2026: bankanın İngilizce kısa yanıtı ("Transaction is not valid.")
  // müşteriye ne yapacağını söylemiyordu; Türkçe açıklama önce gelir.
  const bankaNedeni = kart?.banka_mesaji ?? null
  const bankaKodu = kart?.banka_kodu ?? null
  const aciklama = bankaYanitiAciklamasi(bankaKodu, bankaNedeni)

  // 31 Ara 2026: ret bizim tarafımızdan da kaynaklanıyor olabilir (kod 12, 3D
  // yanıtı okunamadı). İki ayrı müşteri üçer kez denedi, hiçbiri geçmedi:
  // burada "tekrar dene" değil, siparişi bitiren yol öne çıkar.
  const sistemden = reddedildi && kartSistemindenOlabilir(bankaKodu, bankaNedeni)
  // Panelde açık bir havale indirimi varsa burada da söylenir: kartı geçmeyen
  // müşteri ikinci yolun daha uygun olduğunu ödeme adımına dönmeden görsün.
  const havaleAyari = reddedildi ? await havaleAyariOku() : null
  const havaleOrani =
    havaleHazirMi(havaleAyari) && havaleIndirimiAktifMi(havaleAyari, new Date()) ? havaleAyari.indirimOrani : 0
  const havaleNotu = havaleOrani > 0 ? ` Havale/EFT ile ödemede %${havaleOrani} ek indirim uygulanır.` : ''
  const tekrarDene = (
    <Link prefetch={false} href="/odeme" className={dugmeSinifi(sistemden ? 'outline' : 'primary', 'md')}>
      {sistemden ? 'Kartla yeniden dene' : 'Tekrar Dene'}
    </Link>
  )
  /* 21 Kas 2026: kartı reddedilen müşteriye ikinci yol tek tıkla —
     ödeme adımı havale/EFT seçili açılır (sepet aynı kalır). */
  const havaleIleOde = (
    <Link
      prefetch={false}
      href="/odeme?yontem=havale"
      className={dugmeSinifi(sistemden ? 'primary' : 'outline', 'md')}
    >
      Havale / EFT ile öde
    </Link>
  )

  return (
    <div className="max-w-lg mx-auto px-4 py-20 text-center">
      {(reddedildi || order?.status === 'cancelled') && <KartDenemesiniSil />}
      <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
        <XCircle size={32} className="text-red-600" />
      </div>
      <h1 className="font-heading text-[32px] text-ink mb-3">
        {sistemden ? 'Kartla ödeme tamamlanamadı' : 'Ödeme Başarısız'}
      </h1>
      <p className="text-[15px] font-body text-ink-soft mb-3 leading-relaxed">
        {sistemden
          ? `Kartınızdan çekim yapılmadı; sepetiniz ve indiriminiz duruyor. Siparişinizi beklemeden tamamlamak için havale/EFT ile ödeyebilirsiniz.${havaleNotu}`
          : `Ödeme işlemi tamamlanamadı${
              reddedildi ? '; kartınızdan çekim yapılmadı' : ''
            }. Kart bilgilerinizi kontrol edip tekrar deneyebilir, farklı bir kart kullanabilir ya da havale/EFT ile ödeyebilirsiniz.${havaleNotu}`}
      </p>
      {aciklama && (
        <p className="text-[15px] font-body text-ink mb-3 leading-relaxed">{aciklama}</p>
      )}
      {bankaNedeni && (
        <p className="text-[13px] font-body text-ink-soft mb-8">
          Bankanın yanıtı: {bankaNedeni}
          {bankaKodu ? ` (kod ${bankaKodu})` : ''}
        </p>
      )}
      <div className={`mx-auto flex max-w-[340px] flex-col items-stretch gap-3 ${bankaNedeni ? '' : 'mt-5'}`}>
        {sistemden ? (
          <>
            {havaleIleOde}
            {tekrarDene}
          </>
        ) : (
          <>
            {tekrarDene}
            {havaleIleOde}
          </>
        )}
        <a
          href={whatsappUrl(
            siparisNo
              ? `Kartla ödeme yapamadım. Sipariş numaram: ${siparisNo}`
              : 'Kartla ödeme yapamadım, yardımcı olur musunuz?'
          )}
          target="_blank"
          rel="noopener noreferrer"
          className={dugmeSinifi('ghost', 'md', 'underline underline-offset-4')}
        >
          Yardım için WhatsApp&apos;tan yazın
        </a>
        <Link
          prefetch={false}
          href="/urunler"
          className={dugmeSinifi('ghost', 'md', 'underline underline-offset-4')}
        >
          Alışverişe devam et
        </Link>
      </div>
      {sistemden && (
        <p className="mt-6 text-[13px] font-body text-ink-soft leading-relaxed">
          Kartla ödemek isterseniz ürünlerimiz{' '}
          <a
            href={TRENDYOL_MAGAZA_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4 hover:text-ink"
          >
            Trendyol mağazamızda
          </a>{' '}
          da satışta.
        </p>
      )}
    </div>
  )
}
