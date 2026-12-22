import { oncekiDonem } from '../report.ts'

/** Karşılaştırma dönemi testleri (22 Ara 2026): "Bugün 00–12", dünün 00–12'siyle karşılaşır. */
let gecti = 0, kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`${ok ? '  ✓' : '  ✗'} ${ad}${ok ? '' : ` → bulunan ${JSON.stringify(bulunan)}, beklenen ${JSON.stringify(beklenen)}`}`)
  if (ok) gecti++
  else kaldi++
}
const an = (s: string) => new Date(`${s}+03:00`)
const yaz = (d: Date) => new Date(d.getTime() + 3 * 3600_000).toISOString().slice(0, 16)
const onceki = (bas: string, bit: string) => {
  const d = oncekiDonem({ baslangic: an(bas), bitis: an(bit), etiket: '' })
  return [yaz(d.baslangic), yaz(d.bitis)]
}
esit('bugün 00–12 → dün 00–12', onceki('2026-12-22T00:00', '2026-12-22T12:00'), ['2026-12-21T00:00', '2026-12-21T12:00'])
esit('dün → önceki gün', onceki('2026-12-21T00:00', '2026-12-22T00:00'), ['2026-12-20T00:00', '2026-12-21T00:00'])
esit('son 7 gün', onceki('2026-12-16T00:00', '2026-12-22T12:00'), ['2026-12-09T00:00', '2026-12-15T12:00'])
esit('son 30 gün', onceki('2026-11-23T00:00', '2026-12-22T12:00'), ['2026-10-24T00:00', '2026-11-22T12:00'])
esit('gece yarısı tam 00.00 → dün 00.00', onceki('2026-12-22T00:00', '2026-12-22T00:00'), ['2026-12-21T00:00', '2026-12-21T00:00'])

console.log(`\n${gecti} geçti, ${kaldi} kaldı`)
process.exit(kaldi ? 1 : 0)
