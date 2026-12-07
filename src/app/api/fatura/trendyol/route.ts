import { NextResponse } from 'next/server'
import { adminIstegiMi } from '@/lib/admin/requireAdmin'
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

export async function GET(request: Request) {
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
