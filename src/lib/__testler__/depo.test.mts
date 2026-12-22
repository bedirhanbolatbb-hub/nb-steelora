import { createJSONStorage, persist } from 'zustand/middleware'
import { createStore } from 'zustand/vanilla'

/** Güvenli depo testleri (22 Ara 2026): dört bozuk depo hâlinde de fırlatmaz, değer o sayfada kalır. */
let gecti = 0, kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`${ok ? '  ✓' : '  ✗'} ${ad}${ok ? '' : ` → bulunan ${JSON.stringify(bulunan)}, beklenen ${JSON.stringify(beklenen)}`}`)
  if (ok) gecti++
  else kaldi++
}

class SahteDepo {
  k = new Map<string, string>()
  getItem(a: string) { return this.k.get(a) ?? null }
  setItem(a: string, d: string) { this.k.set(a, String(d)) }
  removeItem(a: string) { this.k.delete(a) }
}
type Dinleyici = (o: object) => void
const dinleyen: Record<string, Dinleyici[]> = {}
const dinle = (ad: string, f: Dinleyici) => { (dinleyen[ad] ||= []).push(f) }
const olay = (ad: string, o: object = {}) => (dinleyen[ad] || []).forEach((f) => f(o))
type Pencere = { addEventListener: typeof dinle; localStorage?: unknown; sessionStorage?: unknown }
const pencere: Pencere = { addEventListener: dinle }
const g = globalThis as unknown as { window?: Pencere; document?: { visibilityState: string; addEventListener: typeof dinle } }
g.document = { visibilityState: 'visible', addEventListener: dinle }

const { oku, yaz, sil, guvenliDepo, digerSekmeDegisince } = await import('../depo.ts')

// Sunucu: pencere yok → yazılmaz, bellekte de birikmez
esit('sunucuda yaz false', yaz('s', '1'), false)
esit('sunucuda oku null', oku('s'), null)

g.window = pencere
const saglam = new SahteDepo(), oturumluk = new SahteDepo()
pencere.localStorage = saglam
pencere.sessionStorage = oturumluk
esit('sağlam depo: yazılır ve kalıcı', yaz('a', '1'), true)
esit('sağlam depo: okunur', oku('a'), '1')
esit('oturum ayrı depo', [yaz('a', '2', 'oturum'), oku('a', 'oturum'), oku('a')], [true, '2', '1'])
sil('a')
esit('silinir', oku('a'), null)

// Kota dolu: yazma reddedilir, eski kayıt okunabilir
saglam.setItem('k', 'eski')
saglam.setItem = () => { throw new Error('QuotaExceededError') }
esit('kota dolu: false döner', yaz('k', 'yeni'), false)
esit('kota dolu: yeni değer okunur', oku('k'), 'yeni')
sil('k')
esit('kota dolu: silince depodaki de gider', oku('k'), null)

// Erişim fırlatıyor / depo null
for (const [ad, deger] of [['fırlatır', 'hata'], ['null', null]] as const) {
  const p: Pencere = { addEventListener: dinle }
  for (const d of ['localStorage', 'sessionStorage'])
    Object.defineProperty(p, d, { get() { if (deger === 'hata') throw new Error('SecurityError'); return null } })
  g.window = p
  esit(`depo ${ad}: oku null`, oku(`x-${ad}`), null)
  esit(`depo ${ad}: yaz false, değer sayfada kalır`, [yaz(`x-${ad}`, '7'), oku(`x-${ad}`)], [false, '7'])
  sil(`x-${ad}`)
  esit(`depo ${ad}: sil`, oku(`x-${ad}`), null)
  // zustand ile: çökmeden çalışır
  const store = createStore<{ items: string[]; ekle: (x: string) => void }>()(
    persist((set, get) => ({ items: [], ekle: (x) => set({ items: [...get().items, x] }) }), { name: `z-${ad}`, storage: createJSONStorage(() => guvenliDepo) })
  )
  store.getState().ekle('u1')
  esit(`depo ${ad}: zustand listesi çalışır`, store.getState().items, ['u1'])
}

// İki sekme: başka sekme yazarsa haber verilir, kendi yazdığımızda verilmez
const ortak = new SahteDepo()
pencere.localStorage = ortak
g.window = pencere
let haber = 0
guvenliDepo.setItem('sepet', 'A')
digerSekmeDegisince('sepet', () => { haber++; guvenliDepo.getItem('sepet') })
olay('visibilitychange'); olay('pageshow')
esit('kendi yazdığımız değişiklik haber değildir', haber, 0)
ortak.setItem('sepet', 'B')
olay('storage', { key: 'baska' })
esit('başka anahtarın olayı yok sayılır', haber, 0)
olay('storage', { key: 'sepet' })
esit('başka sekmenin yazdığı haber verilir', haber, 1)
olay('visibilitychange')
esit('aynı değişiklik ikinci kez haber olmaz', haber, 1)
ortak.setItem('sepet', 'C')
olay('visibilitychange')
esit('olay gelmese de sekmeye dönünce fark edilir', haber, 2)

console.log(`\n${gecti} geçti, ${kaldi} kaldı`)
if (kaldi) process.exit(1)
