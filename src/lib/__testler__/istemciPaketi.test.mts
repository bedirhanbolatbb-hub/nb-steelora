/**
 * Tarayıcıya inen kod veritabanı istemcisini taşımasın (22 Ara 2026).
 * Çalıştırma: npx tsx src/lib/__testler__/istemciPaketi.test.mts
 *
 * Mağazanın her sayfasında duran bir bileşen, sunucu okuması da içeren bir
 * dosyadan cümle aldığında sayfa 50 KB ağırlaşıyordu; derleme uyarmıyor. Her
 * 'use client' dosyasından durağan içe aktarmalar izlenir (tür ve import()
 * sayılmaz).
 */
import { strict as assert } from 'node:assert'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'

const KOK = normalize(join(import.meta.dirname, '../..'))
/** Oturumla çalışan ekranlar: istemciyi bilerek taşır, yalnız kendi sayfalarında iner. */
const OTURUMLU = [
  'app/(store)/giris/google/page.tsx',
  'app/auth/sifremi-sifirla/SifreSifirlaFormu.tsx',
  'components/store/HesabimClient.tsx',
  'components/store/HesapSilme.tsx',
  'components/store/hesabim/Adreslerim.tsx',
  'components/store/hesabim/FaturaBilgilerim.tsx',
]

const dosyalar = (k: string): string[] =>
  readdirSync(k).flatMap((ad) => {
    const yol = join(k, ad)
    return statSync(yol).isDirectory() ? dosyalar(yol) : /\.tsx?$/.test(ad) ? [yol] : []
  })

const coz = (dosya: string, ad: string): string => {
  const yol = ad.startsWith('@/') ? join(KOK, ad.slice(2)) : ad.startsWith('.') ? join(dirname(dosya), ad) : ad
  return ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((e) => yol + e).find((y) => existsSync(y) && statSync(y).isFile()) ?? yol
}

const bellek = new Map<string, string[]>()
function iceAktarilan(dosya: string): string[] {
  if (!bellek.has(dosya)) {
    const metin = readFileSync(dosya, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
    const liste: string[] = []
    for (const [, tur, neler = '', ad] of metin.matchAll(/^\s*(?:import|export)\s+(type\s+)?([^'"]*?from\s+)?['"]([^'"]+)['"]/gm)) {
      const suslu = neler.match(/^\{([^}]*)\}/)?.[1]
      if (tur || (suslu && suslu.split(',').every((x) => !x.trim() || x.trim().startsWith('type ')))) continue
      liste.push(coz(dosya, ad))
    }
    bellek.set(dosya, liste)
  }
  return bellek.get(dosya)!
}

/** Yasak dosyaya giden yol; yoksa null. */
function yol(baslangic: string, yasak: RegExp): string | null {
  const nereden = new Map<string, string | null>([[baslangic, null]])
  const sira = [baslangic]
  for (let su = sira.shift(); su; su = sira.shift()) {
    if (yasak.test(su)) {
      const iz: string[] = []
      for (let d: string | null = su; d; d = nereden.get(d) ?? null) iz.unshift(d.replace(`${KOK}/`, ''))
      return iz.join(' → ')
    }
    if (!/\.tsx?$/.test(su) || !existsSync(su)) continue
    for (const d of iceAktarilan(su)) if (!nereden.has(d)) { nereden.set(d, su); sira.push(d) }
  }
  return null
}

const istemciler = dosyalar(KOK).filter((d) => /^\s*(?:\/\*[\s\S]*?\*\/\s*)?['"]use client['"]/.test(readFileSync(d, 'utf8')))
assert.ok(istemciler.length > 100, `yalnız ${istemciler.length} istemci dosyası bulundu`)
const kusurlar = istemciler.flatMap((d) => {
  const oturumlu = OTURUMLU.includes(d.replace(`${KOK}/`, ''))
  return yol(d, oturumlu ? /lib\/supabase\/service/ : /lib\/supabase\/service|^@supabase\//) ?? []
})
assert.deepEqual(kusurlar, [], `veritabanı istemcisi tarayıcıya iniyor:\n${kusurlar.join('\n')}`)
console.log(`✓ ${istemciler.length} istemci dosyası veritabanı istemcisi taşımıyor`)
