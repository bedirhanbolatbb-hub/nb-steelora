import type { Metadata } from 'next'
import Link from 'next/link'
import LegalPageLayout from '@/components/store/LegalPageLayout'
import JsonLd from '@/components/seo/JsonLd'
import { sssTamami } from '@/lib/legal/sss'
import { RENK_GARANTISI_ANAHTARI, renkGarantisiKodlari } from '@/lib/legal/renkGarantisi'
import { saticiPuaniOku } from '@/lib/metin/saticiPuani'
import { getSiteContent } from '@/lib/supabase/content'
import { kartOdemesiAcikMi } from '@/lib/tosla/client'
import { ORG_NAME, SITE_URL, sayfaUstVerisi } from '@/lib/seo'

export const metadata: Metadata = sayfaUstVerisi({
  baslik: 'Sık Sorulan Sorular',
  aciklama: 'Çelik takı kararır mı, suyla teması sorun olur mu, iade nasıl yapılır, kargo ücreti var mı — en çok sorulanların cevapları.',
  yol: '/sss',
})

/**
 * Sık sorulan sorular (Faz 11A).
 *
 * Sayfa 404 veriyordu ama müşteri bu soruları soruyor; cevaplar sitede
 * dağınık hâlde (bakım cümleleri ürün sayfasında, iade koşulları kargo-iade
 * sayfasında) duruyordu. Tek yerde toplandı.
 *
 * İçerik lib/legal/sss.ts'ten gelir ve YALNIZ mevcut yayın metinlerinden
 * türer — yeni vaat yazılmaz. Aynı kaynak ürün sayfası akordeonunu da besler.
 */
export default async function SssPage() {
  // Ödeme cevabı kart (Tosla) açık mı sorusuna göre seçilir (12 Kas 2026).
  const icerik = await getSiteContent()
  const SSS_TAMAMI = sssTamami(
    kartOdemesiAcikMi(),
    saticiPuaniOku(icerik),
    renkGarantisiKodlari(icerik[RENK_GARANTISI_ANAHTARI]).size > 0
  )
  return (
    <>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          // FAQPage bir WebPage türüdür; diğer dokuz belge sayfasının taşıdığı
          // kimlik alanları burada da bulunmalı (Faz 11F kapanış denetimi).
          '@id': `${SITE_URL}/sss`,
          url: `${SITE_URL}/sss`,
          name: 'Sık Sorulan Sorular',
          inLanguage: 'tr-TR',
          isPartOf: { '@type': 'WebSite', name: ORG_NAME, url: SITE_URL },
          publisher: { '@type': 'Organization', name: ORG_NAME, url: SITE_URL },
          mainEntity: SSS_TAMAMI.map((s) => ({
            '@type': 'Question',
            name: s.soru,
            acceptedAnswer: { '@type': 'Answer', text: s.cevap },
          })),
        }}
      />
      <LegalPageLayout eyebrow="Yardım" title="Sık Sorulan Sorular" path="/sss" semaTipi={null}>
        <div className="space-y-8">
          {SSS_TAMAMI.map((s) => (
            <section key={s.soru}>
              <h2 className="font-heading text-[20px] font-light text-ink">{s.soru}</h2>
              <p className="mt-2 font-body text-[14px] leading-relaxed text-ink-soft">{s.cevap}</p>
            </section>
          ))}
        </div>

        <p className="mt-12 border-t border-line pt-6 font-body text-[13px] text-ink-soft">
          Aradığınız cevabı bulamadıysanız{' '}
          <Link prefetch={false} href="/iletisim" className="text-accent-deep underline underline-offset-4">
            bize yazın
          </Link>
          . Kargo ve iade koşullarının tamamı{' '}
          <Link prefetch={false} href="/kargo-ve-iade" className="text-accent-deep underline underline-offset-4">
            Kargo, İade ve Değişim
          </Link>{' '}
          sayfasında.
        </p>
      </LegalPageLayout>
    </>
  )
}
