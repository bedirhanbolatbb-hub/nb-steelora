/* eslint-disable @typescript-eslint/no-explicit-any -- test: GİB jp alanları serbest biçimli */
import { sitePaketi, siteKesilebilir, type SiteSiparisi } from '../siteSiparis.ts'
import { taslakHazirla } from '../taslak.ts'
import { nottakiSiparisler, yuklemeDenetimi, type GibKaydi } from '../eslesme.ts'

/** nbsteelora.com siparişi → e-Arşiv taslağı (30 Kas 2026). Her şüphede taslak açılmaz. */
let gecen = 0
let kalan = 0
const esit = (ad: string, gorulen: unknown, beklenen: unknown) => {
  const tamam = JSON.stringify(gorulen) === JSON.stringify(beklenen)
  if (tamam) gecen++
  else {
    kalan++
    console.error(`✗ ${ad}\n   görülen:  ${JSON.stringify(gorulen)}\n   beklenen: ${JSON.stringify(beklenen)}`)
  }
}
const an = { tarih: '02/12/2026', saat: '10:00:00' }
function temel(d: Partial<SiteSiparisi> = {}): SiteSiparisi {
  return {
  id: 'u1',
  order_number: 'NBS-1796000000000',
  status: 'paid',
  created_at: '2026-12-01T09:00:00Z',
  guest_email: 'musteri@ornek.com',
  shipping_address: { full_name: 'Ayşe Yılmaz Demir', address: 'Çiçek Sk. 5', neighborhood: 'Merkez Mah.', district: 'Yenişehir', city: 'Mersin' },
  items: [{ name: 'Yıldız Kolye NBK195', quantity: 1, price: 449.9 }],
  subtotal: 449.9,
  shipping_cost: 0,
  discount_amount: 0,
  total: 449.9,
  metadata: {},
  payment_refunded_at: null,
  ...d,
  }
}

// 1. Düz sipariş
{
  const p = sitePaketi(temel())
  esit('tamam', p.tamam, true)
  if (p.tamam) {
    const t = taslakHazirla(p.paket, an)
    esit('taslak tamam', t.tamam, true)
    if (t.tamam) {
      const jp = t.jp as Record<string, any>
      esit('tip SATIS', jp.faturaTipi, 'SATIS')
      esit('isimsiz TCKN', jp.vknTckn, '11111111111')
      esit('ad / soyad', [jp.aliciAdi, jp.aliciSoyadi], ['Ayşe Yılmaz', 'Demir'])
      esit('adres mahalle + adres', jp.bulvarcaddesokak, 'Merkez Mah. Çiçek Sk. 5')
      esit('il ilçe', [jp.sehir, jp.mahalleSemtIlce], ['Mersin', 'Yenişehir'])
      esit('toplam', jp.odenecekTutar, '449.90')
      esit('notta NBS no', nottakiSiparisler(jp.not), ['NBS-1796000000000'])
      esit('internet satışı ibaresi ilk satırda', String(jp.not).split('\n')[0], 'Bu satış internet üzerinden yapılmıştır. Web adresi: www.nbsteelora.com. Ödeme şekli: kredi/banka kartı (Tosla). Ödeme tarihi: 01.12.2026.')
    }
  }
}

// 2. İndirim iki kaleme oranla dağılır, kuruş son kaleme; toplam tutar
{
  const p = sitePaketi(
    temel({
      items: [
        { name: 'Küpe A', quantity: 2, price: 199.95 },
        { name: 'Bileklik B', quantity: 1, price: 333.33 },
      ],
      total: 700,
      discount_amount: 33.23,
    })
  )
  esit('indirimli tamam', p.tamam, true)
  if (p.tamam) {
    const netler = p.paket.lines!.map((l) => Math.round(((l.amount ?? 0) - (l.discount ?? 0)) * 100))
    esit('net toplam = total', netler.reduce((a, b) => a + b, 0), 70000)
    const t = taslakHazirla(p.paket, an)
    esit('indirimli taslak', t.tamam, true)
    if (t.tamam) esit('indirimli toplam', (t.jp as any).odenecekTutar, '700.00')
  }
}

