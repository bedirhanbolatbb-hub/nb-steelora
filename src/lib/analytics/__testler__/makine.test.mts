import { makineleriBul } from '../makine.ts'

/** Makine ayıklama testleri (22 Ara 2026). Robot ve yoğun insan örnekleri makine.ts'teki canlı ölçümlerdir. */
let gecti = 0, kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`${ok ? '  ✓' : '  ✗'} ${ad}${ok ? '' : ` → bulunan ${JSON.stringify(bulunan)}, beklenen ${JSON.stringify(beklenen)}`}`)
  if (ok) gecti++
  else kaldi++
}
const t0 = Date.parse('2026-12-22T12:00:00Z')
const olay = (session_id: string, event: string, sn: number, path: string) => ({
  event, session_id, path, occurred_at: new Date(t0 + sn * 1000).toISOString(),
})
const robotMu = (olaylar: ReturnType<typeof olay>[]) => makineleriBul(olaylar).oturum === 1

const arayan = [
  olay('m', 'page_view', 0, '/'),
  ...Array.from({ length: 41 }, (_, i) => olay('m', 'search', 2 + i, '/')),
  olay('m', 'product_view', 44, '/urun/x'),
  olay('m', 'page_view', 44, '/urun/x'),
  olay('m', 'add_to_cart', 46, '/urun/x'),
]
esit('dört arama yapıp sepete ekleyen müşteri sayılır (41 arama, 46 sn)', robotMu(arayan), false)
esit('en yoğun gerçek müşteri sayılır (26 sayfa)', robotMu(Array.from({ length: 26 }, (_, i) => olay('i', 'page_view', i * 240, `/s/${i}`))), false)
esit('1,4 dakikada 267 sayfa hareketi robottur', robotMu(Array.from({ length: 267 }, (_, i) => olay('r', i % 2 ? 'page_view' : 'product_view', i * 0.31, `/urun/${i % 60}`))), true)
esit('91 dakikada 485 farklı sayfa robottur', robotMu(Array.from({ length: 485 }, (_, i) => olay('r', 'page_view', i * 11, `/s/${i}`))), true)
esit('ayıklanan robotun bütün hareketleri sayılır', makineleriBul([...Array.from({ length: 100 }, (_, i) => olay('r', 'page_view', i, `/s/${i}`)), olay('r', 'search', 5, '/')]).olay, 101)

console.log(`\n${gecti} geçti, ${kaldi} kaldı`)
process.exit(kaldi ? 1 : 0)
