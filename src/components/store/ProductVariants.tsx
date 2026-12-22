import Image from 'next/image'
import Link from 'next/link'
import { IMAGE_QUALITY, gorselBoyutu, isRemoteMedia } from '@/lib/images'
import { RENK_SUZGECI } from '@/lib/catalog/renk'
import { metalRengi } from '@/lib/catalog/urunBilgisi'
import type { VariantMember } from '@/lib/catalog/variantGroup'
import { adHarfi } from '@/lib/catalog/variants'
import SecenekGrubu from './SecenekGrubu'

type Props = {
  members: VariantMember[]
  currentId: string
  /** 'chips' beden gibi etiketli gruplar için, 'thumbnails' görselle ayrışanlar için. */
  variant: 'chips' | 'thumbnails'
  /** Yüzükte "Ölçü rehberi" bağlantısı basılır. */
  yuzuk?: boolean
  /** Satışta tek ölçüsü kalan yüzüğün numarası: seçilecek bir şey yok ama ölçü yazılı kalır. */
  tekOlcu?: string | null
  /** Satıştan kalkan ürünün sayfasında kullanılan başlık; tek seçenek kalsa da basılır. */
  baslik?: string
}

/**
 * Aynı gruptaki diğer ürünler. Seçim, üyenin kendi sayfasına normal bir
 * bağlantıyla gider: URL değişir, her ürünün kendi sayfası erişilir kalır.
 * Geçmişe EKLENMEZ (`replace`, 22 Ara 2026): 6 → 9 → 8 numara denenince listeye
 * dönmek için dört kez geri basmak gerekiyordu. Sepete ekleme her zaman
 * görüntülenen tekil ürünün id'si ile.
 *
 * Faz 11A: HER İKİ tür de satın alma kolonunda durur. Görselle ayrışan gruplar
 * (harf kolyeleri, renk seçenekleri) eskiden galerinin altındaydı; müşteri diğer
 * seçeneği göremeden sepete ekle düğmesine bakıyordu. 22 Ara 2026: fiyatın
 * hemen altında, düğmenin üstünde — seçim, basılacak düğmenin yanında.
 *
 * 24 Kas 2026 tasarım denetimi (yüzük): beden seçince sayfa BAŞA atıyordu —
 * her beden ayrı adres, bağlantı da sayfayı en üste kaydırıyordu; beden satırı
 * katlamada kesiliyor, müşteri seçtiğini göremiyordu. `scroll={false}` ile
 * konum korunur. Düğmeler 48 px, seçili beden dolu mürekkep; hangi bedenin
 * sepete gideceği etikette yazıyla da söylenir. Numaraların mm karşılığı
 * BASILMAZ: elimizde tedarikçiden doğrulanmış ölçü yok, uydurulmaz.
 */
