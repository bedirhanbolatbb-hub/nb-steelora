/** Kart süpürgesi: hangi denemeler Tosla'ya yeniden sorulur (22 Ara 2026). */
import type { SupabaseClient } from '@supabase/supabase-js'
import { bekleyenKartOdemeleriniSupur, yenidenSorulmali, type KartIzi } from '@/lib/tosla/kartOdemesi'
import type { ToslaKimlik } from '@/lib/tosla/client'

let gecti = 0
let kaldi = 0
const esit = (ad: string, bulunan: unknown, beklenen: unknown) => {
  const ok = JSON.stringify(bulunan) === JSON.stringify(beklenen)
  console.log(`  ${ok ? '✓' : '✗'} ${ad}${ok ? '' : ` → ${JSON.stringify(bulunan)} (beklenen ${JSON.stringify(beklenen)})`}`)
  if (ok) gecti++
  else kaldi++
}

const simdi = new Date('2026-12-22T12:00:00Z')
const once = (saat: number) => new Date(simdi.getTime() - saat * 3_600_000).toISOString()
const iz = (ek: Partial<KartIzi>): Partial<KartIzi> => ({ saglayici: 'tosla', ortam: 'test', durum: 'basarisiz', ...ek })

console.log('ikinci soru kuralı')
esit('2 saat önce reddedildi → sorulur', yenidenSorulmali(iz({ sonuc_at: once(2) }), once(2), simdi), true)
esit('yarım saat önce → müşteri hâlâ deniyor olabilir', yenidenSorulmali(iz({ sonuc_at: once(0.5) }), once(1), simdi), false)
esit('bir kez soruldu → bir daha sorulmaz', yenidenSorulmali(iz({ sonuc_at: once(5), tekrar_soruldu_at: once(1) }), once(5), simdi), false)
esit('üç günlük deneme → sorulmaz', yenidenSorulmali(iz({ sonuc_at: once(70) }), once(72), simdi), false)
esit('bekleyen deneme bu kurala girmez', yenidenSorulmali(iz({ durum: 'bekliyor' }), once(2), simdi), false)

console.log('süpürge')
type Satir = { order_number: string; created_at: string; status: string; total: number; metadata: { odeme_yontemi: 'kart'; kart: Partial<KartIzi> } }
const satir = (no: string, kart: Partial<KartIzi>, saat: number): Satir => ({
  order_number: no, created_at: once(saat), status: 'pending', total: 100, metadata: { odeme_yontemi: 'kart', kart },
})
/** Yalnız süpürgenin kullandığı sorgu zincirini taklit eder. */
function sahteDb(satirlar: Satir[]) {
  const yazilan: Record<string, Partial<KartIzi>> = {}
  const zincir = (secilen: Satir[], yama?: { metadata: Satir['metadata'] }) => {
    const z = {
      select: () => z, in: () => z, is: () => z, lt: () => z, gt: () => z, order: () => z,
      eq: (alan: string, deger: unknown) =>
        ['order_number', 'id'].includes(alan) ? zincir(secilen.filter((s) => s.order_number === deger), yama) : z,
      limit: async () => ({ data: secilen, error: null }),
      maybeSingle: async () => ({ data: secilen[0] ? { ...secilen[0], id: secilen[0].order_number } : null, error: null }),
      update: (y: { metadata: Satir['metadata'] }) => zincir(secilen, y),
      then: (coz: (v: unknown) => void) => {
        if (yama && secilen[0]) yazilan[secilen[0].order_number] = yama.metadata.kart
        coz({ data: secilen, error: null })
      },
    }
    return z
  }
  return { db: { from: () => zincir(satirlar) } as unknown as SupabaseClient, yazilan }
}
const kimlik: ToslaKimlik = { ortam: 'test', clientId: '1', apiUser: 'u', apiPass: 'p' }
const sorulan: string[] = []
const fetchImpl = async (_u: string, init: RequestInit) => {
  sorulan.push(JSON.parse(String(init.body)).orderId)
  return new Response(JSON.stringify({ Code: 0, RequestStatus: 0, BankResponseCode: '05', BankResponseMessage: 'Do not honour', Amount: 10000, Currency: 949 }))
}
const { db, yazilan } = sahteDb([
  satir('NBS-1', iz({ sonuc_at: once(3) }), 3),
  satir('NBS-2', iz({ sonuc_at: once(0.2) }), 1),
])
await bekleyenKartOdemeleriniSupur(db, { kimlik, fetchImpl, simdi })
esit('yalnız süresi gelen başarısız deneme sorulur', sorulan, ['NBS-1'])
esit('sorulan deneme damgalanır', yazilan['NBS-1']?.tekrar_soruldu_at, simdi.toISOString())

sorulan.length = 0
await bekleyenKartOdemeleriniSupur(sahteDb([satir('NBS-3', iz({ durum: 'bekliyor' }), 3)]).db, { kimlik, fetchImpl, simdi, azamiMs: -1 })
esit('süre dolduysa yeni sipariş sorulmaz', sorulan, [])

console.log('reddedilen denemenin izi')
const maskeliYanit = async () =>
  new Response(JSON.stringify({ Code: 0, OrderId: 'NBS-4', RequestStatus: 0, BankResponseCode: '12', BankResponseMessage: 'Transaction is not valid.', CardNo: '41111111****1111', Amount: 10000, Currency: 949 }))
const dort = sahteDb([satir('NBS-4', iz({ durum: 'bekliyor', islem_no: '7' }), 3)])
await bekleyenKartOdemeleriniSupur(dort.db, { kimlik, fetchImpl: maskeliYanit, simdi })
esit('maskeli kart reddedilen denemede de saklanır', [dort.yazilan['NBS-4']?.durum, dort.yazilan['NBS-4']?.kart, dort.yazilan['NBS-4']?.islem_no], ['basarisiz', '41111111****1111', '7'])

console.log(`\n  ${gecti} geçti, ${kaldi} kaldı`)
process.exit(kaldi ? 1 : 0)
