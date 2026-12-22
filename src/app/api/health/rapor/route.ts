import { NextResponse } from 'next/server'
import { gonderileriYokla, type YoklamaSonucu } from '@/lib/shipping/yoklama'
import { siparisPostalariniSupur } from '@/lib/emails/bildirimSuprugu'
import { adminIstegiMi, cronIstegiMi } from '@/lib/admin/requireAdmin'
import { createServiceClient } from '@/lib/supabase/service'
import { sendMail } from '@/lib/emails/send'
import { bildirimAdresi } from '@/lib/emails/bildirim'
import { saglikRaporuEmail, type SaglikRaporu } from '@/lib/emails/templates'
import { kartSupurgesi } from '@/lib/odeme/kartSupurgesi'
import { satisMi } from '@/lib/analytics/kampanyaRaporu'
import { bekleyenIsler, type BekleyenIs } from '@/lib/orders/bekleyenIsler'
import { havaleMi, type SiparisSatiri } from '@/lib/orders/siparisTipi'
import { hizSiniri } from '@/lib/guvenlik/hizSiniri'
import { formatPrice } from '@/lib/utils'
import { kargonomiKontrol, resendKontrol } from '../disServisler'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/**
 * Günlük sağlık raporu (Faz 19) — her sabah BB'ye tek mail.
 *
 * Kritik uyarılar ARIZA anında gider; bu rapor "sessizliğin iyi haber olduğunu"
 * doğrular: mail gelmiyorsa cron da çalışmıyor demektir, bu da bir sinyaldir.
 *
 * Veri kaynağı `analytics_daily` — rollup cron'u (00:30) çoktan üretmiş olur.
 * Ağır `raporUret()` yolu kullanılmıyor: o, dönemi ve önceki dönemi 1000'lik
 * sayfalarla 50 bin satıra kadar çekiyor; günlük mail için gereksiz.
 *
 * SIRA (22 Ara 2026): kart ödemeleri → kaybolan postalar → kargo yoklaması →
 * rapor. Önce kargo yoklanıyordu; kargo sağlayıcısı yanıt vermezse iş süre
 * sınırında ölüyor, parası çekilmiş kart siparişi açılmıyor ve rapor hiç
 * gelmiyordu. Her adım kendi başına düşer; düşen adım rapora yazılır.
 */

/** Kargo yoklaması bu andan sonra yeni gönderi sormaz: rapora süre kalsın. */
const YOKLAMA_BITIS_MS = 40_000

/** Bir uyarı türünde tek tek yazılacak en çok sipariş. */
const EN_COK_SATIR = 8

