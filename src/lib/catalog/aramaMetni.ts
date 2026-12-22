/**
 * Arama metni — Türkçeye uygun eşleştirme (Faz 36, 22 Ara 2026'da ek denetimi).
 *
 * Kural, kelime kelime ve kelime BAŞINDAN (kelimenin ortası hiç tutmaz:
 * "inci" yazana "zINCIr" çıkmaz):
 *   · Yazılmakta olan kelime başlıktaki kelimenin başıysa tutar ("cha" → "charm").
 *   · Yazılıp bitmiş kelimede aradaki fark Türkçe bir EK olmalı: "harfli" →
 *     "harf", "küpeler" → "küpe", "kanadı" → "kanatlı". Eskiden yalnız farkın
 *     uzunluğuna bakılıyordu; "yüzüğü" ve "bilekliği" (k → ğ) hiç tutmuyor,
 *     "kar" ile "kargo" ise tutuyordu.
 *   · Büyük/küçük harf ve Türkçe harfler denk sayılır (İ/i/I/ı, ş/s, ç/c,
 *     ğ/g, ö/o, ü/u): telefonda "kupe" yazan da "küpe"yi bulur.
 */

const DUZ_HARF: Record<string, string> = {
  ç: 'c',
  ğ: 'g',
  ı: 'i',
  ö: 'o',
  ş: 's',
  ü: 'u',
  â: 'a',
  î: 'i',
  û: 'u',
}

/**
 * Türkçe büyük/küçük harf + harf denkliği; aksanlar atılır. I ile İ zaten aynı
 * harfe (i) iniyor; toLocaleLowerCase('tr-TR') aynı sonucu ~40 kat yavaş verir
 * ve bu işlev bir listede binlerce kez çalışır.
 */
export function aramaNormalize(metin: string): string {
  return metin
    .replace(/[Iİ]/g, 'i')
    .toLowerCase()
    .replace(/[çğıöşüâîû]/g, (h) => DUZ_HARF[h] ?? h)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}

/**
 * Ad ve sıfata gelebilen ekler, sadeleşmiş yazımla: -lar(ı/ın/ına/da/dan),
 * -lı(k/ğı/lar), -sı(na/nı), -sız, -ı(n), -ım, -yı/-ye, -a/-e, -nın,
 * -da(n), -cık. "tektaş" ile "tek", "kargo" ile "kar" bu yüzden ayrılır.
 */
const EK =
  /^(?:l[ae]r(?:i|in|ini|ina|inda|inde|d[ae]n?)?|l[iu](?:k|g[iu]|l[ae]r)?|s[iu](?:n[aei])?|s[iu]z|[iu]n?|[iu]m|y[aeiu]|[ae]|n[iu]n|d[ae]n?|c[iu]k)$/

/** Yumuşayan son ünsüzün asıl hâli: yüzüğ-ü → yüzük, kanad-ı → kanat. */
const SERT: Record<string, string> = { g: 'k', d: 't', b: 'p' }

/**
 * Ek almış kelimenin olası kökleri. Kısa kökte yalnız çoğul eki sayılır:
 * "inci" ile "ince" ("inc-") ya da "altı" ile "altın" ("alt-") aynı kökten
 * sanılmasın, "setler" ile "seti" buluşsun.
 */
function kokler(kelime: string): string[] {
  const bulunan: string[] = []
  for (let i = 3; i < kelime.length; i++) {
    const ek = kelime.slice(i)
    if (!EK.test(ek) || (i < 4 && !/^l[ae]r/.test(ek))) continue
    const kok = kelime.slice(0, i)
    bulunan.push(kok)
    const sert = SERT[kok[kok.length - 1]]
    if (sert) bulunan.push(kok.slice(0, -1) + sert)
  }
  return bulunan
}

/** `kelime`, `kok`un ek almış hâli mi: "fiyat" → "fiyatları". */
export const ekliHali = (kok: string, kelime: string) => kelime.startsWith(kok) && EK.test(kelime.slice(kok.length))

/**
 * @param sorgu  aranan kelime (aramaNormalize'dan geçmiş)
 * @param kelime katalogdaki kelime (aramaNormalize'dan geçmiş)
 * @param bitmis kelime yazılıp bitti mi; bitmediyse başının tutması yeter
 */
export function kelimeEslesir(sorgu: string, kelime: string, bitmis = true): boolean {
  if (sorgu === kelime) return true
  if (bitmis ? ekliHali(sorgu, kelime) : kelime.startsWith(sorgu)) return true
  if (kelime.length >= 3 && ekliHali(kelime, sorgu)) return true
  return kokler(sorgu).some((kok) => kok === kelime || ekliHali(kok, kelime))
}

/**
 * Yazım farkı: eksik, fazla, yanlış ya da yer değiştirmiş harf sayısı.
 * Sınırı aşan çiftte Infinity döner.
 */
export function yazimFarki(a: string, b: string, sinir: number): number {
  if (Math.abs(a.length - b.length) > sinir) return Infinity
  let ikiOnceki: number[] = []
  let onceki = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const satir = [i]
    for (let j = 1; j <= b.length; j++) {
      const ayni = a[i - 1] === b[j - 1] ? 0 : 1
      satir[j] = Math.min(onceki[j] + 1, satir[j - 1] + 1, onceki[j - 1] + ayni)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        satir[j] = Math.min(satir[j], ikiOnceki[j - 2] + 1)
      }
    }
    ikiOnceki = onceki
    onceki = satir
  }
  return onceki[b.length] <= sinir ? onceki[b.length] : Infinity
}
