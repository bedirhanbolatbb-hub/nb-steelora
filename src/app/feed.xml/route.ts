import { HAZIRLIK_IS_GUNU, TASIMA_IS_GUNU } from '@/lib/shipping'
import { renkGrubu } from '@/lib/catalog/renk'
import { createServiceClient } from '@/lib/supabase/service'
import { groupProducts } from '@/lib/catalog/variants'
import { cleanDescription, iddiaTemizle } from '@/lib/catalog/description'
import { materialLabel } from '@/lib/catalog/material'
import { vitrinIndirimiGetir } from '@/lib/campaigns/vitrinIndirimi'
import { plainText, truncate, ORG_NAME, SITE_URL } from '@/lib/seo'

/**
 * Google Merchant Center ürün beslemesi (Faz 18).
 *
 * Faz 18 ölçümünde çıktı: sitede besleme ÜRETEN HİÇBİR KOD YOKTU. Denenen 19
 * aday adres (feed.xml, rss.xml, products.xml, /api/feed …) 404 döndü; çalışan
 * tek XML sitemap'ti. "395 ürünlük besleme" bir dönem elle yüklenmiş olmalı ve
 * artık tazelenmiyor. Bu rota beslemeyi kodun içine alır: tek kaynak katalog,
 * fiyat da vitrinle aynı motordan.
 *
 * NEDEN YALNIZ GRUP KAPAKLARI (432 değil ~283 kalem):
 * Kardeş varyantların başlığı, açıklaması ve fiyatı birebir aynı; ayırt edici
 * özellik (harf, renk, ölçü) `variant_label` olarak yalnız 8 üründe kayıtlı.
 * Hepsini `item_group_id` ile göndermek Merchant'ta "aynı grupta ayırt
 * edilemeyen ürünler" uyarısı üretir; `item_group_id` olmadan göndermek de
 * birbirinin kopyası 149 ilan demek. Kapak göndermek canonical ve sitemap ile
 * de aynı hizada kalır. variant_label doldukça besleme tüm üyelere açılabilir.
 *
 * KİMLİK: takıların üretici GTIN'i yok (432/432 barkod alanı iç SKU).
 * Bu yüzden `identifier_exists = no`; uydurma gtin/mpn göndermiyoruz.
 */

export const revalidate = 3600

const GOOGLE_KATEGORI: Record<string, string> = {
  'Çelik Kolye': 'Apparel & Accessories > Jewelry > Necklaces',
  'Bijuteri Kolye': 'Apparel & Accessories > Jewelry > Necklaces',
  'Çelik Küpe': 'Apparel & Accessories > Jewelry > Earrings',
  'Bijuteri Küpe': 'Apparel & Accessories > Jewelry > Earrings',
  'Çelik Bileklik': 'Apparel & Accessories > Jewelry > Bracelets',
  'Bijuteri Bileklik': 'Apparel & Accessories > Jewelry > Bracelets',
  Bilezik: 'Apparel & Accessories > Jewelry > Bracelets',
  'Çelik Yüzük': 'Apparel & Accessories > Jewelry > Rings',
  'Bijuteri Yüzük': 'Apparel & Accessories > Jewelry > Rings',
  'Bijuteri Halhal': 'Apparel & Accessories > Jewelry > Anklets',
  Piercing: 'Apparel & Accessories > Jewelry > Body Jewelry',
}

const VARSAYILAN_KATEGORI = 'Apparel & Accessories > Jewelry'

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function etiket(ad: string, deger: unknown): string {
  const metin = String(deger ?? '').trim()
  return metin ? `    <${ad}>${esc(metin)}</${ad}>\n` : ''
}

/** Merchant tarih aralığı: 2026-08-21T00:00+03:00/2026-08-31T23:59+03:00 */
function tarihAraligi(baslangic: string | null, bitis: string | null): string | null {
  if (!bitis) return null
  const bas = baslangic ? new Date(baslangic) : new Date()
  const son = new Date(bitis)
  if (Number.isNaN(bas.getTime()) || Number.isNaN(son.getTime())) return null
  return `${bas.toISOString()}/${son.toISOString()}`
}

/**
 * Açıklamanın başına malzeme cümlesi (Faz 36).
 *
 * Merchant Center'ın açıklama raporu 86 kolyede "açıklamaya malzeme ekleyin"
 * diyordu: g:material alanı dolu ama Google bilgiyi açıklama METNİNDE de
 * arıyor, sitede ise malzeme cümleleri açıklamadan bilerek ayıklanıyor
 * (tek kanonik yer başlık altı satır). Değer aynı kaynaktan: material_type.
 */
