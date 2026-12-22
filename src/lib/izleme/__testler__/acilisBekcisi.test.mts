import { createHash } from 'node:crypto'
import { runInNewContext } from 'node:vm'
import { ACILIS_BEKCISI, ACILIS_BEKCISI_OZETI } from '../acilisBekcisi.ts'
import { cspSabit, cspUret } from '../../security/basliklar.ts'

/** Açılış bekçisi testleri (22 Ara 2026): kopan açılış betiğinde bir kez yeniler, döngüye girmez. */
let gecti = 0, kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`${ok ? '  ✓' : '  ✗'} ${ad}${ok ? '' : ` → bulunan ${JSON.stringify(bulunan)}, beklenen ${JSON.stringify(beklenen)}`}`)
  if (ok) gecti++
  else kaldi++
}

/** Sahte sayfa: bekçi çalışır, sonra verilen dosyalar "inmez", en sonda sayfa yüklenir. */
function sayfa(ac: { depo?: Map<string, string> | null; cevrimici?: boolean; bicemler?: { sheet: { cssRules: unknown[] } | null }[] } = {}) {
  const depo = ac.depo === undefined ? new Map<string, string>() : ac.depo
  const dinleyen: Record<string, ((e: unknown) => void)[]> = {}
  const sonuc = { yenileme: 0, satir: 0 }
  const document = {
    readyState: 'interactive',
    body: { insertAdjacentHTML: () => { sonuc.satir++ } },
    querySelectorAll: () => ac.bicemler ?? [{ sheet: { cssRules: ['kural'] } }],
  }
  const konum = { pathname: '/urun/x', reload: () => { sonuc.yenileme++ } }
  const pencere: Record<string, unknown> = {
    addEventListener: (ad: string, f: (e: unknown) => void) => (dinleyen[ad] ||= []).push(f),
    document,
    location: konum,
    navigator: { onLine: ac.cevrimici ?? true },
    get sessionStorage() {
      if (!depo) throw new Error('SecurityError')
      return { getItem: (a: string) => depo.get(a) ?? null, setItem: (a: string, d: string) => depo.set(a, d) }
    },
  }
  pencere.window = pencere
  runInNewContext(ACILIS_BEKCISI, pencere)
  return {
    sonuc,
    konum,
    yenile: () => (pencere.nbYenile as () => boolean)(),
    kop: (hedef: unknown) => dinleyen.error?.forEach((f) => f({ target: hedef })),
    yuklendi: () => { document.readyState = 'complete'; dinleyen.load?.forEach((f) => f({})) },
  }
}
const oge = (o: { src?: string; href?: string; rel?: string; async?: boolean }) => ({ ...o, hasAttribute: (a: string) => a === 'async' && Boolean(o.async) })
const betik = oge({ src: 'https://x/_next/static/chunks/a.js', async: true })
const bicem = oge({ href: 'https://x/_next/static/chunks/a.css', rel: 'stylesheet' })

for (const [ad, hedef] of [['betik', betik], ['biçem', bicem]] as const) {
  const depo = new Map<string, string>()
  const ilk = sayfa({ depo })
  ilk.kop(hedef); ilk.kop(hedef); ilk.yuklendi()
  esit(`${ad} inmedi → bir kez yenilenir, uyarı yok`, ilk.sonuc, { yenileme: 1, satir: 0 })
  const ikinci = sayfa({ depo })
  ikinci.kop(hedef); ikinci.yuklendi()
  esit(`${ad} yine inmedi → yenilenmez, uyarı satırı çıkar`, ikinci.sonuc, { yenileme: 0, satir: 1 })
}
// Biçem, bekçi başlamadan önce kopmuşsa olayı kaçmıştır; Safari kopan biçemi boş dosya sayar.
for (const [ad, sheet] of [['biçem dosyası yok', null], ['biçem dosyası boş', { cssRules: [] }]] as const) {
  const onceKopan = sayfa({ bicemler: [{ sheet: { cssRules: ['kural'] } }, { sheet: sheet && { cssRules: [...sheet.cssRules] } }] })
  onceKopan.yuklendi()
  esit(`bekçiden önce kopan biçem (${ad}) → bir kez yenilenir`, onceKopan.sonuc, { yenileme: 1, satir: 0 })
}
const depoKapali = sayfa({ depo: null })
depoKapali.kop(betik); depoKapali.yuklendi()
esit('depo kapalı → döngüye girmez, uyarı çıkar', depoKapali.sonuc, { yenileme: 0, satir: 1 })
const cevrimdisi = sayfa({ cevrimici: false })
cevrimdisi.kop(betik); cevrimdisi.yuklendi()
esit('bağlantı yok → tarayıcının boş sayfasına düşmez, uyarı çıkar', cevrimdisi.sonuc, { yenileme: 0, satir: 1 })

const digerleri = sayfa()
digerleri.kop(oge({ src: 'https://x/_next/static/chunks/sonradan.js' })) // çalışma anında istenen parça
digerleri.kop(oge({ src: 'https://cdn.dsmcdn.com/foto.jpg' }))
digerleri.kop(oge({ href: 'https://x/_next/static/media/font.woff2', rel: 'preload' }))
digerleri.kop({}) // sıradan betik hatası (hedef pencere)
digerleri.yuklendi()
digerleri.kop(betik) // yükleme bittikten sonraki hatayı hata ekranı karşılar
esit('fotoğraf, yazı tipi, sonradan istenen parça ve yükleme sonrası karışmaz', digerleri.sonuc, { yenileme: 0, satir: 0 })

// Hata ekranının çağırdığı işlev (site içi geçişte kopan parça)
const gecis = sayfa()
gecis.yuklendi()
esit('hata ekranı: aynı adres bir kez yenilenir', [gecis.yenile(), gecis.yenile(), gecis.sonuc.yenileme], [true, false, 1])
gecis.konum.pathname = '/odeme'
esit('hata ekranı: başka adreste yeniden denenir', [gecis.yenile(), gecis.sonuc.yenileme], [true, 2])
esit('hata ekranı: bağlantı yoksa ya da depo kapalıysa yenilenmez', [sayfa({ cevrimici: false }).yenile(), sayfa({ depo: null }).yenile()], [false, false])

const ozet = `sha256-${createHash('sha256').update(ACILIS_BEKCISI).digest('base64')}`
esit('özet bekçinin bugünkü hâline ait', ACILIS_BEKCISI_OZETI, ozet)
esit("nonce'lu politika bekçiye izin verir", cspUret('abc', false).includes(`'nonce-abc' '${ozet}' '`), true)
// Özet, 'unsafe-inline'ı geçersiz kılar: önbellekten verilen sayfaların bütün satır içi betikleri dururdu.
esit('sabit politikaya özet girmez', cspSabit(false).includes('sha256-'), false)

console.log(`\n${gecti} geçti, ${kaldi} kaldı`)
process.exit(kaldi ? 1 : 0)
