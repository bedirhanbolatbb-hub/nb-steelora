import { strict as assert } from 'node:assert'
import { SILINMIS_AD } from '@/lib/account/hesapSilme'
import { kisaAd } from '../yorumlar.ts'

/** Değerlendirmede soyadı yayınlanmaz — çalıştır: npx tsx src/lib/yorum/__testler__/yorumlar.test.mts */
const durumlar: [string | null, string][] = [
  ['Ayşe Kaya', 'Ayşe K.'],
  ['ayşe nur işcan', 'ayşe İ.'],
  ['Zeynep', 'Zeynep'],
  ['  Elif   Su  Demir ', 'Elif D.'],
  [SILINMIS_AD, 'Müşteri'],
  ['', 'Müşteri'],
  [null, 'Müşteri'],
]
for (const [ad, beklenen] of durumlar) assert.equal(kisaAd(ad), beklenen)
console.log(`✓ ${durumlar.length} ad kısaltıldı`)
