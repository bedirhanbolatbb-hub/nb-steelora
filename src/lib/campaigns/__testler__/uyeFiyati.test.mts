import { strict as assert } from 'node:assert'
import { sepetHesabi, type HesapKampanyasi } from '../hesap.ts'
import { urunKampanyasi, uyeFiyati, uyelikKaydi, vitrinFiyati, type RozetKapsami } from '../vitrinFiyat.ts'
import type { VitrinIndirimi } from '../vitrinIndirimi.ts'

/**
 * Ürün sayfasındaki "Üyelere ilk siparişte ₺374,92" tutarı, üyenin sepette
 * göreceği tutarla KURUŞU KURUŞUNA aynı olmalı (22 Ara 2026).
 */
const kampanya = (deger: number): HesapKampanyasi => ({
  id: 'uye', ad: 'Hoş geldiniz indirimi', tip: 'sepet_yuzde', kapsam: 'sepet', hedefler: [], deger,
  minSepet: 0, minAdet: 0, birlesebilir: false, oncelik: 100, ilkAlisverisMi: true, sadeceUyelere: true, koduVar: false,
})
const vitrin = (oran: number) => ({ uyeTeklifi: { oran, ilkSiparis: true } }) as unknown as VitrinIndirimi
/** Herkese açık indirimde kartta ve ürün sayfasında yazan fiyat da aynı kuruşu vermeli. */
const herkese = (oran: number) => ({ oran, fiyatGoster: true }) as unknown as VitrinIndirimi

let gecen = 0
for (const oran of [10, 15, 20, 25, 30]) {
  // 99,90 ₺'den 1.999,90 ₺'ye, ayrıca kuruşlu Trendyol fiyatları.
  for (let kurus = 9990; kurus <= 199990; kurus += 1337) {
    for (const fiyat of [kurus / 100, Math.floor(kurus / 1000) * 10 + 9.9]) {
      const sepet = sepetHesabi({
        kalemler: [{ productId: 'x', fiyat, adet: 1 }],
        kampanyalar: [kampanya(oran)],
        musteri: { uyeMi: true, oncekiTeslimatVar: false },
      })
      assert.equal(uyeFiyati(fiyat, vitrin(oran)), sepet.toplam, `${fiyat} ₺ · %${oran}`)
      assert.equal(vitrinFiyati(fiyat, herkese(oran)).gosterilen, sepet.toplam, `herkese ${fiyat} ₺ · %${oran}`)
      gecen++
    }
  }
}
assert.equal(uyeFiyati(499.9, vitrin(25)), 374.92)
assert.equal(uyeFiyati(329.9, vitrin(25)), 247.42) // doğrudan çarpım 247,43 verir
assert.equal(uyeFiyati(499.9, null), null)
assert.equal(uyeFiyati(499.9, { uyeTeklifi: null } as unknown as VitrinIndirimi), null)
assert.equal(uyeFiyati(0, vitrin(25)), null)

// ── Herkese açık koşullu kampanya ile üyelik teklifi yan yana (22 Ara 2026) ──
const uyelik = { id: 'uye', rozet: 'Üyelere ilk siparişte %25', uyeTeklifi: { oran: 25, ilkSiparis: true }, kapsam: null, uyelik: null }
const ikili = (kapsam: RozetKapsami | null) =>
  ({ id: 'genel', rozet: 'Kolyelerde %20', uyeTeklifi: null, kapsam, uyelik }) as unknown as VitrinIndirimi
const kolye = { id: 'aaaaaaaa-1', trendyol_category: 'Çelik Kolye', trendyol_stock: 5 }
const kupe = { id: 'bbbbbbbb-2', trendyol_category: 'Çelik Küpe', trendyol_stock: 1 }
const yazan = (k: VitrinIndirimi | null) => [kolye, kupe].map((u) => urunKampanyasi(k, u, 400)?.id ?? null)
const kapsam = (o: Partial<RozetKapsami>) => ikili({ kapsam: 'urun', hedefler: [], ...o })

assert.deepEqual(yazan(null), [null, null])
assert.deepEqual(yazan(ikili(null)), ['genel', 'genel'], 'kapsamsız kampanya her kartta')
assert.deepEqual(yazan(kapsam({ kapsam: 'kategori', hedefler: ['kolye'] })), ['genel', 'uye'], 'küpede üyelik satırı kalır')
assert.deepEqual(yazan(kapsam({ hedefler: ['bbbbbbbb'] })), ['uye', 'genel'], 'seçili ürün, kimliğin ilk sekiz hanesiyle')
assert.deepEqual(yazan(kapsam({ kapsam: 'stok', stokAzami: 1 })), ['uye', 'genel'], 'son ürünler')
assert.deepEqual(yazan(kapsam({ kapsam: 'sepet', fiyatMin: 500 })), ['uye', 'uye'], 'fiyat aralığı dışında')
assert.deepEqual(yazan(ikili({ kapsam: 'urun', hedefler: [] })), ['uye', 'uye'], 'kapsamı boş kampanya yazılmaz')
assert.equal(uyelikKaydi(ikili(null))?.id, 'uye')
assert.equal(uyelikKaydi(uyelik as unknown as VitrinIndirimi)?.id, 'uye')
assert.equal(uyelikKaydi(null), null)

console.log(`✓ ${gecen} fiyat: ürün sayfası = sepet`)
