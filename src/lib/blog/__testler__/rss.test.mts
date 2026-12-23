/**
 * Rehber akışı (22 Ara 2026): Pinterest'in istediği alanlar ve geçerli XML.
 * Çalıştırma: npx tsx src/lib/blog/__testler__/rss.test.mts
 */
import { strict as assert } from 'node:assert'
import { existsSync, readdirSync } from 'node:fs'
import { PIN_MEDYASI, pinKaynagi, rehberAkisi } from '@/lib/blog/rss'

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

// Listedeki her yazının dosyası var; medya yolları tek tek farklı ve doğru biçimde.
const pinler = Object.entries(PIN_MEDYASI)
for (const [slug, yol] of pinler) {
  assert.ok(existsSync(`public/pin/${slug}.jpg`), `public/pin/${slug}.jpg yok`)
  assert.match(yol, /^\d{4}-\d{2}-\d{2}\/[a-z0-9]+-[a-z0-9]+\.jpg$/, slug)
}
assert.equal(new Set(pinler.map(([, yol]) => yol)).size, pinler.length, 'iki yazı aynı görseli gösteriyor')
assert.equal(readdirSync('public/pin').length, pinler.length, 'public/pin içinde listede olmayan dosya')

// Pinterest'e kendi adresimizdeki görsel verilmez: bot kalkanı orada durduruyor.
const [ornek] = pinler[0]
const DEPO = 'https://halyhtowppivuwpdserp.supabase.co/storage/v1/object/public/media/'
const CDN = 'https://cdn.dsmcdn.com/x/2_org_zoom.jpg'
const pinli = rehberAkisi([{ slug: ornek, title: 'Pin', excerpt: null, cover_image: CDN, published_at: '2026-12-22T12:57:00Z' }])
assert.ok(pinli.includes(`<media:content url="${DEPO}${PIN_MEDYASI[ornek]}"`))
assert.ok(!pinli.includes('nbsteelora.com/pin/') && !pinli.includes('2_org_zoom'))
assert.deepEqual(pinKaynagi({ slug: ornek, cover_image: CDN }), { gorsel: `/pin/${ornek}.jpg`, medya: DEPO + PIN_MEDYASI[ornek] })

// Yeni yazıda Pin kendiliğinden bulunur (23 Ara 2026): depodaki kapak → yazının içindeki dikey çizim.
const YOL = '2026-12-23/tragus-piercing-x7k2ab.jpg'
const cizim = (src: string, en = 1000, boy = 1500) => `<p>a</p><p><img src="${src}" alt="ç" width="${en}" height="${boy}" loading="lazy"></p>`
const pin = (cover_image: string | null, content?: string) => pinKaynagi({ slug: 'yeni', cover_image, content })
const beklenen = { gorsel: `/gorsel/${YOL}`, medya: DEPO + YOL }
assert.deepEqual(pin(DEPO + YOL, cizim('/gorsel/2026-12-23/baska-aaaaaa.jpg')), beklenen, 'depodaki kapak önce')
assert.deepEqual(pin(CDN, cizim(`https://www.nbsteelora.com/gorsel/${YOL}`)), beklenen)
assert.deepEqual(pin(null, cizim(`/gorsel/${YOL}`)), beklenen)
assert.equal(pin(CDN, cizim(`/gorsel/${YOL}`, 1200, 800)), null, 'yatay görsel Pin olmaz')
assert.equal(pin(CDN, cizim(`https://baska.site/gorsel/${YOL}`)), null)
assert.equal(pin(CDN, cizim('/gorsel/../panel.jpg')), null)
assert.equal(pin(CDN), null)
const yeniAkis = rehberAkisi([{ slug: 'yeni', title: 'Y', excerpt: null, cover_image: CDN, published_at: '2026-12-23T12:00:00Z', content: cizim(`/gorsel/${YOL}`) }])
assert.ok(yeniAkis.includes(`<media:content url="${DEPO}${YOL}"`) && !yeniAkis.includes('dsmcdn'))

console.log(`✓ rehber akışı, ${pinler.length} dikey görsel`)
