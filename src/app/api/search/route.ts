import { NextResponse } from 'next/server'
import { createPublicClient } from '@/lib/supabase/public'
import { createServiceClient } from '@/lib/supabase/service'
import { aramaYap, dizinKur, onerilenler, type AramaDizini, type AramaEki, type AramaSatiri } from '@/lib/catalog/aramaMotoru'
import { LISTING_COLUMNS, kartAlanlari } from '@/lib/catalog/listing'

/**
 * Arama ucu — pencere (8 satır) ve /arama sayfası (`tum=1`, 48 kart).
 * Eşleştirme kuralları lib/catalog/aramaMotoru'nda; burası yalnız dizini kurar,
 * saklar ve yanıtı biçimler. Dizin 5 dakika saklandığı için her tuş vuruşunda
 * veritabanına gidilmez.
 */
const PENCERE_SINIRI = 8
const SAYFA_SINIRI = 48
const ONERI_SAYISI = 8
const DIZIN_OMRU_MS = 5 * 60 * 1000

// Salt okunur katalog önbelleği (kişiye özel bir şey yok). Fonksiyon örneği
// başına tutulur; en kötü durumda 5 dakika eski ad/stok gösterir.
const kuresel = globalThis as unknown as { __nbAramaDizini?: { zaman: number; dizin: AramaDizini<AramaSatiri> } }

async function aramaDizini(): Promise<AramaDizini<AramaSatiri> | null> {
  const onbellek = kuresel.__nbAramaDizini
  if (onbellek && Date.now() - onbellek.zaman < DIZIN_OMRU_MS) return onbellek.dizin

  // Renk ve model kodu `products_display` görünümünde yok; renk süzgeciyle aynı
  // kalıpta küçük yan sorgu (lib/catalog/renkVerisi). O düşerse arama ad ve
  // barkodla çalışmaya devam eder. Pasif ürün görünümde zaten yok.
  const [liste, ek] = await Promise.all([
    createPublicClient().from('products_display').select(`${LISTING_COLUMNS}, trendyol_title, trendyol_barcode, is_featured`).limit(2000),
    createServiceClient().from('products').select('id, trendyol_color, trendyol_model_code').eq('is_active', true).limit(2000),
  ])
  if (liste.error || !liste.data) return onbellek?.dizin ?? null

  const ekler = new Map<string, AramaEki>(
    ((ek.data ?? []) as { id: string; trendyol_color: string | null; trendyol_model_code: string | null }[]).map((s) => [
      s.id,
      { renk: s.trendyol_color, modelKodu: s.trendyol_model_code },
    ])
  )
  const dizin = dizinKur(liste.data as unknown as AramaSatiri[], ekler)
  kuresel.__nbAramaDizini = { zaman: Date.now(), dizin }
  return dizin
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const q = (searchParams.get('q') ?? '').trim().slice(0, 80)
  const sayfaMi = searchParams.get('tum') === '1'
  if (q.length < 2) return NextResponse.json([])

  const dizin = await aramaDizini()
  // Katalog okunamadıysa "ürün yok" denmez: istemci hata satırı gösterir.
  if (!dizin) return NextResponse.json({ error: 'Arama şu an yapılamıyor' }, { status: 503 })

  // Pencerede son kelime yarım sayılır ("kal" → kalp), sayfada bitmiş. Pencereden
  // "Tüm sonuçları görün" ile gelen (yarim=1) aynı listeyi görür; Enter'la
  // gönderilen yarım kelimenin tam karşılığı yoksa o da yarım sayılır.
  let sonucu = aramaYap(dizin, q, sayfaMi && searchParams.get('yarim') !== '1')
  if (sayfaMi && (sonucu.kartlar.length === 0 || sonucu.yakin)) {
    const yarim = aramaYap(dizin, q, false)
    if (yarim.kartlar.length > 0 && !yarim.yakin) sonucu = yarim
  }
  const { kartlar, yakin, duzeltme } = sonucu

  // Hiç karşılık yoksa öne çıkan ürünler, "sonuç değil" işaretiyle (27 Ara 2026).
  // `yakin` de yazılır: yayın anında açık sekmedeki eski kod bunları sonuç saymasın.
  const oneri = kartlar.length === 0 && q.length > 2
  const gosterilen = oneri ? onerilenler(dizin, ONERI_SAYISI) : kartlar

  // Yanıt eskisi gibi dizi: yayın anında açık olan sekmeler eski kodla çalışmayı
  // sürdürür. Listenin bilgisi (gerçek toplam, yazım düzeltmesi) ilk satırda.
  const sonuc = gosterilen.slice(0, sayfaMi ? SAYFA_SINIRI : PENCERE_SINIRI).map(({ product, optionCount }, i) => ({
    ...kartAlanlari(product),
    option_count: optionCount,
    ...(yakin || oneri ? { yakin: true } : {}),
    ...(oneri ? { oneri: true } : {}),
    ...(i === 0 ? { toplam: kartlar.length, ...(duzeltme ? { duzeltme } : {}) } : {}),
  }))

  // Aynı sorgu kısa süre içinde tekrar yazıldığında (yaygın: silip yeniden
  // yazma) yanıt kenardan döner. İçerik kişiye özel değil; stok/fiyat
  // değişimi en geç bir dakika sonra yansır.
  return NextResponse.json(sonuc, {
    headers: { 'Cache-Control': 's-maxage=60, stale-while-revalidate=300' },
  })
}
