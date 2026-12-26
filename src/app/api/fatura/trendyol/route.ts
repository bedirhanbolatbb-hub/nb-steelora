import { NextResponse } from 'next/server'
import { adminIstegiMi, cronIstegiMi } from '@/lib/admin/requireAdmin'
import { gibAcikMi } from '@/lib/fatura/gibAnahtari'
import { trendyolaFatura } from '@/lib/fatura/trendyolaFaturaIsi'
import { trendyolaGonder } from '@/lib/fatura/trendyolaGonder'
import { talepDenetimi, talepKaydet, talepKalemi, talepleriOku, talepSil } from '@/lib/fatura/trendyolTalepleri'

/**
 * Trendyol'a kesilecek faturalar — yalnız panel oturumuyla.
 * Ayrıntı: lib/fatura/trendyolaFatura.ts, trendyolTalepleri.ts,
 * trendyolaGonder.ts, docs/fatura-otomatik.md.
 *
 *  GET  ?liste=1                     Trendyol'dan okunmuş talep listesi
 *  GET  ?kod=…                       o talebin taslak önizlemesi (yazmaz)
 *  GET  ?kod=…&gonder=1              imzalı belgenin Trendyol'a gönderim önizlemesi
 *  POST ?islem=talep   (JSON gövde)  talep kaydı ekle/güncelle (ekrandan okunan değerler)
 *  POST ?islem=sil&kod=…             talep kaydını sil
 *  POST ?islem=kes&kod=…&onay=evet   taslağı aç (imzasız; imza BB'de)
 *  POST ?islem=gonder&kod=…&onay=evet imzalı belgeyi ebelge@trendyol.com'a gönder
 *
 * GET cron (FATURA_OTOMATIK=evet): durumu "…Bekleniyor" olan her kayıtlı talep için
 *   - belge yoksa taslağı açar (Trendyol'un ekranındaki tutar/KDV/açıklamayla; imza BB'de),
 *   - belge imzalıysa ve kod TZM ise (Trendyol'un yazılı şartı) ebelge@trendyol.com'a gönderir.
 *   KRM gibi kodlarda Trendyol belgeyi sistemden kendisi okur; e-posta atılmaz.
 *   Talep listesi Trendyol API'sinde yok; günlük işte panelden okunup kaydedilir.
 *
 * Eski yol (26 Kas) korunur: GET/POST ?kod=&tutar=&oran=&kalem=[&kaynak=&kaynakTarih=][&onay=evet].
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const yanit = (govde: unknown, durum = 200) =>
  NextResponse.json(govde, { status: durum, headers: { 'Cache-Control': 'private, no-store, max-age=0', 'X-Robots-Tag': 'noindex' } })

function parametreler(url: string) {
  const p = new URL(url).searchParams
  const al = (k: string) => (p.get(k) ?? '').trim()
  return { al, kod: al('kod').toUpperCase() }
}

async function kayitliGirdi(kod: string) {
  const t = (await talepleriOku()).find((x) => x.kod === kod)
  if (!t) return null
  return { talep: t, girdi: { kod: t.kod, toplam: t.toplam, oran: t.oran, kalem: talepKalemi(t), istisna: t.istisna } }
}

const CRON_TUR_SINIRI = 3

async function otomatikTur() {
  const sonuc: { kod: string; is: string }[] = []
  const bekleyen = (await talepleriOku()).filter((t) => /bekleniyor/i.test(t.durum)).slice(0, CRON_TUR_SINIRI)
  for (const t of bekleyen) {
    const imzali = await trendyolaGonder('onizleme', t.kod, t.toplam)
    if (imzali.tamam) {
      if (!t.kod.startsWith('TZM')) {
        sonuc.push({ kod: t.kod, is: 'imzalı; Trendyol kendisi okur' })
        continue
      }
      const g = await trendyolaGonder('gonder', t.kod, t.toplam)
      sonuc.push({ kod: t.kod, is: g.tamam ? 'Trendyol’a gönderildi' : `gönderilmedi: ${g.neden ?? ''}` })
      continue
    }
    const k = await kayitliGirdi(t.kod)
    if (!k) continue
    const f = await trendyolaFatura('kes', k.girdi)
    sonuc.push({ kod: t.kod, is: f.tamam ? 'taslak açıldı (imza bekliyor)' : `taslak yok: ${f.neden ?? ''}` })
  }
  return sonuc
}

export async function GET(request: Request) {
  if (cronIstegiMi(request)) {
    if (process.env.FATURA_OTOMATIK?.trim() !== 'evet') return yanit({ kapali: true })
    if (!(await gibAcikMi())) return yanit({ gib: 'kapalı' })
    return yanit({ tur: await otomatikTur() })
  }
  if (!(await adminIstegiMi(request))) return yanit({ error: 'Yetkisiz' }, 401)
  const { al, kod } = parametreler(request.url)
  if (al('liste')) return yanit({ talepler: await talepleriOku() })
  if (!al('tutar')) {
    const k = await kayitliGirdi(kod)
    if (!k) return yanit({ tamam: false, neden: 'bu kodla kayıtlı talep yok' }, 404)
    const s = al('gonder') ? await trendyolaGonder('onizleme', kod, k.talep.toplam) : await trendyolaFatura('onizleme', k.girdi)
    return yanit(s, s.tamam ? 200 : 422)
  }
  const s = await trendyolaFatura(
    'onizleme',
    { kod, toplam: Number(al('tutar')), oran: Number(al('oran')), kalem: al('kalem'), istisna: al('istisna') || undefined },
    al('kaynak') ? { belge: al('kaynak').toUpperCase(), tarih: al('kaynakTarih') } : undefined
  )
  return yanit(s, s.tamam ? 200 : 422)
}

export async function POST(request: Request) {
  if (!(await adminIstegiMi(request))) return yanit({ error: 'Yetkisiz' }, 401)
  const kaynakBaslik = request.headers.get('origin')
  if (!kaynakBaslik || kaynakBaslik !== new URL(request.url).origin) return yanit({ error: 'Yetkisiz' }, 403)
  const { al, kod } = parametreler(request.url)
  const islem = al('islem')

  if (islem === 'talep') {
    const govde = await request.json().catch(() => null)
    const d = talepDenetimi(govde ?? {})
    if (!d.tamam) return yanit({ tamam: false, neden: d.neden }, 422)
    return yanit({ tamam: true, talepler: await talepKaydet(d.talep) })
  }
  if (islem === 'sil') return yanit({ tamam: true, talepler: await talepSil(kod) })

  if (al('onay') !== 'evet') return yanit({ tamam: false, neden: 'onay=evet olmadan işlem yapılmaz' }, 400)

  if (islem === 'kes' || islem === 'gonder') {
    const k = await kayitliGirdi(kod)
    if (!k) return yanit({ tamam: false, neden: 'bu kodla kayıtlı talep yok' }, 404)
    const s = islem === 'kes' ? await trendyolaFatura('kes', k.girdi) : await trendyolaGonder('gonder', kod, k.talep.toplam)
    return yanit(s, s.tamam ? 200 : 422)
  }

  const s = await trendyolaFatura(
    'kes',
    { kod, toplam: Number(al('tutar')), oran: Number(al('oran')), kalem: al('kalem'), istisna: al('istisna') || undefined },
    al('kaynak') ? { belge: al('kaynak').toUpperCase(), tarih: al('kaynakTarih') } : undefined
  )
  return yanit(s, s.tamam ? 200 : 422)
}
