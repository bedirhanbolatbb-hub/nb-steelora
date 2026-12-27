import { NextResponse } from 'next/server'
import { adminIstegiMi } from '@/lib/admin/requireAdmin'
import { dugmeyle } from '@/lib/fatura/gibAnahtari'
import { trendyolaFatura } from '@/lib/fatura/trendyolaFaturaIsi'
import { trendyolaGonder } from '@/lib/fatura/trendyolaGonder'
import { talepDenetimi, talepKaydet, talepKalemi, talepleriOku, talepSil } from '@/lib/fatura/trendyolTalepleri'

/**
 * Trendyol'a kesilecek faturalar — yalnız panel oturumuyla, yalnız düğmeyle.
 * Ayrıntı: lib/fatura/trendyolaFatura.ts, trendyolTalepleri.ts,
 * trendyolaGonder.ts, docs/fatura-otomatik.md.
 *
 *  GET  ?liste=1                      Trendyol'dan okunmuş talep listesi (GİB'e girmez)
 *  POST ?islem=talep   (JSON gövde)   talep kaydı ekle/güncelle (ekrandan okunan değerler)
 *  POST ?islem=sil&kod=…              talep kaydını sil
 *  POST ?islem=onizle&kod=…[&gonder=1] taslağın ya da gönderimin önizlemesi (yazmaz)
 *  POST ?islem=kes&kod=…&onay=evet    taslağı aç (imzasız; imza BB'de)
 *  POST ?islem=gonder&kod=…&onay=evet imzalı belgeyi ebelge@trendyol.com'a gönder
 *
 * 27 Ara 2026: zamanlanmış tur kaldırıldı; GİB'e yalnız bu düğmelerle girilir.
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
  return yanit({ talepler: await talepleriOku() })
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

  if (islem !== 'onizle' && islem !== 'kes' && islem !== 'gonder') return yanit({ tamam: false, neden: 'bilinmeyen işlem' }, 400)
  if (islem !== 'onizle' && al('onay') !== 'evet') return yanit({ tamam: false, neden: 'onay=evet olmadan işlem yapılmaz' }, 400)

  const k = await kayitliGirdi(kod)
  if (!k) return yanit({ tamam: false, neden: 'bu kodla kayıtlı talep yok' }, 404)
  const gonderim = islem === 'gonder' || (islem === 'onizle' && al('gonder') !== '')
  const s = await dugmeyle<{ tamam: boolean }>(() =>
    gonderim
      ? trendyolaGonder(islem === 'gonder' ? 'gonder' : 'onizleme', kod, k.talep.toplam)
      : trendyolaFatura(islem === 'kes' ? 'kes' : 'onizleme', k.girdi)
  )
  return yanit(s, s.tamam ? 200 : 422)
}
