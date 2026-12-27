import { LISTE_SAYFALARI } from '@/lib/catalog/categories'
import { createServiceClient } from '@/lib/supabase/service'
import {
  CAYMA_SURESI_GUN,
  GERI_ODEME_GUN,
  BANKA_YANSIMA_LABEL,
} from '@/lib/legal/sozlesme'
import { RENK_GARANTISI_AY, RENK_GARANTISI_ANAHTARI, RENK_GARANTISI_YOLU, renkGarantisiKodlari } from '@/lib/legal/renkGarantisi'
import { asistanSorulari } from '@/lib/legal/sss'
import { SATICI_PUANI_ANAHTARLARI, saticiPuaniOku } from '@/lib/metin/saticiPuani'
import { FREE_SHIPPING_LABEL, TESLIM_CUMLESI } from '@/lib/shipping'
import { kartOdemesiAcikMi } from '@/lib/tosla/client'
import { aciklamaGirisi } from '@/lib/collections'
import { YANIT_SAATLERI } from '@/lib/contact'
import { gosterilenFiyat } from '@/lib/catalog/fiyatKovalari'
import { vitrinIndirimiGetir } from '@/lib/campaigns/vitrinIndirimi'
import { formatPrice } from '@/lib/utils'
import { TRENDYOL_MAGAZA_URL } from '@/lib/kanallar'

const TABAN = 'https://www.nbsteelora.com'

/** Günde bir tazelenir — ürün sayısı dışında içerik nadiren değişir. */
export const revalidate = 86400

/**
 * /llms.txt — yapay zekâ asistanları için sitenin özeti (Faz 31).
 *
 * Neden: müşteriler artık ürün ve iade sorularını sohbet asistanlarına da
 * soruyor. Asistan siteyi okurken 60 KB'lık HTML'i ayrıştırmak yerine bu tek
 * dosyadan markanın ne sattığını, kargo ve iade koşullarını ve hangi sayfada
 * ne olduğunu doğrudan alır. Yanlış bilgi vermesinin önüne geçer.
 *
 * Kural: burada UYDURMA bilgi olmaz. Sayılar ve süreler tek kaynaktan
 * (lib/legal/sozlesme.ts, lib/shipping.ts) okunur; ürün sayısı canlı
 * veritabanından gelir. Böylece koşullar değişince bu dosya kendiliğinden
 * güncellenir.
 *
 * 24 Kas 2026: koleksiyonlar ve kapsamlı rehber yazıları da listelenir.
 * Asistanlar "316L çelik takı", "charm bileklik" gibi sorularda kaynak
 * gösterecek sayfayı bu dosyadan buluyor; önceden yalnız kategoriler vardı.
 * İkisi de veritabanından gelir (ad, adres, tek cümle) — elle liste tutulmaz.
 *
 * 25 Ara 2026: en çok sorulan beş soru cevabıyla birlikte (lib/legal/sss, /sss ile
 * aynı metin); "NB Steelora güvenilir mi" diye soranın cevabı tek dosyada.
 */

/** Rehber sayılacak en kısa yazı: kısa duyuru yazıları listeye girmez. */
const REHBER_EN_AZ_KARAKTER = 3500

/** Markanın kendi hesapları; adresi panelde boş olan yazılmaz (23 Ara 2026). */
const HESAPLAR = [
  ['instagram_url', 'Instagram'],
  ['youtube_url', 'YouTube'],
  ['tiktok_url', 'TikTok'],
  ['pinterest_url', 'Pinterest'],
] as const