/** İstanbul takvimine göre dünün tarihi (YYYY-MM-DD). */
function dunIstanbul(simdi = new Date()): string {
  const bugun = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(simdi)
  const d = new Date(`${bugun}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

const satirlar = (liste: BekleyenIs[], yaz: (i: BekleyenIs) => string): string[] => [
  ...liste.slice(0, EN_COK_SATIR).map(yaz),
  ...(liste.length > EN_COK_SATIR ? [`… ve ${liste.length - EN_COK_SATIR} sipariş daha (panelde).`] : []),
]

async function raporVerisi(): Promise<SaglikRaporu> {
  const supabase = createServiceClient()
  const gun = dunIstanbul()

  const [gunlukler, sync, bekleyen, basarisiz, siparisler, isler, yedekler, kargonomi, resend] = await Promise.all([
    // Dün ve karşılaştırma için önceki yedi gün, tek sorguda.
    supabase.from('analytics_daily').select('*').lte('day', gun).order('day', { ascending: false }).limit(8),
    supabase
      .from('sync_log')
      .select('status, synced_at, error_message')
      .order('synced_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from('stock_sync_queue').select('id', { count: 'exact', head: true }).eq('status', 'bekliyor'),
    supabase.from('stock_sync_queue').select('id', { count: 'exact', head: true }).eq('status', 'basarisiz'),
    supabase
      .from('orders')
      .select('order_number, total, status, payment_refunded_at, metadata')
      .gte('created_at', `${gun}T00:00:00+03:00`)
      .lt('created_at', `${gun}T23:59:59.999+03:00`),
    // Okunamazsa rapor yine gider; eksik olduğu içinde yazar.
    bekleyenIsler(supabase).catch((e: unknown) => {
      console.error('[sağlık] bekleyen işler okunamadı:', e instanceof Error ? e.message : e)
      return null
    }),
    supabase.storage.from('backups').list('', { limit: 1, sortBy: { column: 'name', order: 'desc' } }),
    kargonomiKontrol(),
    resendKontrol(),
  ])

  const g = gunlukler.data?.find((s) => s.day === gun)
  const oncekiler = (gunlukler.data ?? []).filter((s) => s.day !== gun)
  const syncYasiSaat = sync.data?.synced_at
    ? Math.round(((Date.now() - new Date(sync.data.synced_at).getTime()) / 3_600_000) * 10) / 10
    : null

  // Siparişler analytics'ten DEĞİL orders tablosundan sayılır: ikisi ayrı
  // kaynak ve ayrışmaları başlı başına bir sinyaldir. Satış yalnız ödemesi
  // alınmış olandır; bekleyen havale ve yarım kalan kart ayrı satırdadır.
  const dunku = (siparisler.data ?? []) as SiparisSatiri[]
  const satislar = dunku.filter(satisMi)
  const topla = (l: SiparisSatiri[]) => l.reduce((t, o) => t + (Number(o.total) || 0), 0)
  const bekleyenHavale = dunku.filter((o) => o.status === 'pending' && havaleMi(o))
  const yarimKart = dunku.filter((o) => o.status === 'pending' && !havaleMi(o))
  const bankaYanitlari = yarimKart
    .map((o) => o.metadata?.kart)
    .map((k) => [k?.banka_kodu, k?.banka_mesaji ?? k?.neden].filter(Boolean).join(' '))
    .filter(Boolean)

  const uyarilar: string[] = isler
    ? [
        ...satirlar(isler.geriGonderilecek, (i) => `Geri gönderilecek havale: ${i.no} · ${formatPrice(i.tutar)}. Gönderince panelde işaretleyin.`),
        ...satirlar(isler.gecikenHavale, (i) => `Süresi geçen havale: ${i.no} · ${formatPrice(i.tutar)} · ${i.gun} gün.`),
        ...satirlar(isler.sorunluGonderi, (i) => `Kargo sorunu: ${i.no} · ${i.durum?.toLocaleLowerCase('tr-TR')}.`),
        ...satirlar(isler.kargolanmayan, (i) => `Kargolanmayı bekliyor: ${i.no} · ödemesi ${i.gun} iş günü önce alındı.`),
        ...satirlar(isler.uzunYolda, (i) => `Uzun süredir yolda: ${i.no} · ${i.gun} gün.`),
      ]
    : ['Bekleyen işler (havale, kargo) okunamadı; panelden bakın.']
  if (syncYasiSaat == null) uyarilar.push('Senkron koşu kaydı yok.')
  else if (syncYasiSaat > 26) uyarilar.push(`Senkron ${syncYasiSaat} saattir koşmadı (beklenen: günde bir).`)
  if (sync.data?.status === 'failed') uyarilar.push(`Son senkron BAŞARISIZ: ${sync.data.error_message ?? '-'}`)
  if (sync.data?.status === 'partial') uyarilar.push(`Son senkron kısmi tamamlandı: ${sync.data.error_message ?? '-'}`)
  if ((basarisiz.count ?? 0) > 0) uyarilar.push(`Stok kuyruğunda ${basarisiz.count} başarısız kayıt var.`)
  if ((bekleyen.count ?? 0) > 20) uyarilar.push(`Stok kuyruğunda ${bekleyen.count} bekleyen kayıt birikti.`)
  if (!g) uyarilar.push(`${gun} için analitik özeti üretilmemiş (rollup cron'u koşmamış olabilir).`)
  // Sayaç sessizce durabilir (22 Ara 2026); özet satırı sıfırla yazıldığı için
  // yukarıdaki uyarı bunu yakalamaz.
  const ortalama = oncekiler.reduce((t, s) => t + (Number(s.page_views) || 0), 0) / (oncekiler.length || 1)
  if (g && ortalama >= 5 && (Number(g.page_views) || 0) < ortalama * 0.2) {
    uyarilar.push(
      `Dün yalnız ${g.page_views ?? 0} sayfa görüntüleme kaydedildi (haftalık ortalama ${Math.round(ortalama)}). Sayaç durmuş olabilir.`
    )
  }
  if (g && (g.begin_checkout ?? 0) > 0 && satislar.length === 0) {
    uyarilar.push(`${g.begin_checkout} kez ödemeye başlandı ama hiç sipariş tamamlanmadı.`)
  }
  // Yedek pazar sabahı kendiliğinden alınır; ekranı kimse açmıyorsa eksiği de görülmez.
  const sonYedek = yedekler.data?.[0]
  const yedekGunu = sonYedek ? Math.floor((Date.now() - Date.parse(sonYedek.name.slice(0, 10))) / 86_400_000) : null
  if (sonYedek?.name.includes('-EKSIK')) uyarilar.push('Haftalık yedek eksik alındı; panelde Yedekler ekranından yeniden alın.')
  else if (yedekGunu != null && yedekGunu > 8) uyarilar.push(`Son yedek ${yedekGunu} gün önce alınmış; panelde Yedekler ekranından yeni yedek alın.`)
  if (!kargonomi.ok) uyarilar.push(`Kargonomi yanıt vermiyor: ${kargonomi.not ?? '-'}.`)
  if (!resend.ok) uyarilar.push(`E-posta servisi (Resend) yanıt vermiyor: ${resend.not ?? '-'}.`)

  return {
    gun,
    ziyaretci: g?.visitors ?? 0,
    oturum: g?.sessions ?? 0,
    sayfaGoruntuleme: g?.page_views ?? 0,
    sepeteEkleme: g?.add_to_cart ?? 0,
    odemeBaslatma: g?.begin_checkout ?? 0,
    siparis: satislar.length,
    ciro: topla(satislar),
    havaleBekleyen: { adet: bekleyenHavale.length, tutar: topla(bekleyenHavale) },
    yarimKart: { adet: yarimKart.length, yanitlar: [...new Set(bankaYanitlari)].slice(0, 4) },
    syncDurum: sync.data?.status ?? 'kayıt yok',
    syncYasiSaat,
    stokKuyrugu: { bekleyen: bekleyen.count ?? 0, basarisiz: basarisiz.count ?? 0 },
    uyarilar,
  }
}

async function calistir(gonder: boolean) {
  const basla = Date.now()
  const notlar: string[] = []
  const adim = async <T,>(ad: string, is: () => Promise<T>): Promise<T | null> => {
    try {
      return await is()
    } catch (e) {
      const mesaj = e instanceof Error ? e.message : String(e)
      console.error(`[sağlık] ${ad}:`, mesaj)
      notlar.push(`Sabah denetiminde "${ad}" adımı tamamlanamadı: ${mesaj}`)
      return null
    }
  }

  // 1) Dönüşü hiç gelmeyen kart ödemeleri: müşteri ödeyip sekmeyi kapattıysa
  // sipariş burada açılır. Önizlemede de çalışır — bu bir okuma değil, gerçek
  // bir düzeltmedir ve tekrar çalıştırılması zararsızdır.
  const kart = await kartSupurgesi('[sağlık]')
  if (kart?.odendi) notlar.push(`Kart: dönüşü gelmeyen ${kart.odendi} ödeme bu sabah onaylandı ve sipariş açıldı.`)
  if (kart?.inceleme) notlar.push(`Kart: ${kart.inceleme} ödeme incelemede — ayrı e-postaya bakın.`)
  if (kart?.hata) notlar.push(`Kart: ${kart.hata} ödeme Tosla'ya sorulamadı; bir sonraki denetimde yeniden denenecek.`)

  // 2) Gitmesi gerekirken gitmemiş postalar. Önizlemede çalışmaz: müşteriye
  // posta yollar.
  const postalar = gonder ? await adim('gitmeyen postalar', () => siparisPostalariniSupur()) : null
  if (postalar?.musteri.length) notlar.push(`Müşteriye ulaşmamış posta yeniden gönderildi: ${postalar.musteri.join(', ')}.`)
  if (postalar?.yonetici.length) notlar.push(`Size ulaşmamış sipariş bildirimi yeniden gönderildi: ${postalar.yonetici.join(', ')}.`)
  if (postalar?.hata) notlar.push(`${postalar.hata} posta yine gönderilemedi; yarın sabah yeniden denenecek.`)

  // 3) Kargo yoklaması (Faz 30) — webhook düşerse sipariş burada ilerler.
  const yoklama: YoklamaSonucu | null = await adim('kargo yoklaması', () =>
    gonderileriYokla(25, Math.max(0, YOKLAMA_BITIS_MS - (Date.now() - basla)))
  )
  if (yoklama?.ayrinti.length) console.warn('[sağlık] yoklama ilerletti:', yoklama.ayrinti.join(' | '))
  if (yoklama?.hata) notlar.push(`Kargo: ${yoklama.hata} gönderinin durumu okunamadı.`)
  if (yoklama?.kalan) notlar.push(`Kargo: süre dolduğu için ${yoklama.kalan} gönderi bu sabah sorulamadı.`)

  // 4) Rapor.
  const ham = await raporVerisi()
  const veri = { ...ham, uyarilar: [...notlar, ...ham.uyarilar] }
  if (!gonder) return { ...veri, kartSupurgesi: kart, mail: 'gönderilmedi (önizleme)' }

  const sonuc = await sendMail({
    to: await bildirimAdresi(),
    ...saglikRaporuEmail(veri),
    label: 'Günlük sağlık raporu',
  })
  return { ...veri, kartSupurgesi: kart, mail: sonuc.error ? `hata: ${sonuc.error}` : `gönderildi (${sonuc.id})` }
}

export async function GET(request: Request) {
  if (cronIstegiMi(request)) {
    // Çift tetiklenirse iki koşu da damgasız siparişi görüp aynı postayı yollardı.
    if (!(await hizSiniri('cron:saglik-raporu', 1, 600)).gecer) {
      return NextResponse.json({ ok: true, atlandi: 'az önce çalıştı' })
    }
    try {
      return NextResponse.json(await calistir(true))
    } catch (error: any) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
  }

  // Panelden önizleme: veriyi gösterir, mail ATMAZ.
  if (await adminIstegiMi(request)) {
    try {
      return NextResponse.json(await calistir(new URL(request.url).searchParams.get('gonder') === '1'))
    } catch (error: any) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }
  }

  return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
}
