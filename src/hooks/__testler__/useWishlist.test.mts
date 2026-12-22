/** Favorilerin hesapla birleşmesi (22 Ara 2026): hiçbir favori kaybolmaz, silinen geri gelmez. */
const { favoriBirlestir } = await import('../useWishlist.ts')

let gecti = 0, kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`${ok ? '  ✓' : '  ✗'} ${ad}${ok ? '' : ` → bulunan ${JSON.stringify(bulunan)}, beklenen ${JSON.stringify(beklenen)}`}`)
  if (ok) gecti++
  else kaldi++
}
const f = (items: string[], hesapta: string[] = []) => ({ items, hesapta })

const misafir = f(['a', 'b'])
esit('misafirin favorileri hesaba geçti', favoriBirlestir(misafir, misafir, ['a', 'b', 'c']), f(['a', 'b', 'c'], ['a', 'b', 'c']))
esit('hesaba yazılamadıysa listede bekler', favoriBirlestir(misafir, misafir, ['c']), f(['c', 'a', 'b'], ['c']))
esit('favorisi olmayan müşteride hesaptaki liste iner', favoriBirlestir(f([]), f([]), ['c']), f(['c'], ['c']))

const uye = f(['a', 'b'], ['a', 'b'])
esit('başka cihazda silinen geri gelmez', favoriBirlestir(uye, uye, ['b']), f(['b'], ['b']))
esit('hesap değişti: öncekinin favorisi taşınmaz', favoriBirlestir(uye, uye, ['z']), f(['z'], ['z']))

esit('eşitleme sürerken eklenen kalır', favoriBirlestir(uye, f(['a', 'b', 'y'], ['a', 'b']), ['a', 'b']), f(['a', 'b', 'y'], ['a', 'b']))
esit('eşitleme sürerken eklenip hesaba yazılan kalır', favoriBirlestir(uye, f(['a', 'b', 'y'], ['a', 'b', 'y']), ['a', 'b']), f(['a', 'b', 'y'], ['a', 'b', 'y']))
esit('eşitleme sürerken çıkarılan geri gelmez', favoriBirlestir(uye, f(['b'], ['b']), ['a', 'b']), f(['b'], ['b']))

console.log(`\n${gecti} geçti, ${kaldi} kaldı`)
process.exit(kaldi ? 1 : 0)