const MALZEME_CUMLESI: Record<string, string> = {
  stainless_steel: 'Malzeme: 316L paslanmaz çelik.',
  plated_brass: 'Malzeme: kaplama pirinç.',
  beaded: 'Malzeme: boncuk ve doğal taş.',
}

/**
 * Madde satırları noktasız geliyor; tek metne birleşince cümleler birbirine
 * yapışıyordu ("…renk koruması Şık kutusunda gönderilir, hediye etmeye
 * hazırdır, Sağlıklı…"). Her parça noktalamayla kapanır.
 */
function cumle(parca: string): string {
  const t = parca.trim().replace(/[,;:\s]+$/, '')
  if (!t) return ''
  return /[.!?…)]$/.test(t) ? t : `${t}.`
}

function urunAciklamasi(p: any): string {
  const malzeme = MALZEME_CUMLESI[String(p.material_type ?? '')] ?? ''
  const malzemeyle = (metin: string) => truncate([malzeme, metin].filter(Boolean).join(' '), 4000)
  if (p.override_description) return malzemeyle(iddiaTemizle(plainText(p.override_description)))
  const temiz = cleanDescription(p.trendyol_description)
  const metin = plainText([...temiz.paragraphs, ...temiz.bullets].map(cumle).filter(Boolean).join(' '))
  if (metin) return malzemeyle(metin)
  // Açıklaması boş ürün: başlık + malzeme etiketi — uydurma değil, katalogda
  // zaten yazan bilgi.
  const etiketi = materialLabel(p.material_type)
  return etiketi ? `${p.display_title} — ${etiketi}.` : String(p.display_title ?? '')
}

/**
 * BESLEME 2. TUR (20 Ara 2026) — Merchant Center ölçümü: son 28 günde ücretsiz
 * listelemeler 2,85 B gösterim, 4 tık. Kalemlerin başlığı vitrin adıydı
 * ("Sevgili Kolye — Gold"): malzeme, cinsiyet, ürün tipi yoktu; aramayla
 * eşleşmiyordu. Google'ın kendi önerisi (support.google.com/merchants/answer/7380908):
 * önemli bilgiler başlığın başında, renk/cinsiyet/malzeme başlıkta; açıklama
 * zengin; product_type 2–3 seviye; ek özellikler (product_highlight).
 *
 * Başlık artık sayfanın <title> etiketiyle AYNI kaynaktan: trendyol_title
 * (17 Kas toplu içerik turunda kurallı yazıldı: renk, "Kadın", malzeme).
 * İSTİSNA: adda çelik geçen ama malzeme beyanı çelik olmayan ürünler (BB'nin
 * cevabını bekleyen 23 ürün) — orada vitrin adı kalır, beslemeye çelişki girmez.
 */
const TIP_ADI: Record<string, string> = {
  'Çelik Kolye': 'Kolye',
  'Bijuteri Kolye': 'Kolye',
  'Çelik Küpe': 'Küpe',
  'Bijuteri Küpe': 'Küpe',
  'Çelik Bileklik': 'Bileklik',
  'Bijuteri Bileklik': 'Bileklik',
  Bilezik: 'Bileklik',
  'Çelik Yüzük': 'Yüzük',
  'Bijuteri Yüzük': 'Yüzük',
  'Bijuteri Halhal': 'Halhal',
  Piercing: 'Piercing',
  'Bijuteri Set': 'Takı Seti',
}

function urunTipiYolu(kategori: unknown): string {
  const k = String(kategori ?? '').trim()
  if (!k) return 'Takı'
  const tip = TIP_ADI[k]
  return tip && tip !== k ? `Takı > ${tip} > ${k}` : `Takı > ${k}`
}

type BaslikKaynagi = { trendyol_title?: unknown; material_type?: unknown; display_title?: unknown }

function malzemeCelisir(p: BaslikKaynagi): boolean {
  const ad = String(p.trendyol_title ?? '').toLocaleLowerCase('tr')
  return /(çelik|316l|paslanmaz)/.test(ad) && p.material_type !== 'stainless_steel'
}

function beslemeBasligi(p: BaslikKaynagi): string {
  const ty = String(p.trendyol_title ?? '').trim()
  if (!ty || malzemeCelisir(p)) return String(p.display_title ?? '')
  return ty
}

/** Renk etiketi: Trendyol "Renk" özelliği; harf seçeneklerinde addaki renk. */
function renkEtiketi(renk: string | null | undefined, ad: string | null | undefined): string {
  const grup = renkGrubu(renk, ad)
  if (grup === 'altin') return 'Altın rengi'
  if (grup === 'gumus') return 'Gümüş rengi'
  if (grup === 'diger') {
    const r = String(renk ?? '').trim()
    return r ? r.charAt(0).toLocaleUpperCase('tr') + r.slice(1) : ''
  }
  return ''
}

