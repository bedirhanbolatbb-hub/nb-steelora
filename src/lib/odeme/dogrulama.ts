/**
 * Ödeme formunun doğrulaması — ekran ve iki sipariş ucu AYNI kuralı kullanır
 * (22 Ara 2026).
 *
 * ÖLÇÜLEN KUSURLAR: "1234" telefon numarasıyla, tek harflik adresle ve tek
 * haneli vergi numarasıyla sipariş alınıyordu; kargo firması 5 ile başlayan 10
 * haneli cep numarası istediği için paket yola çıkarken takılıyordu. "gmail.con"
 * gibi yazımlarda onay ve havale bilgisi postası boşa gidiyordu.
 *
 * Saf modül: tarayıcı ve sunucu bağımlılığı yok, testi yanında.
 */

import { epostaAdresi } from './eposta'
export { epostaAdresi }

/** "0532 111 22 33", "+90532…", "532…" → "05321112233"; değilse null. */
export function cepTelefonu(ham: unknown): string | null {
  let d = String(ham ?? '').replace(/\D/g, '')
  if (d.startsWith('0090')) d = d.slice(4)
  else if (d.startsWith('90') && d.length === 12) d = d.slice(2)
  else if (d.startsWith('0') && d.length === 11) d = d.slice(1)
  return /^5\d{9}$/.test(d) ? `0${d}` : null
}

const SAGLAYICILAR: Record<string, string[]> = {
  'gmail.com': ['gmial', 'gamil', 'gmali', 'gmil', 'gmai', 'gnail', 'gmaill', 'gmsil', 'gmaıl', 'gmail', 'gemail'],
  'hotmail.com': ['hotmial', 'hotmali', 'hotmai', 'hotnail', 'hormail', 'hotmaıl', 'hotmaill', 'hotmil', 'hotmail'],
  'outlook.com': ['outlok', 'outllok', 'outlock', 'outlook'],
  'icloud.com': ['iclod', 'icoud', 'icluod', 'iclould', 'icloud'],
  'yahoo.com': ['yaho', 'yahooo', 'yhaoo', 'yahoo'],
}
/** ".com" yerine yazılan yaygın sonlar. */
const YANLIS_SON = /\.(con|cm|co|om|comm|cmo|vom|xom|coma)$/

/**
 * Yaygın yazım hatasında öneri ("ayse@gmail.con" → "ayse@gmail.com"); emin
 * olunmayan adrese dokunmaz (gmail.co.uk, sirket.co aynen geçer). Engelleme
 * değil, tek dokunuşluk öneri.
 */
export function epostaOnerisi(ham: unknown): string | null {
  const e = String(ham ?? '').trim().toLowerCase()
  const i = e.lastIndexOf('@')
  if (i < 1) return null
  const ad = e.slice(0, i)
  const alan = e.slice(i + 1)
  const govde = alan.replace(/\.(com|net|org)(\.tr)?$|\.[a-z]{1,4}$/, '')
  const son = alan.slice(govde.length)
  for (const [dogru, yazimlar] of Object.entries(SAGLAYICILAR)) {
    if (alan === dogru) return null
    if (!yazimlar.includes(govde)) continue
    const dogruGovde = dogru.split('.')[0]
    // Gövde doğruysa yalnız sonu bozuksa düzeltilir (hotmail.fr doğrudur).
    if (govde === dogruGovde && !YANLIS_SON.test(son) && son !== '') return null
    return `${ad}@${dogru}`
  }
  return null
}

/** Ad ve soyad: en az iki sözcük. */
export function adSoyad(ham: unknown): string | null {
  const a = String(ham ?? '').replace(/\s+/g, ' ').trim()
  return /\p{L}{2,}.*\s\p{L}/u.test(a) ? a.slice(0, 100) : null
}

/** Açık adres: "x" ya da yalnız mahalle adı değil, tarif edilebilir bir satır. */
export function acikAdres(ham: unknown): string | null {
  const a = String(ham ?? '').replace(/\s+/g, ' ').trim()
  return a.length >= 10 ? a.slice(0, 500) : null
}

/** Vergi numarası 10, şahıs işletmesinde kimlik numarası 11 hane. */
export function vergiNumarasi(ham: unknown): string | null {
  const d = String(ham ?? '').replace(/\D/g, '')
  return d.length === 10 || d.length === 11 ? d : null
}

export type OdemeFormu = {
  adSoyad: string
  email: string
  phone: string
  city: string
  district: string
  address: string
}

export type OdemeAlani = keyof OdemeFormu | 'firma' | 'vergiDairesi' | 'vergiNo' | 'sozlesme'

/** Ekrandaki sırayla; ilk hatalı alana odaklanılır. */
export const ALAN_SIRASI: OdemeAlani[] = [
  'adSoyad',
  'email',
  'phone',
  'city',
  'district',
  'address',
  'firma',
  'vergiDairesi',
  'vergiNo',
  'sozlesme',
]

export const ALAN_HATALARI: Record<OdemeAlani, string> = {
  adSoyad: 'Adınızı ve soyadınızı yazın.',
  email: 'E-posta adresinizi kontrol edin (ör. ad@gmail.com).',
  phone: 'Cep telefonunuzu 05 ile başlayan 11 hane olarak yazın.',
  city: 'İl seçin.',
  district: 'İlçe seçin.',
  address: 'Mahalle, sokak, bina ve daire numarasını yazın.',
  firma: 'Firma unvanını yazın.',
  vergiDairesi: 'Vergi dairesini yazın.',
  vergiNo: 'Vergi numarası 10, kimlik numarası 11 hanelidir.',
  sozlesme: 'Siparişi vermek için ön bilgilendirme formunu ve sözleşmeyi onaylayın.',
}

export function formHatalari(
  form: OdemeFormu,
  ek: {
    sozlesmeOnay: boolean
    fatura: { firma: string; vergiDairesi: string; vergiNo: string } | null
  }
): Partial<Record<OdemeAlani, string>> {
  const h: Partial<Record<OdemeAlani, string>> = {}
  const koy = (alan: OdemeAlani, dogru: unknown) => {
    if (!dogru) h[alan] = ALAN_HATALARI[alan]
  }
  koy('adSoyad', adSoyad(form.adSoyad))
  koy('email', epostaAdresi(form.email))
  koy('phone', cepTelefonu(form.phone))
  koy('city', form.city.trim())
  koy('district', form.district.trim())
  koy('address', acikAdres(form.address))
  if (ek.fatura) {
    koy('firma', ek.fatura.firma.trim())
    koy('vergiDairesi', ek.fatura.vergiDairesi.trim())
    koy('vergiNo', vergiNumarasi(ek.fatura.vergiNo))
  }
  koy('sozlesme', ek.sozlesmeOnay)
  return h
}
