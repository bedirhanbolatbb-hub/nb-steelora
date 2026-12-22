/**
 * Onaylanan sözleşme metninin değişmeyen kopyasını üretir (22 Ara 2026).
 *
 *   node araclar/sozlesme-kopyasi.mjs http://localhost:3000 2026-12-22.1
 *
 * Çalışan siteden ön bilgilendirme formunu ve mesafeli satış sözleşmesini
 * okuyup tek dosyaya yazar: public/sozlesme/<sürüm>.html. Sipariş postası bu
 * adrese bağlanır; metin sonradan değişse de müşteri onayladığı metni görür.
 * Aynı metnin PDF'i (public/sozlesme/<sürüm>.pdf) postaya eklenir
 * (lib/emails/siparisPostasi.ts): bağlantı sayfayı gösterir, ek müşteride kalır.
 * PDF için makinede Playwright gerekir; yoksa yalnız .html yazılır ve betik
 * bunu söyler. .html varken yeniden çalıştırmak eksik PDF'i ondan üretir.
 *
 * SOZLESME_SURUMU (src/lib/legal/sozlesme.ts) yükseltilince YENİ dosya üretilir;
 * var olan dosya değiştirilmez ve silinmez (betik üzerine yazmayı reddeder).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const [taban, surum] = process.argv.slice(2)
if (!taban || !/^\d{4}-\d{2}-\d{2}\.\d+$/.test(surum ?? '')) {
  console.error('Kullanım: node araclar/sozlesme-kopyasi.mjs <site adresi> <sürüm>')
  process.exit(1)
}
const dosya = `public/sozlesme/${surum}.html`
const pdf = `public/sozlesme/${surum}.pdf`
if (existsSync(dosya)) {
  if (existsSync(pdf)) {
    console.error(`${dosya} ve PDF'i zaten var; onaylanmış metin değiştirilmez.`)
    process.exit(1)
  }
  await pdfYaz()
  process.exit(0)
}

/** Yazılmış .html dosyasının PDF'i. Metin aynıdır, yeniden okunmaz. */
async function pdfYaz() {
  let chromium
  try {
    ;({ chromium } = createRequire(import.meta.url)('playwright'))
  } catch {
    console.error(`Playwright yok: ${pdf} yazılamadı. Bu dosya yayından önce üretilmeli (posta eki).`)
    process.exit(2)
  }
  const tarayici = await chromium.launch()
  const sayfa = await tarayici.newPage()
  await sayfa.setContent(readFileSync(dosya, 'utf8'), { waitUntil: 'load' })
  await sayfa.pdf({
    path: pdf,
    format: 'A4',
    margin: { top: '18mm', bottom: '18mm', left: '16mm', right: '16mm' },
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: `<div style="width:100%;text-align:center;font:9px Georgia,serif;color:#6b665d">NB Steelora · sürüm ${surum} · <span class="pageNumber"></span>/<span class="totalPages"></span></div>`,
  })
  await tarayici.close()
  console.log(`${pdf} yazıldı`)
}

/** Belge gövdesi: LegalPageLayout'un metin kutusu (iç içe div'ler sayılarak kapanışı bulunur). */
function govde(html) {
  const isaret = html.indexOf('max-w-[68ch] space-y-6')
  if (isaret < 0) throw new Error('belge gövdesi bulunamadı')
  const bas = html.indexOf('>', isaret) + 1
  const etiket = /<(\/?)div\b[^>]*>/g
  etiket.lastIndex = bas
  let derinlik = 1
  for (let m = etiket.exec(html); m; m = etiket.exec(html)) {
    derinlik += m[1] ? -1 : 1
    if (derinlik === 0) return html.slice(bas, m.index)
  }
  throw new Error('belge gövdesinin sonu bulunamadı')
}

const sade = (html) =>
  html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s(?:class|style|data-[\w-]+|rel|target)="[^"]*"/g, '')
    .replace(/href="\//g, 'href="https://www.nbsteelora.com/')
    .trim()

async function belge(yol, ad) {
  const yanit = await fetch(taban + yol)
  if (!yanit.ok) throw new Error(`${yol}: ${yanit.status}`)
  const metin = sade(govde(await yanit.text()))
  if (!metin.includes(surum)) throw new Error(`${yol} sayfasında ${surum} yazmıyor; yanlış sürüm kopyalanmaz`)
  return `<article>\n<h1>${ad}</h1>\n${metin}\n</article>`
}

const belgeler = [
  await belge('/on-bilgilendirme-formu', 'Ön Bilgilendirme Formu'),
  await belge('/mesafeli-satis-sozlesmesi', 'Mesafeli Satış Sözleşmesi'),
]
mkdirSync('public/sozlesme', { recursive: true })
writeFileSync(
  dosya,
  `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Sözleşme sürümü ${surum} | NB Steelora</title>
<style>
body{max-width:68ch;margin:0 auto;padding:24px 16px 64px;font:16px/1.65 Georgia,serif;color:#2b2925;background:#fff}
h1{font-size:28px;line-height:1.2;margin:48px 0 16px}h2{font-size:21px;margin:32px 0 8px}
dl div{margin:0 0 6px}dt{display:inline;color:#6b665d}dt::after{content:": "}dd{display:inline;margin:0}
a{color:#6b5320}small{font-size:14px}
</style>
</head>
<body>
<p>Bu belge, NB Steelora siparişlerinde <strong>${surum}</strong> sürümüyle onaylanan metinlerin değişmeyen kopyasıdır. Yürürlükteki metin: <a href="https://www.nbsteelora.com/mesafeli-satis-sozlesmesi">nbsteelora.com/mesafeli-satis-sozlesmesi</a></p>
${belgeler.join('\n')}
</body>
</html>
`
)
console.log(`${dosya} yazıldı`)
await pdfYaz()