function ozellikSatiri(ad: string, deger: string): string {
  if (!deger) return ''
  return (
    '    <g:product_detail>\n' +
    '      <g:section_name>Genel</g:section_name>\n' +
    `      <g:attribute_name>${esc(ad)}</g:attribute_name>\n` +
    `      <g:attribute_value>${esc(deger)}</g:attribute_value>\n` +
    '    </g:product_detail>\n'
  )
}

/** Grup anahtarından kısa, kalıcı kimlik (Merchant item_group_id ≤ 50). */
function grupKimligi(anahtar: string): string {
  let h = 5381
  for (let i = 0; i < anahtar.length; i++) h = ((h << 5) + h + anahtar.charCodeAt(i)) >>> 0
  return `G${h.toString(36)}`
}

export async function GET() {
  const supabase = createServiceClient()

  const { data, error } = await supabase
    .from('products_display')
    .select(
      'id, slug, display_title, trendyol_title, display_price, display_images, trendyol_description, override_description, trendyol_category, trendyol_stock, trendyol_barcode, gender, created_at, variant_label, material_type'
    )
    .limit(2000)

  if (error) {
    return new Response('<?xml version="1.0"?><error/>', {
      status: 503,
      headers: { 'Content-Type': 'application/xml; charset=utf-8' },
    })
  }

  // Renk: Trendyol "Renk" özelliği products tablosunda (görünümde yok).
  const renkler = new Map<string, string>()
  {
    const { data: renkSatirlari } = await supabase
      .from('products')
      .select('id, trendyol_color, trendyol_title')
      .eq('is_active', true)
      .limit(2000)
    for (const r of (renkSatirlari ?? []) as { id: string; trendyol_color: string | null; trendyol_title: string | null }[]) {
      const etiketi = renkEtiketi(r.trendyol_color, r.trendyol_title)
      if (etiketi) renkler.set(String(r.id), etiketi)
    }
  }

  // Kapak + RENK VARYANTLARI (20 Ara): grubun üyeleri birbirinden yalnız
  // renkle ayrılıyorsa (gold/gümüş gibi) hepsi item_group_id ve renkle gider;
  // ayırt edilemeyen üyeler eskisi gibi gönderilmez (yukarıdaki not).
  // Ölçüm: 19 grupta gümüş/gold eşi Google'a hiç gitmiyordu (ör. stoğu en
  // yüksek NBB104 gümüş kelebek charm bileklik, kapağı gold NBB113 olduğu için).
  const gruplar = groupProducts((data ?? []).filter((p: any) => p.slug) as any[])
  const kapaklar: { p: any; grup: string | null }[] = []
  for (const g of gruplar) {
    const uyeler = g.members as any[]
    const renkleri = uyeler.map((u) => renkler.get(String(u.id)) ?? '')
    const renkleAyrisir =
      uyeler.length > 1 && renkleri.every(Boolean) && new Set(renkleri).size === uyeler.length
    if (renkleAyrisir) {
      const kimlik = grupKimligi(g.key)
      for (const u of uyeler) kapaklar.push({ p: u, grup: kimlik })
    } else {
      kapaklar.push({ p: g.cover as any, grup: null })
    }
  }

  // Vitrin fiyatının tek kaynağı: sayfada ne yazıyorsa beslemede o gider.
  const vitrin = await vitrinIndirimiGetir()
  let indirimAraligi: string | null = null
  if (vitrin?.fiyatGoster && vitrin.oran) {
    const { data: kampanya } = await supabase
      .from('campaigns')
      .select('starts_at, ends_at')
      .eq('id', vitrin.id)
      .maybeSingle()
    indirimAraligi = tarihAraligi(kampanya?.starts_at ?? null, kampanya?.ends_at ?? null)
  }

  const kalemler = kapaklar
    .map(({ p, grup }) => {
      const gorseller = (p.display_images as string[] | null) ?? []
      if (gorseller.length === 0) return ''

      const liste = Number(p.display_price) || 0
      if (liste <= 0) return ''
      const indirimli =
        vitrin?.fiyatGoster && vitrin.oran
          ? Math.round(liste * (1 - vitrin.oran / 100) * 100) / 100
          : null

      const stok = Number(p.trendyol_stock) || 0
      const cinsiyet = p.gender === 'men' ? 'male' : p.gender === 'women' ? 'female' : ''

      /**
       * KİMLİK KISA OLMALI (5 Eyl 2026 ölçümü).
       *
       * `g:id` olarak slug gönderiliyordu; Merchant Center'ın sınırı 50 karakter
       * ve slug'ların çoğu 60-70 karakter. Sonuç: 280 kalemin 131'i "Şu özelliğin
       * değeri çok uzun: id" ile REDDEDİLİYORDU — katalogun yarısı Google'a hiç
       * ulaşmadı. Barkod hem kısa hem benzersiz (products.trendyol_barcode üstünde
       * tekil dizin var) hem de kalıcı; barkodu olmayan üründe slug'ın son 50
       * karakteri kullanılır.
       */
      const kimlik = String(p.trendyol_barcode ?? '').trim() || String(p.slug).slice(-50)

      let x = '  <item>\n'
      x += etiket('g:id', kimlik)
      x += etiket('g:title', truncate(beslemeBasligi(p), 150))
      x += etiket('g:description', urunAciklamasi(p))
      x += etiket('g:link', `${SITE_URL}/urun/${p.slug}`)
      x += etiket('g:image_link', gorseller[0])
      for (const g of gorseller.slice(1, 11)) x += etiket('g:additional_image_link', g)
      x += etiket('g:availability', stok > 0 ? 'in_stock' : 'out_of_stock')
      x += etiket('g:price', `${liste.toFixed(2)} TRY`)
      if (indirimli && indirimli < liste) {
        x += etiket('g:sale_price', `${indirimli.toFixed(2)} TRY`)
        if (indirimAraligi) x += etiket('g:sale_price_effective_date', indirimAraligi)
      }
      x += etiket('g:condition', 'new')
      x += etiket('g:brand', ORG_NAME)
      // GTIN/MPN yok: takılar kendi üretimimiz, barkod alanı iç SKU.
      x += etiket('g:identifier_exists', 'no')
      x += etiket(
        'g:google_product_category',
        GOOGLE_KATEGORI[String(p.trendyol_category ?? '')] ?? VARSAYILAN_KATEGORI
      )
      x += etiket('g:product_type', urunTipiYolu(p.trendyol_category))
      if (grup) x += etiket('g:item_group_id', grup)
      const renk = renkler.get(String(p.id)) ?? ''
      x += etiket('g:color', renk)
      x += etiket('g:age_group', 'adult')
      x += etiket('g:gender', cinsiyet)
      x += etiket('g:material', materialLabel(p.material_type))
      x += etiket('g:size', p.variant_label)
      // Öne çıkan özellikler: yalnız ürünün kendisi (Google kuralı: kargo, iade
      // ve kampanya cümlesi buraya yazılmaz — onlar shipping/iade ayarlarında).
      const malzemeAdi = materialLabel(p.material_type)
      const vurgular = [
        malzemeAdi ? `Malzeme: ${malzemeAdi}` : '',
        'Hediye kutusunda gönderilir',
      ].filter(Boolean)
      for (const v of vurgular) x += etiket('g:product_highlight', v)
      x += ozellikSatiri('Malzeme', malzemeAdi ?? '')
      x += ozellikSatiri('Renk', renk)
      // Kargo her siparişte ücretsiz (lib/shipping.ts tek kaynak).
      //
      // Süre alanları Merchant Center ürün veri şartnamesinde g:shipping'in
      // ALT ALANLARI olarak tanımlı ve değerleri İŞ GÜNÜ tamsayısıdır. Sayfa
      // metni ve JSON-LD handlingTime/transitTime ile aynı sabitten okunur;
      // besleme ile vitrin ayrışamaz.
      x += '    <g:shipping>\n'
      x += '      <g:country>TR</g:country>\n'
      x += '      <g:price>0.00 TRY</g:price>\n'
      x += `      <g:min_handling_time>${HAZIRLIK_IS_GUNU.min}</g:min_handling_time>\n`
      x += `      <g:max_handling_time>${HAZIRLIK_IS_GUNU.max}</g:max_handling_time>\n`
      x += `      <g:min_transit_time>${TASIMA_IS_GUNU.min}</g:min_transit_time>\n`
      x += `      <g:max_transit_time>${TASIMA_IS_GUNU.max}</g:max_transit_time>\n`
      x += '    </g:shipping>\n'
      x += '  </item>\n'
      return x
    })
    .filter(Boolean)
    .join('')

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n' +
    '<channel>\n' +
    `  <title>${esc(ORG_NAME)}</title>\n` +
    `  <link>${esc(SITE_URL)}</link>\n` +
    '  <description>NB Steelora ürün beslemesi — çelik ve bijuteri takı.</description>\n' +
    kalemler +
    '</channel>\n</rss>\n'

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
