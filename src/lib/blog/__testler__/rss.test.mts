/**
 * Rehber akışı (22 Ara 2026): Pinterest'in istediği alanlar ve geçerli XML.
 * Çalıştırma: npx tsx src/lib/blog/__testler__/rss.test.mts
 */
import { strict as assert } from 'node:assert'
import { existsSync } from 'node:fs'
import { PIN_GORSELI_OLANLAR, rehberAkisi } from '@/lib/blog/rss'

const xml = rehberAkisi([
  { slug: 'a-b', title: 'Çelik & "Kaplama" <Farkı>', excerpt: "Kısa özet, 316L'nin farkı", cover_image: 'https://cdn.dsmcdn.com/x/1_org_zoom.jpg', published_at: '2026-12-22T12:57:00Z' },
  { slug: 'c', title: 'Görselsiz', excerpt: null, cover_image: null, published_at: '2026-09-15T08:00:00Z' },
])
assert.equal((xml.match(/<item>/g) ?? []).length, 2)
assert.ok(xml.includes('<title>Çelik &amp; &quot;Kaplama&quot; &lt;Farkı&gt;</title>'))
assert.ok(xml.includes('<link>https://www.nbsteelora.com/blog/a-b</link>'), 'bağlantı doğrulanmış alan adında')
assert.ok(xml.includes('<pubDate>Tue, 22 Dec 2026 12:57:00 GMT</pubDate>'))
assert.equal((xml.match(/<media:content /g) ?? []).length, 1, 'yazı başına en çok bir görsel')
assert.ok(!/&(?!amp;|lt;|gt;|quot;|apos;)/.test(xml), 'kaçırılmamış &')

// Listedeki her yazının dosyası var.
for (const slug of PIN_GORSELI_OLANLAR) assert.ok(existsSync(`public/pin/${slug}.jpg`), `public/pin/${slug}.jpg yok`)

console.log(`✓ rehber akışı, ${PIN_GORSELI_OLANLAR.size} dikey görsel`)