export async function GET() {
  // Okuma düşerse hata yukarı gider: eldeki son sağlam dosya verilir, yarım
  // özet bir gün önbellekte kalmaz (22 Ara 2026).
  const supabase = createServiceClient()
  const [urun, fiyat, indirim, kol, yazi, hesap] = await Promise.all([
    supabase.from('products').select('id', { count: 'exact', head: true }).eq('is_active', true).throwOnError(),
    supabase.from('products_display').select('display_price').gt('trendyol_stock', 0).limit(2000).throwOnError(),
    vitrinIndirimiGetir(),
    supabase
      .from('collections')
      .select('slug, name, description')
      .eq('is_active', true)
      .order('sort_order', { ascending: true })
      .throwOnError(),
    supabase
      .from('blog_posts')
      .select('slug, title, excerpt, content')
      .eq('published', true)
      .order('published_at', { ascending: false })
      .throwOnError(),
    supabase
      .from('site_content')
      .select('key, value')
      .in('key', [...HESAPLAR.map(([anahtar]) => anahtar), ...Object.values(SATICI_PUANI_ANAHTARLARI), RENK_GARANTISI_ANAHTARI])
      .throwOnError(),
  ])
  const aktifUrun = urun.count ?? 0
  // Müşterinin kartta gördüğü fiyat (lib/campaigns/vitrinFiyat ile aynı kural).
  const oran = indirim?.fiyatGoster ? indirim.oran : null
  const fiyatlar = (fiyat.data ?? []).map((u) => gosterilenFiyat(Number(u.display_price), oran)).filter((f) => f > 0)
  const koleksiyonlar = (kol.data ?? []) as { slug: string; name: string; description: string | null }[]
  const rehberler = ((yazi.data ?? []) as { slug: string; title: string; excerpt: string | null; content: string | null }[])
    .filter((y) => (y.content ?? '').length >= REHBER_EN_AZ_KARAKTER)
    .map((y) => ({ slug: y.slug, title: y.title, excerpt: y.excerpt }))

  const tekSatir = (metin: string | null) => (metin ?? '').replace(/\s+/g, ' ').trim()
  const koleksiyonListesi = koleksiyonlar
    .map((k) => {
      const giris = tekSatir(aciklamaGirisi(k.description))
      return `- [${k.name}](${TABAN}/koleksiyon/${k.slug})${giris ? `: ${giris}` : ''}`
    })
    .join('\n')
  const rehberListesi = rehberler
    .map((y) => {
      const ozet = tekSatir(y.excerpt)
      return `- [${y.title}](${TABAN}/blog/${y.slug})${ozet ? `: ${ozet}` : ''}`
    })
    .join('\n')

  const adresler = new Map((hesap.data ?? []).map((h) => [h.key as string, tekSatir(h.value as string | null)]))
  const hesaplar = [...HESAPLAR.map(([anahtar, ad]) => [ad, adresler.get(anahtar)]), ['Trendyol mağazası', TRENDYOL_MAGAZA_URL]]
    .filter(([, adres]) => adres)
    .map(([ad, adres]) => `${ad} ${adres}`)
    .join(' · ')

  const garantiVar = renkGarantisiKodlari(adresler.get(RENK_GARANTISI_ANAHTARI)).size > 0
  const sorular = asistanSorulari(kartOdemesiAcikMi(), saticiPuaniOku(Object.fromEntries(adresler)), garantiVar)
    .map((s) => `### ${s.soru}\n\n${s.cevap}`)
    .join('\n\n')

  // 21 Ara 2026: malzeme sayfaları (yalnız 316L çelik) dahil.
  const kategoriler = LISTE_SAYFALARI.map((c) => `- [${c.title}](${TABAN}/kategori/${c.slug})${c.malzeme ? ' (yalnız 316L paslanmaz çelik)' : ''}`).join('\n')

  const metin = `# NB Steelora

> 316L paslanmaz çelik ve kaplama pirinç takı satan Türkiye merkezli çevrimiçi mağaza. Kolye, küpe, bileklik, yüzük, piercing, halhal ve setler.${aktifUrun > 0 ? ` Şu an ${aktifUrun} ürün satışta.` : ''}

Satıcı: İsa Bolat — NB Steelora · Mezitli / Mersin, Türkiye
İletişim: info@nbsteelora.com · 0505 198 46 46 (${YANIT_SAATLERI})
Marka: NB Steelora tescilli markadır (TÜRKPATENT 2025 163503) ve marka sahibinin yazılı izniyle kullanılır.
Resmî hesaplar: ${hesaplar}

## Önemli bilgiler

- Kargo: ${FREE_SHIPPING_LABEL}. ${TESLIM_CUMLESI}
- Cayma hakkı: teslim tarihinden itibaren ${CAYMA_SURESI_GUN} gün, gerekçesiz. Üyelik gerekmez — iade talebi kargo takip sayfasından sipariş numarası ve e-posta ile açılır.
- İade kargo ücreti satıcıya aittir; müşteriden alınmaz.
${
    garantiVar
      ? `- Renk garantisi: gümüş renkli 316L çelik erkek zincir ve bilekliklerde, çelik bileklik ve küpelerde, ürün sayfasında yazıyorsa, kararmaya karşı ${RENK_GARANTISI_AY} ay yazılı garanti. Kararan ürünün aynısı ücretsiz gönderilir, eski ürün geri istenmez. Yalnız bu siteden verilen siparişlerde. Altın renkli ve kaplama pirinç ürünlerde renk garantisi yoktur. Koşullar: ${TABAN}${RENK_GARANTISI_YOLU}\n`
      : ''
  }- Geri ödeme: ürün kargoya verildikten sonra en geç ${GERI_ODEME_GUN} gün içinde yapılır; karta yansıması bankaya bağlı olarak ${BANKA_YANSIMA_LABEL} sürer.
- Cayma hakkı yalnız kişiye özel hazırlanan ürünlerde kullanılamaz; küpe ve piercing dâhil diğer tüm ürünler iade edilebilir.
- ${
    kartOdemesiAcikMi()
      ? 'Ödeme kartla (Tosla güvenli ödeme sayfası, 3D Secure, tek çekim; kart bilgisi siteye girilmez) ya da havale/EFT ile, sitedeki satıcı adına kayıtlı hesaba alınır.'
      : 'Ödeme havale/EFT ile, sitedeki satıcı adına kayıtlı hesaba alınır. Kart bilgisi istenmez.'
  }
- Her sipariş ücretsiz hediye kutusunda gönderilir; ödeme adımında ücretsiz not eklenebilir.${
    fiyatlar.length > 0 ? `\n- Fiyatlar: stoktaki ürünler ${formatPrice(Math.min(...fiyatlar))} ile ${formatPrice(Math.max(...fiyatlar))} arasında; kargo için ek ücret alınmaz.` : ''
  }
- Malzeme: her ürünün malzemesi kendi sayfasında yazar — 316L paslanmaz çelik, kaplama pirinç ya da boncuk ve doğal taş. Kaplama pirinç ürünler bijuteridir; altın ya da gümüş değildir. 316L çelik nikel içerir.

## Sık sorulan sorular

${sorular}

## Kategoriler

${kategoriler}${koleksiyonListesi ? `\n\n## Koleksiyonlar\n\n${koleksiyonListesi}` : ''}${rehberListesi ? `\n\n## Rehberler\n\n${rehberListesi}` : ''}

## Sayfalar

- [Tüm ürünler](${TABAN}/urunler)
- [Kargo, iade ve değişim](${TABAN}/kargo-ve-iade)
- [Kargo takibi ve iade talebi](${TABAN}/kargo-takip)
- [İşlem Rehberi — sipariş adımları](${TABAN}/islem-rehberi)
- [Sık sorulan sorular](${TABAN}/sss)
- [Hakkımızda](${TABAN}/hakkimizda)
- [İletişim](${TABAN}/iletisim)
- [Blog — takı rehberi](${TABAN}/blog)

## Yasal

- [Mesafeli satış sözleşmesi](${TABAN}/mesafeli-satis-sozlesmesi)
- [Ön bilgilendirme formu](${TABAN}/on-bilgilendirme-formu)
- [Örnek cayma formu](${TABAN}/cayma-formu)
- [Gizlilik politikası](${TABAN}/gizlilik-politikasi)
- [KVKK aydınlatma metni](${TABAN}/kvkk)
- [Çerez politikası](${TABAN}/cerez-politikasi)

## Notlar

- Ürün fiyatları ve stok durumu gün içinde değişebilir; kesin bilgi ürün sayfasındadır.
- Site haritası: ${TABAN}/sitemap.xml
`

  return new Response(metin, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=86400, stale-while-revalidate=604800',
    },
  })
}
