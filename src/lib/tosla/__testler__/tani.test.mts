/** Kart tanısı · neyi gösterir, neyi asla göstermez (1 Ocak 2027). */
import { type ToslaKimlik } from '@/lib/tosla/client'
import { bankaTanimi, kartTanisi, kartinIlkAltisi, kaydiAyikla, ucDSonucu } from '@/lib/tosla/tani'

let gecti = 0
let kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`  ${ok ? '✓' : '✗'} ${ad}${ok ? '' : ` → ${JSON.stringify(bulunan)} (beklenen ${JSON.stringify(beklenen)})`}`)
  ok ? gecti++ : kaldi++
}

// Belgedeki herkese açık deneme üye işyeri (gizli değil).
const K: ToslaKimlik = { ortam: 'test', clientId: '1000000494', apiUser: 'POS_ENT_Test_001', apiPass: 'POS_ENT_Test_001!*!*' }

const SORGU = {
  Code: 0, OrderId: 'NBS-1798700754547', BankResponseCode: '12', BankResponseMessage: 'Transaction is not valid.',
  RequestStatus: 0, InstallmentCount: 0, CardNo: '404308******1234', CardHolderName: 'AD SOYAD', ClientId: 1000000494,
  AuthCode: '', YeniAlan: 'bilinmeyen değer',
}
const BANKA = {
  Code: 0, CardPrefix: 404308, BankId: 9, BankName: 'Örnek Banka', CardType: 'Visa',
  CommissionPackages: [{ PackageName: 'x', InstallmentRate: { T2: { Rate: 6.35, Constant: 0 }, T3: { Rate: 'yok' } } }],
}

function sahteTosla(yanitlar: Record<string, unknown>) {
  const cagrilar: { yontem: string; govde: Record<string, unknown> }[] = []
  const fetchImpl = async (url: string, init: RequestInit) => {
    const yontem = url.split('/').pop() ?? ''
    cagrilar.push({ yontem, govde: JSON.parse(String(init.body)) })
    const y = yanitlar[yontem]
    if (y instanceof Error) throw y
    return new Response(JSON.stringify(y ?? { Code: 999, Message: 'yok' }), { status: 200 })
  }
  return { cagrilar, fetchImpl }
}

console.log('ayıklama')
const a = kaydiAyikla(SORGU)
esit('bilinen alanlar görünür', [a.alanlar.BankResponseCode, a.alanlar.InstallmentCount], ['12', 0])
esit('kart, ad ve kimliğin yalnız adı döner', a.digerAlanlar, ['CardNo', 'CardHolderName', 'ClientId', 'YeniAlan'])
esit('kart numarası hiçbir yerde yok', JSON.stringify(a).includes('404308******'), false)
esit('ilk altı hane', kartinIlkAltisi('404308******1234'), '404308')
esit('boşluklu maske', kartinIlkAltisi('4043 08** **** 1234'), '404308')
esit('tam maskeli kartta yok', kartinIlkAltisi('************1234'), null)
esit('doğrulama sonucu', [ucDSonucu('1'), ucDSonucu(' 0 '), ucDSonucu('abc'), ucDSonucu(undefined)], ['1', '0', null, null])

{
  console.log('tanı')
  const t = sahteTosla({ inquiry: SORGU, history: { Code: 0, Count: 1, Transactions: [SORGU] }, GetCommissionAndInstallmentInfo: BANKA })
  const r = await kartTanisi(K, { siparisNo: 'NBS-1798700754547', gun: '20261231' }, t.fetchImpl)
  esit('üç kayıt okunur', t.cagrilar.map((c) => c.yontem).sort(), ['GetCommissionAndInstallmentInfo', 'history', 'inquiry'])
  esit('hiçbiri para hareketi değil', t.cagrilar.some((c) => ['void', 'refund', 'threeDPayment', 'Payment'].includes(c.yontem)), false)
  esit('banka sayıyla sorulur', t.cagrilar.find((c) => c.yontem.startsWith('Get'))?.govde.bin, 404308)
  esit('banka adı ve oranlar', [r.banka?.alanlar.BankName, r.banka?.paketler], ['Örnek Banka', [{ T2: 6.35, T3: null }]])
  esit('yanıtta kart ve ad yok', /\*\*\*\*|AD SOYAD|POS_ENT/.test(JSON.stringify(r)), false)
}
{
  const t = sahteTosla({ inquiry: new Error('ağ koptu'), history: { Code: 0, Transactions: [] } })
  const r = await kartTanisi(K, { siparisNo: 'NBS-1798700754547', gun: '20261231' }, t.fetchImpl)
  esit('sorgu düşerse hata yazılır, çökmez', 'hata' in r.sorgu, true)
  esit('kart bilinmiyorsa banka sorulmaz', r.banka, null)
}
{
  const t = sahteTosla({ GetCommissionAndInstallmentInfo: { Code: 101, Message: 'Tanım bulunamadı' } })
  const b = await bankaTanimi(K, '521807', t.fetchImpl)
  esit('tanımı olmayan banka olduğu gibi görünür', [b.alanlar.Code, b.alanlar.Message, b.paketler], [101, 'Tanım bulunamadı', []])
}

console.log(`\n${gecti} geçti, ${kaldi} kaldı`)
if (kaldi) process.exit(1)
