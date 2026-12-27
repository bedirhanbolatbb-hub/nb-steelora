import { after, NextResponse } from 'next/server'
import { adminIstegiMi, cronIstegiMi } from '@/lib/admin/requireAdmin'
import { faturaIsi } from '@/lib/fatura/is'
import { ozetiGonder } from '@/lib/fatura/ozet'
import { dugmelerAcikMi, dugmeleriAyarla, dugmeyle } from '@/lib/fatura/gibAnahtari'
import { trendyolDosyasiniOku } from '@/lib/fatura/dosyaDogrula'
import { siparisPaketleri } from '@/lib/fatura/trendyolSiparis'
import { kartSupurgesiniBaslat } from '@/lib/odeme/kartSupurgesi'
import { gonderileriYokla } from '@/lib/shipping/yoklama'

/**
 * Fatura — ayrıntı: lib/fatura/is.ts, docs/fatura-otomatik.md.
 *
 *  GET  cron        : faturası görünmeyen siparişleri listeler; liste değiştiyse BB'ye
 *                     hatırlatma postası gider. GİB'e GİRMEZ, kesmez, yüklemez.
 *  GET  panel oturumu: aynı liste + düğmelerin durumu. GİB'e girmez, yazmaz.
 *       ?dosya=<sipariş no>: Trendyol'daki fatura dosyasının belge numaraları.
 *  POST ?gib=ac | kapat: düğmelerin izni (lib/fatura/gibAnahtari.ts).
 *  POST ?islem=kes  : yalnız taslakları açar ("Faturaları kes").
 *  POST ?islem=yukle: yalnız imzalıları yükler ("Yükle ve gönder").
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET(request: Request) {
  if (cronIstegiMi(request)) {
    kartSupurgesiniBaslat('[fatura]')
    // Kargo firmasının anlık bildirimi gelmezse akşam yola çıkan paketin postası
    // ertesi sabaha kalmasın: 18.10 turunda da sorulur. Açık gönderi yoksa tek kısa sorgu.
    if (new URL(request.url).searchParams.get('tur') === 'aksam') {
      const kargo = gonderileriYokla(10, 8_000)
      after(() => kargo)
    }
    if (process.env.FATURA_OTOMATIK?.trim() !== 'evet') return NextResponse.json({ kapali: true })
    const sonuc = await faturaIsi('onizleme')
    const mail = await ozetiGonder(sonuc).catch((e: Error) => `hata: ${e.message}`)
    return NextResponse.json({
      faturasiz: sonuc.kesilecek.length,
      siteSiparis: sonuc.site,
      elle: sonuc.elle.length,
      hata: sonuc.hatalar.length,
      mail,
    })
  }
  if (await adminIstegiMi(request)) {
    // ?dosya=<sipariş>: Trendyol'un o siparişte sakladığı fatura dosyasındaki
    // belge numaraları (kişisel veri dönmez). Günlük denetim ve teşhis için.
    const dosyaSiparis = new URL(request.url).searchParams.get('dosya')?.trim()
    if (dosyaSiparis) {
      if (!/^\d{6,15}$/.test(dosyaSiparis)) return NextResponse.json({ hata: 'geçersiz sipariş no' }, { status: 400 })
      let paketler: Awaited<ReturnType<typeof siparisPaketleri>>
      try {
        paketler = await siparisPaketleri(dosyaSiparis)
      } catch (e) {
        return NextResponse.json({ siparis: dosyaSiparis, durum: 'Trendyol okunamadı', neden: (e as Error).message }, { status: 502 })
      }
      if (paketler.length !== 1) return NextResponse.json({ siparis: dosyaSiparis, durum: `${paketler.length} paket` })
      const link = paketler[0].invoiceLink
      if (!link) return NextResponse.json({ siparis: dosyaSiparis, durum: 'pakette fatura yok' })
      const o = await trendyolDosyasiniOku(String(link))
      if (!o.ok) return NextResponse.json({ siparis: dosyaSiparis, durum: 'okunamadı', neden: o.neden })
      return NextResponse.json({
        siparis: dosyaSiparis,
        durum: 'okundu',
        belgeler: o.belgeler,
        ettn: o.ettn,
        sayfa: o.sayfa,
        imzasiz: o.imzasiz,
      })
    }
    const [sonuc, acik] = await Promise.all([faturaIsi('onizleme'), dugmelerAcikMi()])
    return NextResponse.json({ ...sonuc, dugmeler: acik ? 'açık' : 'kapalı' })
  }
  return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
}

export async function POST(request: Request) {
  if (!(await adminIstegiMi(request))) return NextResponse.json({ error: 'Yetkisiz' }, { status: 401 })
  const kaynak = request.headers.get('origin')
  if (!kaynak || kaynak !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'Yetkisiz' }, { status: 403 })
  }
  const parametre = new URL(request.url).searchParams
  const gib = parametre.get('gib')
  if (gib === 'ac' || gib === 'kapat') {
    await dugmeleriAyarla(gib === 'ac')
    return NextResponse.json({ dugmeler: (await dugmelerAcikMi()) ? 'açık' : 'kapalı' })
  }

  const islem = parametre.get('islem')
  if (islem !== 'kes' && islem !== 'yukle') return NextResponse.json({ error: 'Bilinmeyen işlem' }, { status: 400 })
  const sonuc = await dugmeyle(() => faturaIsi(islem))
  const mail = await ozetiGonder(sonuc, true).catch((e: Error) => `hata: ${e.message}`)
  return NextResponse.json({ ...sonuc, mail })
}
