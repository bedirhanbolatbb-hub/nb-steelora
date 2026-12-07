import { iadeTaslagi, notundaIsaretVar } from '../iadeFatura.ts'
import { girdiDenetimi, trendyolaTaslak, TRENDYOL_ALICI } from '../trendyolaFatura.ts'
import { talepDenetimi } from '../trendyolTalepleri.ts'
import { nottakiSiparisler } from '../eslesme.ts'

/** İade belgesi ve Trendyol'a %0 fatura testleri (7 Ara 2026). Şüphede taslak açılmaz. */
let gecen = 0
let kalan = 0
const esit = (ad: string, g: unknown, b: unknown) => {
  if (JSON.stringify(g) === JSON.stringify(b)) gecen++
  else {
    kalan++
    console.error(`✗ ${ad}\n   görülen:  ${JSON.stringify(g)}\n   beklenen: ${JSON.stringify(b)}`)
  }
}
const an = { tarih: '07/12/2026', saat: '22:00:00' }
const satir = (ad: string, miktar: number, fiyat: string, kdv: string) => ({
  malHizmet: ad, miktar, birim: 'C62', birimFiyat: String(Number(fiyat) / miktar), fiyat, kdvOrani: '20', kdvTutari: kdv,
  iskontoTutari: '0', vergiOrani: 0, vergininKdvTutari: '0',
})
const asil = {
  belgeNumarasi: 'GIB2026000000123', faturaTipi: 'SATIS', paraBirimi: 'TRY', faturaTarihi: '02/12/2026',
  vknTckn: '11111111111', aliciAdi: 'AD', aliciSoyadi: 'SOYAD', bulvarcaddesokak: 'adres', sehir: 'Mersin', ulke: 'Türkiye',
  malHizmetTable: [satir('Küpe NBKP083, one size', 1, '345.95', '69.19'), satir('Bileklik NBB125, Standart', 2, '400.00', '80.00')],
  odenecekTutar: '895.14',
  not: 'YALNIZ: ...\nSİPARİŞ NO:11872899178',
}
const g = { asil, asilBelge: 'GIB2026000000123', asilOnay: 'Onaylandı', isaret: 'İADE TALEBİ: 999', siparis: '11872899178' }

// Tamamı
const t1 = iadeTaslagi({ ...g, kalemler: 'tamami' }, an)
esit('tamamı açılır', t1.tamam, true)
if (t1.tamam) {
  esit('tip İADE', t1.jp.faturaTipi, 'IADE')
  esit('iadeTable asıl belge', t1.jp.iadeTable, [{ faturaNo: 'GIB2026000000123', duzenlenmeTarihi: '02/12/2026' }])
  esit('toplam asılla aynı', t1.toplam, 895.14)
  esit('alıcı kopyalandı', [t1.jp.vknTckn, t1.jp.aliciAdi], ['11111111111', 'AD'])
  esit('notta SİPARİŞ NO yok (satış eşlemesine girmez)', nottakiSiparisler(t1.not), [])
  esit('işaret notta', notundaIsaretVar(t1.not, 'İADE TALEBİ: 999'), true)
}
// Kısmi: bileklikten 1 adet
const t2 = iadeTaslagi({ ...g, kalemler: [{ ad: 'Bileklik NBB125, Standart', adet: 1 }] }, an)
esit('kısmi açılır', t2.tamam, true)
if (t2.tamam) esit('kısmi tutar 200 + 40', t2.toplam, 240)
// Bulunamayan kalem
const t3 = iadeTaslagi({ ...g, kalemler: [{ ad: 'Başka ürün', adet: 1 }] }, an)
esit('bilinmeyen kalem → elle', t3.tamam, false)
// Fazla adet
esit('fazla adet → elle', iadeTaslagi({ ...g, kalemler: [{ ad: 'Küpe NBKP083, one size', adet: 2 }] }, an).tamam, false)
// İmzasız asıl
esit('imzasız asıl → elle', iadeTaslagi({ ...g, asilOnay: 'Onaylanmadı', kalemler: 'tamami' }, an).tamam, false)
// Asıl iskontolu
const iskontolu = { ...asil, malHizmetTable: [{ ...satir('X', 1, '10.00', '2.00'), iskontoTutari: '1.00' }] }
esit('iskontolu asıl → elle', iadeTaslagi({ ...g, asil: iskontolu, kalemler: 'tamami' }, an).tamam, false)

// Trendyol'a %0 (tazmin)
const tzm = { kod: 'TZM_1181208_160626', toplam: 1268.4, oran: 0, kalem: 'Onaylanan Trendyol Express Tazmin Talebi (TZM_1181208_160626)', istisna: '351' }
esit('%0 + 351 geçer', girdiDenetimi(tzm).tamam, true)
esit('%0 istisnasız geçmez', girdiDenetimi({ ...tzm, istisna: undefined }).tamam, false)
esit('%20 + istisna geçmez', girdiDenetimi({ ...tzm, oran: 20 }).tamam, false)
const t4 = trendyolaTaslak(tzm, { ...TRENDYOL_ALICI }, an)
esit('%0 taslak', t4.tamam, true)
if (t4.tamam) {
  esit('tip ISTISNA, KDV 0', [t4.jp.faturaTipi, t4.kdv, t4.toplam], ['ISTISNA', 0, 1268.4])
  esit('notta kod ve istisna', /TZM_1181208_160626/.test(t4.not) && /351/.test(t4.not), true)
  esit('alıcı DSM', t4.jp.vknTckn, '3130557669')
}
// Talep kaydı denetimi
esit('KRM kaydı geçer', talepDenetimi({ kod: 'KRM_1181208_251126', sebep: 'Kupon', oran: 20, haric: 19.14, toplam: 22.97, talepTarihi: '25/11/2026' }).tamam, true)
esit('yanlış okunmuş tutar reddedilir', talepDenetimi({ kod: 'KRM_1181208_251126', sebep: 'Kupon', oran: 20, haric: 19.15, toplam: 22.97, talepTarihi: '25/11/2026' }).tamam, false)

console.log(`\n  ${gecen} geçti, ${kalan} kaldı`)
process.exit(kalan ? 1 : 0)
