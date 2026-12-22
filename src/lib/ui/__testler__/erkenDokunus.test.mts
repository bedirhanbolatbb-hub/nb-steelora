import { createHash } from 'node:crypto'
import { runInNewContext } from 'node:vm'
import { strict as assert } from 'node:assert'
import { cspSabit, cspUret } from '../../security/basliklar.ts'
import { ERKEN_DOKUNUS, ERKEN_DOKUNUS_OZETI } from '../erkenDokunus.ts'

/** Betikler inmeden basılan düğme beklemeye alınır, devralınınca bir kez tıklanır. */
type Dugme = { style: { opacity: string }; isConnected: boolean; tik: number; click: () => void; [k: string]: unknown }
function dugme(): Dugme {
  const d: Dugme = { style: { opacity: '' }, isConnected: true, tik: 0, click: () => { d.tik++ } }
  return d
}
function sayfa() {
  const dinleyen: Record<string, (e: unknown) => void> = {}
  const sira: (() => void)[] = []
  runInNewContext(ERKEN_DOKUNUS, {
    document: { addEventListener: (tur: string, f: (e: unknown) => void) => { dinleyen[tur] = f } },
    Event: class { constructor(public type: string) {} },
    setTimeout: (f: () => void) => { sira.push(f) },
  })
  return {
    /** Olay durdurulduysa true: React onu görmez. */
    bas(x: Dugme | null) {
      let durdu = 0
      dinleyen.click({ target: { closest: () => x }, preventDefault: () => { durdu++ }, stopImmediatePropagation: () => { durdu++ } })
      return durdu === 2
    },
    sec: (x: unknown) => dinleyen.change({ target: x }),
    bekle(kac: number) { for (let i = 0; i < kac && sira.length; i++) sira.shift()!() },
    bekleyen: () => sira.length,
  }
}
const devral = (d: Dugme) => { d['__reactProps$abc'] = {} }

{
  const s = sayfa(), d = dugme()
  assert.equal(s.bas(d), true)
  assert.equal(d.style.opacity, '.6', 'basıldığı görünür')
  s.bekle(5)
  assert.equal(d.tik, 0)
  devral(d); s.bekle(3)
  assert.deepEqual([d.tik, d.style.opacity, s.bekleyen()], [1, '', 0], 'devralınınca bir kez tıklanır')
}
{
  const s = sayfa(), d = dugme()
  devral(d)
  assert.equal(s.bas(d), false, 'çalışan düğmeye karışılmaz')
  assert.equal(s.bas(null), false, 'düğme dışına dokunma geçer')
}
{
  const s = sayfa(), a = dugme(), b = dugme()
  s.bas(a); s.bas(a); s.bas(b)
  assert.deepEqual([a.style.opacity, b.style.opacity, s.bekleyen()], ['', '.6', 1])
  devral(a); devral(b); s.bekle(5)
  assert.deepEqual([a.tik, b.tik], [0, 1], 'yalnız son basılan, bir kez')
}
{
  const s = sayfa(), d = dugme()
  s.bas(d); s.bekle(200)
  assert.deepEqual([d.tik, d.style.opacity, s.bekleyen()], [0, '', 0], 'betik hiç inmezse vazgeçer')
  s.bas(d); d.isConnected = false; s.bekle(1)
  assert.equal(s.bekleyen(), 0, 'sayfadan kalkan düğme beklenmez')
}

{
  // Açılır kutu: betikler inmeden yapılan son seçim, devralınınca bir kez iletilir.
  const giden: string[] = []
  const kutu = (tagName = 'SELECT') => ({ tagName, value: '', dispatchEvent(o: { type: string }) { giden.push(o.type + ':' + this.value) } }) as Dugme & { value: string }
  const s = sayfa(), k = kutu()
  k.value = 'yeni'; s.sec(k); k.value = 'fiyat-artan'; s.sec(k); s.bekle(5)
  assert.deepEqual([giden, s.bekleyen()], [[], 1], 'iki seçim tek bekleyiş')
  k.value = ''; devral(k); s.bekle(3)
  assert.deepEqual([giden, s.bekleyen()], [['change:fiyat-artan'], 0], 'son seçim, bir kez')
  s.sec(k); s.sec(kutu('INPUT'))
  assert.equal(s.bekleyen(), 0, 'çalışan kutuya ve başka alanlara karışılmaz')
  const l = kutu(); s.sec(l); s.bekle(200)
  assert.deepEqual([giden.length, s.bekleyen()], [1, 0], 'betik hiç inmezse vazgeçer')
}

const ozet = `sha256-${createHash('sha256').update(ERKEN_DOKUNUS).digest('base64')}`
assert.equal(ERKEN_DOKUNUS_OZETI, ozet, 'özet betiğin bugünkü hâline ait')
assert.ok(cspUret('abc', false).includes(`'${ozet}'`), "nonce'lu politika betiğe izin verir")
assert.ok(!cspSabit(false).includes('sha256-'), "sabit politikada özet, 'unsafe-inline' iznini geçersiz kılardı")
console.log('✓ erken dokunuş')
