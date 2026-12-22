/** npx tsx src/lib/__testler__/teslimTarihi.test.mts — tahmini teslim tarihi. */
import { tahminiTeslimEtiketi } from '../shipping'

let gecti = 0
let kaldi = 0
function esit(ad: string, bulunan: unknown, beklenen: unknown) {
  if (bulunan === beklenen) gecti++
  else {
    kaldi++
    console.log(`KALDI  ${ad}\n       beklenen ${beklenen}\n       bulunan  ${bulunan}`)
  }
}

const an = (s: string) => new Date(s)

// 2 iş günü sonra – 7 iş günü sonra.
esit('salı', tahminiTeslimEtiketi(an('2026-12-22T09:00:00+03:00')), '24–31 Aralık')
esit('ay değişir', tahminiTeslimEtiketi(an('2026-11-24T09:00:00+03:00')), '26 Kasım – 3 Aralık')
esit('cuma: hafta sonu sayılmaz', tahminiTeslimEtiketi(an('2026-12-11T09:00:00+03:00')), '15–22 Aralık')
// 1 Ocak (cuma) iş günü değildir.
esit('yılbaşı', tahminiTeslimEtiketi(an('2026-12-23T09:00:00+03:00')), '25 Aralık – 4 Ocak')
esit('yılbaşı hemen öncesi', tahminiTeslimEtiketi(an('2026-12-31T09:00:00+03:00')), '5–12 Ocak')
// Gece 01.00'de İstanbul günü esastır (UTC'de hâlâ önceki gün).
esit('gece yarısından sonra', tahminiTeslimEtiketi(an('2026-12-22T01:00:00+03:00')), '24–31 Aralık')

console.log(`${gecti} geçti, ${kaldi} kaldı`)
if (kaldi) process.exit(1)
