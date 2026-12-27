import { revalidatePath } from 'next/cache'
import { NextResponse, after } from 'next/server'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { createServiceClient } from '@/lib/supabase/service'
import { SATICI_PUANI_ANAHTARLARI, puanSayisi, puanTarihi } from '@/lib/metin/saticiPuani'
import { SITE_METNI_ANAHTARLARI } from '@/lib/panel/siteMetniAlanlari'
import { RENK_GARANTISI_ANAHTARI, renkGarantisiKodlari } from '@/lib/legal/renkGarantisi'
import { renkDegeri } from '@/lib/besleme/kalemler'
import { gorselListesiHatasi, urunVideolari, yakinKareler, yzGorselleri } from '@/lib/besleme/gorselListeleri'
import { HEDEFLI_TAZELEME_SINIRI, beslemeTazele, kategoriTazele, urunSayfasiTazele, vitriniYenile } from '@/lib/cache/vitrin'
import { setListesiHatasi } from '@/lib/catalog/setler'
import { indexNowBildir } from '@/lib/indexnow'
import { SITE_URL } from '@/lib/seo'

const GORSEL_LISTELERI = ['yz_gorselleri', 'besleme_gorselleri', 'urun_videolari']

/**
 * Kayıttan sonra yalnız metnin göründüğü sayfalar tazelenir (22 Ara 2026).
 * Eskiden her kayıt bütün vitrinin önbelleğini boşaltıyordu; ~600 sayfanın
 * yeniden üretilmesi ücretsiz plandaki sunucu süresinden gidiyor. Nerede
 * göründüğü bilinmeyen anahtarda bütün vitrin tazelenir.
 */
async function kayittanSonra(key: string, eski: string, yeni: string) {
  const kategori = key.match(/^kategori_(tanitim|gorsel)_(.+)$/)
  if (kategori) {
    kategoriTazele(kategori[2])
    if (kategori[1] === 'tanitim' && kategori[2] !== 'tum-urunler') {
      await indexNowBildir([`${SITE_URL}/kategori/${kategori[2]}`])
    }
    return
  }
  if (key === 'besleme_gorselleri' || key === 'urun_videolari') {
    const oku: (metin: string) => Record<string, unknown> = key === 'urun_videolari' ? urunVideolari : yakinKareler
    const onceki = oku(eski)
    const sonraki = oku(yeni)
    const degisen = new Set(
      Object.keys({ ...onceki, ...sonraki }).filter((kod) => JSON.stringify(onceki[kod]) !== JSON.stringify(sonraki[kod]))
    )
    if (degisen.size === 0) return
    beslemeTazele()
    // Aynı kareler ürün sayfasında ve site haritasında da var; video yalnız ürün sayfasında.
    const { data } =
      degisen.size > HEDEFLI_TAZELEME_SINIRI
        ? { data: null }
        : await createServiceClient().from('products').select('slug, trendyol_barcode').eq('is_active', true).limit(2000)
    if (!data) return vitriniYenile()
    for (const u of data) {
      if (u.slug && degisen.has(String(u.trendyol_barcode ?? '').trim().toLocaleUpperCase('en'))) urunSayfasiTazele(u.slug)
    }
    revalidatePath('/sitemap.xml')
    return
  }
  if (key === RENK_GARANTISI_ANAHTARI) {
    const onceki = renkGarantisiKodlari(eski)
    const sonraki = renkGarantisiKodlari(yeni)
    const degisen = [...new Set([...onceki, ...sonraki])].filter((kod) => onceki.has(kod) !== sonraki.has(kod))
    if (degisen.length === 0) return
    if (degisen.length > HEDEFLI_TAZELEME_SINIRI) return vitriniYenile()
    const { data } = await createServiceClient().from('products').select('slug, trendyol_barcode').limit(2000)
    if (!data) return vitriniYenile()
    for (const u of data) {
      if (u.slug && degisen.includes(String(u.trendyol_barcode ?? '').trim().toLocaleUpperCase('en'))) urunSayfasiTazele(u.slug)
    }
    for (const yol of ['/kargo-ve-iade', '/sss', '/llms.txt']) revalidatePath(yol)
    return
  }
  if (key === 'yz_gorselleri') {
    const onceki = yzGorselleri(eski)
    const sonraki = yzGorselleri(yeni)
    if (onceki.size === sonraki.size && [...onceki].every((g) => sonraki.has(g))) return
    // Liste kabukta her sayfaya yazılır: yalnız ürünün sayfası tazelenirse kartta
    // ve karttan açılan sayfada yasal not çıkmıyordu.
    beslemeTazele()
  }
  vitriniYenile()
}