export default function ProductVariants({
  members,
  currentId,
  variant,
  yuzuk = false,
  tekOlcu = null,
  baslik,
}: Props) {
  if (members.length < 2 && !tekOlcu && !(baslik && members.length > 0)) return null
  const cip = variant === 'chips' || Boolean(tekOlcu)
  const secili = members.find((m) => m.id === currentId)
  const olcu = tekOlcu ?? secili?.variant_label
  const etiketAdi = yuzuk ? 'Yüzük ölçüsü' : members.some((m) => adHarfi(m.display_title)) ? 'Harf' : 'Beden'

  // Etiketsiz grupta küçük resimlerin adı aynıydı; rengi bilinen üyede renk söylenir.
  const renk = new Map(
    members.map((m) => {
      const r = metalRengi(m.trendyol_title)
      return [m.id, r && RENK_SUZGECI.find((x) => x.value === r)?.label]
    })
  )
  const renkleAyrisir = members.every((m) => renk.get(m.id)) && new Set(renk.values()).size > 1

  return (
    <div
      // Çıpa: yapışkan çubuk bedenli üründe ilk basışta buraya kaydırıp vurguluyor,
      // listedeki seçenekli kart da ürün sayfasını buradan açıyor (harf kolyesi dâhil).
      id="beden-secimi"
      className="mt-4 scroll-mt-12"
    >
      {cip ? (
        <div className={`flex items-baseline justify-between gap-3 font-body ${members.length > 0 ? 'mb-2.5' : ''}`}>
          <p id="secenek-etiketi" className="text-[13px] text-ink-soft">
            {baslik ?? etiketAdi}
            {olcu && (
              <>
                : <span className="font-medium text-ink">{olcu}</span>
              </>
            )}
            {tekOlcu && ' · satıştaki tek ölçü'}
          </p>
          {yuzuk && (
            <Link
              prefetch={false}
              href="/blog/yuzuk-olcusu-nasil-belirlenir"
              className="-my-3 py-3 text-[13px] text-accent-deep underline underline-offset-4 transition-colors hover:text-ink"
            >
              Ölçü rehberi
            </Link>
          )}
        </div>
      ) : (
        <p id="secenek-etiketi" className="mb-2.5 font-body text-[13px] text-ink-soft">
          {baslik ?? (renkleAyrisir && secili ? 'Renk' : `Seçenekler (${members.length})`)}
          {!baslik && renkleAyrisir && secili && (
            <>
              : <span className="font-medium text-ink">{renk.get(secili.id)}</span>
            </>
          )}
        </p>
      )}

      {members.length === 0 ? null : cip ? (
        <SecenekGrubu seciliId={currentId} etiketId="secenek-etiketi" className="flex flex-wrap gap-2">
          {members.map((member) => {
            const isCurrent = member.id === currentId
            const outOfStock = member.trendyol_stock === 0
            return (
              <Link
                prefetch={false}
                key={member.id}
                href={`/urun/${member.slug}`}
                replace
                // Konum korunur: beden değişince sayfa başa atmaz.
                scroll={false}
                aria-current={isCurrent ? 'page' : undefined}
                aria-label={`${yuzuk ? 'Ölçü' : etiketAdi} ${member.variant_label}${outOfStock ? ', tükendi' : ''}`}
                className={`inline-flex min-h-[48px] min-w-[48px] items-center justify-center rounded-[4px] border px-3 font-body text-[15px] transition-colors ${
                  isCurrent
                    ? 'border-ink bg-ink font-medium text-white'
                    : 'border-line-strong text-ink hover:border-ink'
                } ${outOfStock ? 'opacity-40' : ''}`}
              >
                <span className={outOfStock ? 'line-through' : undefined}>{member.variant_label}</span>
              </Link>
            )
          })}
        </SecenekGrubu>
      ) : (
        // Kenar payı: odak halkası kaydırılan kutuda kesilmesin.
        <SecenekGrubu
          seciliId={currentId}
          etiketId="secenek-etiketi"
          className="-m-1 flex gap-2 overflow-x-auto p-1"
        >
          {members.map((member, i) => {
            const isCurrent = member.id === currentId
            const outOfStock = member.trendyol_stock === 0
            const image = member.display_images?.[0]
            return (
              <Link
                prefetch={false}
                key={member.id}
                href={`/urun/${member.slug}`}
                replace
                scroll={false}
                aria-current={isCurrent ? 'page' : undefined}
                aria-label={[
                  renk.get(member.id) ?? member.display_title,
                  `${i + 1}. seçenek`,
                  ...(outOfStock ? ['tükendi'] : []),
                ].join(', ')}
                className={`relative w-14 h-[68px] shrink-0 bg-surface-muted overflow-hidden rounded-[3px] border-2 transition-colors ${
                  isCurrent ? 'border-ink' : 'border-transparent hover:border-line-strong'
                }`}
              >
                {image && (
                  <Image
                    src={gorselBoyutu(image, 128)}
                    unoptimized={isRemoteMedia(image)}
                    alt=""
                    fill
                    className={`object-cover ${outOfStock ? 'opacity-40' : ''}`}
                    sizes="56px"
                    quality={IMAGE_QUALITY}
                  />
                )}
                {outOfStock && (
                  <span aria-hidden className="absolute inset-x-0 bottom-0 bg-ink/75 text-bg text-[11px] leading-tight text-center py-0.5 font-body">
                    Tükendi
                  </span>
                )}
              </Link>
            )
          })}
        </SecenekGrubu>
      )}
    </div>
  )
}