// 3. Kargo ücreti ayrı kalem
{
  const p = sitePaketi(temel({ shipping_cost: 49.9, total: 499.8 }))
  esit('kargolu kalem sayısı', p.tamam && p.paket.lines!.length, 2)
  esit('kargo kalemi', p.tamam && p.paket.lines![1].productName, 'Kargo Bedeli')
}

// 4. Kurumsal
{
  const p = sitePaketi(temel({ metadata: { fatura: { firma: 'Örnek Takı Ltd. Şti.', vergiDairesi: 'Mersin İhtisas', vergiNo: '1234567890' } } }))
  if (p.tamam) {
    const t = taslakHazirla(p.paket, an)
    esit('kurumsal VKN', t.tamam && (t.jp as any).vknTckn, '1234567890')
    esit('kurumsal unvan', t.tamam && (t.jp as any).aliciUnvan, 'Örnek Takı Ltd. Şti.')
    esit('kurumsal tür', t.tamam && t.tur, 'kurumsal')
  } else esit('kurumsal tamam', false, true)
}

// 5. Reddedilenler
esit('test numarası', sitePaketi(temel({ order_number: 'NBS-TEST-1' })).tamam, false)
esit('toplam ürünlerden fazla', sitePaketi(temel({ total: 600 })).tamam, false)
esit('ürünsüz', sitePaketi(temel({ items: [] })).tamam, false)
esit('adet bozuk', sitePaketi(temel({ items: [{ name: 'x', quantity: 0, price: 10 }] })).tamam, false)
esit('adres yoksa taslak açılmaz', (() => {
  const p = sitePaketi(temel({ shipping_address: { full_name: 'Ali Veli' } }))
  return p.tamam && taslakHazirla(p.paket, an).tamam
})(), false)

// 6. Kesilebilirlik
esit('paid', siteKesilebilir(temel()), true)
esit('pending (havale bekliyor)', siteKesilebilir(temel({ status: 'pending' })), false)
esit('cancelled', siteKesilebilir(temel({ status: 'cancelled' })), false)
esit('iade edilmiş', siteKesilebilir(temel({ status: 'delivered', payment_refunded_at: '2026-12-03T00:00:00Z' })), false)
esit('test', siteKesilebilir(temel({ order_number: 'NBS-TEST-9' })), false)

// 7. Not ayrıştırma: Trendyol ve site karışmaz
esit('trendyol no', nottakiSiparisler('YALNIZ: ...\nSİPARİŞ NO:11885883385'), ['11885883385'])
esit('site no', nottakiSiparisler('YALNIZ: ...\nSİPARİŞ NO:NBS-1796000000000'), ['NBS-1796000000000'])

// 8. Eşleşme denetimi site paketiyle çalışır (imzalı belge taklidi)
{
  const p = sitePaketi(temel())
  if (p.tamam) {
    const t = taslakHazirla(p.paket, an)
    if (t.tamam) {
      const jp = t.jp as Record<string, unknown>
      const k: GibKaydi = {
        ettn: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee',
        belge: 'GIB2026000000500',
        onay: 'Onaylandı',
        aliciVknTckn: '11111111111',
        aliciUnvanAdSoyad: 'AYŞE YILMAZ DEMİR',
        detay: { ...jp, belgeNumarasi: 'GIB2026000000500', faturaUuid: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee' },
      }
      const d = yuklemeDenetimi(p.paket, k, new Date('2026-12-02T12:00:00Z'))
      esit('denetim geçer', d.tamam, true)
      const yanlis = yuklemeDenetimi(sitePaketi(temel({ order_number: 'NBS-1796000000001' })).paket as any, k, new Date('2026-12-02T12:00:00Z'))
      esit('başka siparişe geçmez', yanlis.tamam, false)
      const imzasiz = yuklemeDenetimi(p.paket, { ...k, onay: 'Onaylanmadı' }, new Date('2026-12-02T12:00:00Z'))
      esit('imzasız geçmez', imzasiz.tamam, false)
    }
  }
}

console.log(`\n  ${gecen} geçti, ${kalan} kaldı`)
process.exit(kalan ? 1 : 0)
