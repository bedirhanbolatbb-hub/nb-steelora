import { revalidatePath } from 'next/cache'

/**
 * Vitrin önbelleğini tazeler (14 Kas 2026).
 *
 * Ana sayfa (en fazla 1 saat), ürün ve blog sayfaları (en fazla 24 saat)
 * önbellekten veriliyor. Vitrini değiştiren her olayda bu çağrılır: tüm
 * sayfalar bir sonraki ziyarette yeniden üretilir, böylece değişiklik
 * saklama süresini beklemeden görünür. Çağıranlar (15 Kas 2026):
 *   - panel kayıtları (api/panel/*) — YALNIZ yetki kontrolünden SONRA;
 *     yetkisiz bir istek önbelleği boşaltıp sunucu süresi harcatamaz,
 *   - Trendyol senkronu (api/sync) — yalnız gerçekten koşan senkronun sonunda,
 *   - stok değişimi (lib/trendyol/stockUpdate: sipariş, iptal, iade),
 *   - gece yarısı tazelemesi (api/cron/vitrin-tazele): kampanyalar saatle
 *     başlayıp bittiği için sayfadaki indirim ve yapısal veri günü aşmaz.
 *
 * Panel ve senkron `after(vitriniYenile)` ile çağırır: yanıt gönderildikten,
 * yani yazma bittikten SONRA çalışır. Hata işi düşürmez; en kötü ihtimalle
 * sayfa kendi süresi dolunca tazelenir.
 */
export function vitriniYenile(): void {
  try {
    revalidatePath('/', 'layout')
  } catch (e) {
    console.warn('[vitrin] önbellek tazelenemedi:', (e as Error)?.message)
  }
}

/** Hedefli tazelemenin üst sınırı: bundan fazla ürün değiştiyse hepsi tazelenir. */
export const HEDEFLI_TAZELEME_SINIRI = 60

/**
 * Yalnız değişen ürünlerin sayfalarını ve ürün listelerini tazeler (7 Ara 2026).
 *
 * NEDEN: Trendyol senkronu neredeyse her gün birkaç ürünün stoğunu değiştiriyor
 * (sipariş geldikçe). Eskiden bu, `vitriniYenile` ile BÜTÜN sitenin önbelleğini
 * boşaltıyordu; tarayıcılar ~430 ürün sayfasını gün içinde yeniden ürettirdi ve
 * ücretsiz plandaki sunucu süresinin en büyük kalemi bu oldu (6–7 Ara ölçümü:
 * son 12 saatteki işlev süresinin yarıdan fazlası /urun/[slug]).
 *
 * Tazelenenler: değişen ürünlerin kendi sayfası + ürün kartı basan liste
 * sayfaları (ana sayfa, tüm ürünler, kategori, koleksiyon, Instagram seçkisi).
 * Yeni ürün, pasife çekilen ürün ya da sınırı aşan değişiklikte çağıran taraf
 * `vitriniYenile`'yi kullanır.
 */
export function urunleriTazele(sluglar: string[]): void {
  try {
    for (const slug of sluglar) revalidatePath(`/urun/${slug}`)
    revalidatePath('/')
    revalidatePath('/urunler')
    revalidatePath('/instagram')
    revalidatePath('/kategori/[slug]', 'page')
    revalidatePath('/koleksiyon/[slug]', 'page')
  } catch (e) {
    console.warn('[vitrin] hedefli tazeleme düştü, tamamı tazeleniyor:', (e as Error)?.message)
    vitriniYenile()
  }
}

/**
 * Blog kaydında yalnız yazının kendisi ve yazıyı listeleyen sayfalar tazelenir
 * (19 Ara 2026).
 *
 * NEDEN: blog kaydı eskiden `vitriniYenile` ile bütün sitenin önbelleğini
 * boşaltıyordu; arama motorları ~600 sayfayı yeniden ürettirdiği için sunucu
 * süresi kuralı içerik işini günde 1–2 kayda indirmişti. Yazı yalnız kendi
 * sayfasında, blog listesinde, ana sayfanın "son yazılar" şeridinde,
 * llms.txt'te ve site haritasında görünür.
 */
export function blogTazele(slug: string): void {
  try {
    revalidatePath(`/blog/${slug}`)
    revalidatePath('/blog')
    revalidatePath('/')
    revalidatePath('/llms.txt')
    revalidatePath('/sitemap.xml')
  } catch (e) {
    console.warn('[vitrin] blog tazelemesi düştü, tamamı tazeleniyor:', (e as Error)?.message)
    vitriniYenile()
  }
}

/**
 * Yalnız ürünün kendi sayfasını tazeler (19 Ara 2026). Kartta görünmeyen bir
 * alan (açıklama) değiştiğinde liste sayfalarını ve ~430 ürün sayfasını
 * yeniden ürettirmeye gerek yok. Kartı etkileyen alanlarda (ad, fiyat, görsel,
 * rozet, malzeme) çağıran taraf `vitriniYenile`'yi kullanır.
 */
export function urunSayfasiTazele(slug: string): void {
  try {
    revalidatePath(`/urun/${slug}`)
  } catch (e) {
    console.warn('[vitrin] ürün sayfası tazelenemedi, tamamı tazeleniyor:', (e as Error)?.message)
    vitriniYenile()
  }
}

/**
 * Koleksiyonun açıklaması, ürünleri ya da kapağı değiştiğinde yalnız onu
 * gösteren sayfalar tazelenir (19 Ara 2026): koleksiyon sayfası, ana sayfadaki
 * koleksiyon şeridi, llms.txt (giriş cümlesi) ve site haritası. Koleksiyonun
 * ADI üst menüde ve alt bilgide her sayfada göründüğü için ad değişikliğinde
 * ve yeni koleksiyonda çağıran taraf `vitriniYenile`'yi kullanır.
 */
export function koleksiyonTazele(slug: string): void {
  try {
    revalidatePath(`/koleksiyon/${slug}`)
    revalidatePath('/')
    revalidatePath('/llms.txt')
    revalidatePath('/sitemap.xml')
  } catch (e) {
    console.warn('[vitrin] koleksiyon tazelemesi düştü, tamamı tazeleniyor:', (e as Error)?.message)
    vitriniYenile()
  }
}
