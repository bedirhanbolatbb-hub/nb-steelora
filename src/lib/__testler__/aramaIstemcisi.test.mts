/**
 * Arama penceresi ve /arama sayfasının notları (22 Ara 2026).
 * Çalıştırma: npx tsx src/lib/__testler__/aramaIstemcisi.test.mts
 */
import { strict as assert } from 'node:assert'
import { aramaAnahtari, aramaSayfasi, metalNotu } from '@/lib/catalog/aramaIstemcisi'

const TESVIK = { oran: 25, tip: 'percent' as const, ad: 'Hoş geldiniz', ilkSiparis: true, tarih: null }

// Bilgi ya da seçki soran arama → sayfa.
const yollar: [string, string | null][] = [
  ['iade', '/kargo-ve-iade'], ['İade nasıl yapılır', '/kargo-ve-iade'], ['değişim', '/kargo-ve-iade'], ['kargo iade', '/kargo-ve-iade'],
  ['kargo', '/kargo-takip'], ['kargom nerede', '/kargo-takip'], ['Siparişim', '/kargo-takip'], ['takip', '/kargo-takip'],
  ['yılbaşı', '/koleksiyon/hediye-favorileri'], ['YILBAŞI HEDİYESİ', '/koleksiyon/hediye-favorileri'], ['doğum günü', '/koleksiyon/hediye-favorileri'], ['anneye', '/koleksiyon/hediye-favorileri'],
  ['yıldönümü', '/koleksiyon/hediye-favorileri'], ['14 şubat', '/koleksiyon/hediye-favorileri'],
  ['indirim', '/kayit'], ['kupon kodu', '/kayit'],
  // Ürün aramaları yönlendirilmez.
  ['kolye', null], ['kar tanesi', null], ['yıldız kolye', null], ['takı', null], ['charm bileklik', null],
]
for (const [q, beklenen] of yollar) assert.equal(aramaSayfasi(q, TESVIK)?.href ?? null, beklenen, q)
assert.equal(aramaSayfasi('indirim', TESVIK)!.ad, 'Üyelere ilk siparişte %25 indirim')
assert.equal(aramaSayfasi('indirim', null), null, 'yürürlükte olmayan indirim duyurulmaz')

// Maden soranla renk soran ayrılır.
for (const q of ['altın kolye', '14 ayar', '22k bilezik', 'Altın']) assert.match(metalNotu(q) ?? '', /^Altın rengi .* altın değildir/, q)
for (const q of ['gümüş yüzük', '925 kolye', 'GÜMÜŞ', '925 ayar gümüş', '925 ayar']) assert.match(metalNotu(q) ?? '', /^Gümüş rengi .* gümüş değildir/, q)
for (const q of ['altın rengi kolye', 'gümüş renkli küpe', 'gold kolye', 'ayarlanabilir yüzük', 'kolye']) assert.equal(metalNotu(q), null, q)

assert.equal(aramaAnahtari('  Kalp   KOLYE '), 'kalp kolye')
assert.equal(aramaAnahtari('INCI'), 'ıncı')

console.log('✓ arama istemcisi')
