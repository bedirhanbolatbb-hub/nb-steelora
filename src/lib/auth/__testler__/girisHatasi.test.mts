import { BAGLANTI_METNI, girisHataMetni } from '../girisHatasi.ts'

/** Giriş hatası metni (22 Ara 2026): yalnız gerçekten yanlış bilgide "hatalı" denir. */
const SIFRE = 'E-posta veya şifre hatalı'
const DURUMLAR: [string, { status?: number }, string][] = [
  ['yanlış şifre (400)', { status: 400 }, SIFRE],
  ['bağlantı koptu (0)', { status: 0 }, BAGLANTI_METNI],
  ['durum kodu yok', {}, BAGLANTI_METNI],
  ['sunucu hatası (500)', { status: 500 }, BAGLANTI_METNI],
  ['ağ geçidi (504)', { status: 504 }, BAGLANTI_METNI],
  ['çok deneme (429)', { status: 429 }, 'Çok sayıda deneme yapıldı. Lütfen birkaç dakika sonra yeniden deneyin.'],
]
let kaldi = 0
for (const [ad, hata, beklenen] of DURUMLAR) {
  const ok = girisHataMetni(hata) === beklenen
  console.log(`${ok ? '  ✓' : '  ✗'} ${ad}`)
  if (!ok) kaldi++
}
console.log(`\n${DURUMLAR.length - kaldi} geçti, ${kaldi} kaldı`)
if (kaldi) process.exit(1)
