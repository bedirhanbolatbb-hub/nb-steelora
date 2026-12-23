/**
 * Rehber videoları (23 Ara 2026): dosyalar yerinde, boyları sınırda, arama
 * verisi geçerli.
 * Çalıştırma: npx tsx src/lib/blog/__testler__/video.test.mts
 */
import { strict as assert } from 'node:assert'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { REHBER_VIDEOLARI, rehberVideosu } from '@/lib/blog/video'
import { articleJsonLd } from '@/lib/seo'

const sluglar = Object.keys(REHBER_VIDEOLARI)
assert.deepEqual(
  readdirSync('public/video').sort(),
  sluglar.flatMap((s) => [`${s}.jpg`, `${s}.mp4`]).sort(),
  'public/video ile liste aynı değil'
)

for (const slug of sluglar) {
  const v = rehberVideosu(slug)!
  const dosya = readFileSync(`public${v.dosya}`)
  assert.ok(dosya.length < 3_000_000, `${slug}: video 3 MB'ı aşıyor`)
  assert.ok(statSync(`public${v.kapak}`).size < 60_000, `${slug}: kapak 60 KB'ı aşıyor`)
  // Dizin (moov) başta: video inerken oynamaya başlar.
  assert.ok(dosya.indexOf('moov') < dosya.indexOf('mdat'), `${slug}: faststart yok`)
  // Yazılan süre dosyanınkiyle aynı (mvhd: zaman ölçeği, süre).
  const mvhd = dosya.indexOf('mvhd') + 4
  const sure = dosya.readUInt32BE(mvhd + 16) / dosya.readUInt32BE(mvhd + 12)
  assert.ok(Math.abs(sure - v.saniye) <= 0.6, `${slug}: ${sure.toFixed(1)} sn, listede ${v.saniye}`)
  assert.match(v.youtube, /^[\w-]{11}$/, slug)
  assert.match(v.tarih, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\+03:00$/, slug)
  assert.ok(!/!/.test(v.metin + v.baslik), `${slug}: ünlem`)
}
assert.equal(new Set(sluglar.map((s) => REHBER_VIDEOLARI[s].youtube)).size, sluglar.length, 'aynı video iki rehberde')

const yazi = (slug: string) =>
  articleJsonLd({ slug, title: 'T', description: '', images: [], publishedAt: null, updatedAt: null, video: rehberVideosu(slug) })
const veri = yazi('kugu-kolye-anlami').video as Record<string, unknown>
assert.equal(veri['@type'], 'VideoObject')
assert.equal(veri.contentUrl, 'https://www.nbsteelora.com/video/kugu-kolye-anlami.mp4')
assert.equal(veri.thumbnailUrl, 'https://www.nbsteelora.com/video/kugu-kolye-anlami.jpg')
assert.equal(veri.duration, 'PT18S')
assert.equal(veri.sameAs, 'https://www.youtube.com/shorts/IQfrCYb3leI')
assert.ok(!('video' in yazi('videosu-olmayan-rehber')))

console.log(`✓ rehber videoları, ${sluglar.length} video`)
