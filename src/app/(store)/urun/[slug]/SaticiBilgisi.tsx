import Link from 'next/link'
import { ORG_NAME } from '@/lib/seo'

/**
 * "Satıcı ve gönderici: NB Steelora" (27 Ara 2026, BB'nin isteği).
 *
 * Satıcının kayıtlı unvanı, adresi ve e-postası ilandan ÇIKARILMAZ: uzaktan
 * satışta ilanda yazması istenir (Uzaktan İletişim Araçları Yoluyla Piyasaya Arz
 * Edilen Ürünlerin PGD Yönetmeliği m.6). Marka öndedir, künye bir dokunuşla açılır;
 * içerik her zaman sayfanın içindedir. Kaynak: panel → Ayarlar (satıcı künyesi).
 */
export default function SaticiBilgisi({
  unvan,
  adres,
  eposta,
}: {
  unvan?: string | null
  adres?: string | null
  eposta?: string | null
}) {
  const kunye = [unvan, adres, eposta].map((x) => x?.trim()).filter((x): x is string => !!x)
  return (
    <div className="flex gap-4 py-2">
      <dt className="w-[7.5rem] shrink-0 text-muted">Satıcı ve gönderici</dt>
      <dd className="min-w-0 text-ink">
        {ORG_NAME}
        {kunye.length > 0 && (
          <details className="text-[13px] text-ink-soft">
            <summary className="-my-1 cursor-pointer list-none py-2 underline decoration-line-strong underline-offset-4 [&::-webkit-details-marker]:hidden">
              Satıcı bilgileri
            </summary>
            {kunye.map((x) => (
              <span key={x} className="block">
                {x}
              </span>
            ))}
            <Link prefetch={false} href="/iletisim" className="inline-block py-2 underline underline-offset-4">
              İletişim ve kayıt bilgileri
            </Link>
          </details>
        )}
      </dd>
    </div>
  )
}
