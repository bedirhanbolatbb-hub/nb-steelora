/** GİB kapısı: yalnız düğme açıkken VE panel düğmesinden gelen işte girilir; iptal yalnız onaylanana gider (27 Ara 2026). */
import { readFileSync } from 'node:fs'
process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://db.test'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'x'
process.env.GIB_KULLANICI = 'k'
process.env.GIB_SIFRE = 's'
process.env.TRENDYOL_SUPPLIER_ID = '1'
process.env.TRENDYOL_API_KEY = 'a'
process.env.TRENDYOL_API_SECRET = 'b'

let anahtar: string | null = null
let gibIstegi = 0
const komutlar: string[] = []
const iadeZamani = Date.now()
const belge = (no: number) => ({ ettn: `e${no}`, belgeNumarasi: `GIB202600000000${no}`, belgeTarihi: '20/12/2026', onayDurumu: 'Onaylandı' })
globalThis.fetch = (async (adres: string | URL | Request, init?: RequestInit) => {
  const u = String(adres instanceof Request ? adres.url : adres)
  const json = (v: unknown, durum = 200) => new Response(JSON.stringify(v), { status: durum, headers: { 'Content-Type': 'application/json' } })
  if (u.includes('earsivportal')) {
    gibIstegi++
    const a = new URLSearchParams(String(init?.body))
    if (u.includes('assos-login')) return json({ token: 't' })
    const cmd = a.get('cmd')!
    komutlar.push(cmd)
    const jp = JSON.parse(a.get('jp')!)
    if (cmd.endsWith('TASLAKLARI_GETIR')) return json({ data: komutlar.filter((k) => k === cmd).length % 20 === 1 ? [belge(1), belge(2)] : [] })
    if (cmd.endsWith('FATURA_GETIR')) {
      const n = jp.ettn.slice(1)
      return json({ data: { faturaTipi: 'SATIS', belgeNumarasi: belge(Number(n)).belgeNumarasi, not: `SİPARİŞ NO:1000000000${n}`, odenecekTutar: '100', malHizmetTable: [{ malHizmet: 'Küpe', miktar: 1 }] } })
    }
    return json({ data: 'İşlem başarıyla oluşturuldu' })
  }
  if (u.includes('db.test')) {
    if (u.includes('/alert_state')) {
      if ((init?.method ?? 'GET') === 'GET') return u.includes('gib_giris') ? json(anahtar === null ? [] : [{ fingerprint: anahtar }]) : json([])
      return json([{ key: 'fatura_kilit' }])
    }
    return json([])
  }
  if (u.includes('/claims')) {
    const t = (n: number) => ({ id: `t${n}`, orderNumber: `1000000000${n}`, orderDate: iadeZamani, claimDate: iadeZamani, lastModifiedDate: iadeZamani, items: [{ orderLine: { productName: 'Küpe' }, claimItems: [{ claimItemStatus: { name: 'Accepted' } }] }] })
    return json({ content: [t(1), t(2)], totalPages: 1 })
  }
  return json({ content: [], totalPages: 1 })
}) as typeof fetch

const { gibGiris } = await import('@/lib/fatura/gib')
const { dugmeyle, dugmelerAcikMi } = await import('@/lib/fatura/gibAnahtari')
const { faturaIsi } = await import('@/lib/fatura/is')
const { iadeIsi, iptalOnayi } = await import('@/lib/fatura/iadeIsi')

let kaldi = 0
const esit = (ad: string, b: unknown, x: unknown) => {
  const ok = JSON.stringify(b) === JSON.stringify(x)
  console.log(`  ${ok ? '✓' : '✗'} ${ad}${ok ? '' : ` → ${JSON.stringify(b)}`}`)
  if (!ok) kaldi++
}
const dene = async (deger: string | null, dugme: boolean) => {
  anahtar = deger
  gibIstegi = 0
  const is = () => gibGiris('k', 's').then(() => 'girdi', () => 'girmedi')
  return [dugme ? await dugmeyle(is) : await is(), gibIstegi]
}
esit('satır yok + düğme', await dene(null, true), ['girmedi', 0])
esit('kapalı + düğme', await dene('kapali', true), ['girmedi', 0])
esit('eski "acik" değeri açmaz', await dene('acik', true), ['girmedi', 0])
esit('açık ama düğme değil (zamanlı iş, GET)', await dene('dugme', false), ['girmedi', 0])
esit('açık + düğme', await dene('dugme', true), ['girdi', 1])
esit('açık okunur', await dugmelerAcikMi(), true)

gibIstegi = 0
esit('günlük bakış GİB’e gitmez', [(await faturaIsi('onizleme')).gib, gibIstegi], ['kapalı', 0])
esit('düğme basışı bitince işaret kalkar', await gibGiris('k', 's').then(() => 1, () => 0), 0)
komutlar.length = 0
const y = await dugmeyle(() => faturaIsi('yukle'))
esit('yükle: girer, taslak açmaz', [y.gib, y.kesildi.length, komutlar.some((k) => k.endsWith('FATURA_OLUSTUR'))], ['bağlandı', 0, false])

const say = (son: string) => komutlar.filter((k) => k.endsWith(son)).length
komutlar.length = 0
const g = await dugmeyle(() => iadeIsi('onizleme'))
esit('göster: iki iptal adayı, talep gitmez', [g.iptalEdilecek.length, say('IPTAL_TALEBI_OLUSTUR'), g.hatalar], [2, 0, []])
komutlar.length = 0
const t = await dugmeyle(() => iadeIsi('taslak'))
esit('taslak: iptal talebi gitmez', [t.iptalEdildi.length, say('IPTAL_TALEBI_OLUSTUR')], [0, 0])
komutlar.length = 0
const ip = await dugmeyle(() => iadeIsi('iptal', [iptalOnayi(g.iptalEdilecek[0])]))
esit('iptal: yalnız onaylanan', [ip.iptalEdildi.map((x) => x.siparis), say('IPTAL_TALEBI_OLUSTUR'), say('FATURA_OLUSTUR')], [[g.iptalEdilecek[0].siparis], 1, 0])
komutlar.length = 0
const bos = await dugmeyle(() => iadeIsi('iptal', ['başka|belge']))
esit('iptal: listede olmayan onay işe yaramaz', [bos.iptalEdildi.length, say('IPTAL_TALEBI_OLUSTUR')], [0, 0])

const zamanli = JSON.parse(readFileSync('vercel.json', 'utf8')).crons.map((c: { path: string }) => c.path).filter((p: string) => p.includes('fatura'))
esit('zamanlı iş yalnız hatırlatma', zamanli, ['/api/fatura', '/api/fatura?tur=aksam'])
console.log(kaldi ? `KIRIK: ${kaldi}` : 'BITTI')
process.exit(kaldi ? 1 : 0)