/** Garanti yalnız gümüş renkli çelik ürüne verilir; yanlış kod yazılırsa kayıt durur. */
async function renkGarantisiHatasi(metin: string): Promise<string | null> {
  const kodlar = [...renkGarantisiKodlari(metin)]
  if (kodlar.length === 0) return null
  const { data, error } = await createServiceClient().from('products').select('*').limit(2000)
  if (error) return `Ürünler okunamadı: ${error.message}`
  const urunler = new Map((data ?? []).map((u) => [String(u.trendyol_barcode ?? '').trim().toLocaleUpperCase('en'), u]))
  const uygunsuz = kodlar.filter((kod) => {
    const u = urunler.get(kod)
    return !u || u.material_type !== 'stainless_steel' || !/^gümüş/i.test(renkDegeri(u) ?? '')
  })
  return uygunsuz.length ? `Gümüş renkli çelik ürün değil ya da bulunamadı: ${uygunsuz.join(', ')}` : null
}

/**
 * Site metni güncelleme. Yalnız Site Metinleri ekranında alanı olan anahtar ilk
 * kayıtta oluşturulur; geri kalanı ancak tabloda varsa yazılır (yazım hatası
 * tabloyu kirletmesin).
 */
export async function PATCH(request: Request) {
  if (!(await isAdminRequest())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json().catch(() => null)
  const key = typeof body?.key === 'string' ? body.key.trim() : ''
  const value = typeof body?.value === 'string' ? body.value : ''
  if (!key) return NextResponse.json({ error: 'Anahtar zorunlu' }, { status: 400 })

  // Sosyal bağlantılar URL olmalı (boş = basılmaz).
  if (/_url$/.test(key) && value.trim()) {
    try {
      const u = new URL(value.trim())
      if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new Error()
    } catch {
      return NextResponse.json({ error: 'Geçerli bir adres girin (https://…)' }, { status: 400 })
    }
  }

  // Trendyol satıcı puanı (8 Kas 2026): vitrinde iddia olarak basıldığı için
  // biçim burada da denetlenir — yanlış yazım rozetin sessizce kaybolmasına
  // ya da tuhaf bir sayıya dönüşmesine yol açmasın.
  if (key === SATICI_PUANI_ANAHTARLARI.puan && value.trim() && puanSayisi(value) === null) {
    return NextResponse.json({ error: 'Puanı 10 üzerinden sayı olarak yazın (örnek: 9,7)' }, { status: 400 })
  }
  if (key === SATICI_PUANI_ANAHTARLARI.tarih && value.trim() && puanTarihi(value) === null) {
    return NextResponse.json({ error: 'Tarihi gün-ay-yıl seçicisinden seçin' }, { status: 400 })
  }

  // Bozuk satır sessizce atlanırsa etiketsiz ya da yanlış fotoğraf yayına çıkar,
  // set satırı da sayfadan sessizce kalkar.
  const listeHatasi = GORSEL_LISTELERI.includes(key)
    ? gorselListesiHatasi(key, value)
    : key === 'set_parcalari'
      ? setListesiHatasi(value)
      : key === RENK_GARANTISI_ANAHTARI
        ? await renkGarantisiHatasi(value)
        : null
  if (listeHatasi) return NextResponse.json({ error: listeHatasi }, { status: 400 })

  const supabase = createServiceClient()
  const { data: onceki, error: okumaHatasi } = await supabase
    .from('site_content')
    .select('value')
    .eq('key', key)
    .maybeSingle()
  if (okumaHatasi) return NextResponse.json({ error: okumaHatasi.message }, { status: 500 })
  if (!onceki && !SITE_METNI_ANAHTARLARI.has(key)) {
    return NextResponse.json({ error: 'Anahtar bulunamadı' }, { status: 404 })
  }

  const { error } = onceki
    ? await supabase.from('site_content').update({ value }).eq('key', key)
    : await supabase.from('site_content').insert({ key, value })
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  after(() => kayittanSonra(key, onceki?.value ?? '', value))
  return NextResponse.json({ ok: true })
}
