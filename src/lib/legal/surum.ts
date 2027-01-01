import { CONSENT_VERSION } from '@/lib/analytics/consent'
import { SOZLESME_SURUMU } from './sozlesme'

/**
 * Hukuki metinlerin sürüm ve yürürlük bilgisi — TEK KAYNAK (Faz 26).
 *
 * Çerez politikasında "Sürüm:" satırı vardı ama yürürlük tarihi hiç
 * basılmıyordu: panel alanı (`site_content.cerez_politikasi_yururluk`) boştu
 * ve boşken satır tamamen düşüyordu. KVKK aydınlatma metni ile mesafeli satış
 * sözleşmesinde ise ne sürüm ne tarih vardı.
 *
 * Yürürlük tarihi hukuken önemli: tüketici hangi tarihli metne tabi olduğunu,
 * biz de hangi sürüme onay alındığını bilmeliyiz. Bu yüzden artık boş
 * bırakılamaz — panel doldurulmadıysa buradaki tarih basılır.
 *
 * BU TARİHLERİ, metinde ESASA ilişkin bir değişiklik yaptığınızda güncelleyin.
 * Yazım düzeltmesi için değiştirmeye gerek yok.
 */

export type MetinSurumu = {
  /** Sürüm etiketi — rıza kaydıyla eşleşmesi gereken yerlerde o değer kullanılır. */
  surum: string
  /** ISO tarih (YYYY-AA-GG). Ekranda GG.AA.YYYY olarak basılır. */
  yururluk: string
}

/** Çerez politikası — sürümü rıza kaydıyla AYNI olmak zorunda. */
export const CEREZ_SURUMU: MetinSurumu = {
  surum: CONSENT_VERSION,
  // 22 Ara 2026 (v1.1): gelişmiş analitik izni üyenin hareketlerini hesabına da
  // bağlar; tabloya işlevsel kayıtlar ve şifre sıfırlama çerezi eklendi.
  yururluk: '2026-12-22',
}

/** KVKK aydınlatma metni. Faz 23'te üye hareketi paragrafı eklendi. */
export const KVKK_SURUMU: MetinSurumu = {
  // Faz 28: T.C. kimlik numarası toplanmadığı açıkça yazıldı, kurumsal fatura
  // verisi eklendi.
  // 16 Kas 2026 (v1.4): kartla ödeme (Aköde / Tosla) aktarılan taraflara ve
  // işlenen verilere eklendi (sonuç, onay kodu, maskelenmiş kart numarası).
  // 22 Ara 2026 (v1.6): toplama yöntemi, Kargonomi, Sentry ve Google, yedeklerin
  // silinme süresi eklendi; üye hareketlerinin dayanağı açık rıza oldu; yurt dışı
  // aktarımda alınmayan rızaya ve belirsiz güvenceye dayanan cümle kalktı.
  surum: 'v1.6',
  // 7 Kas 2026: ödeme aracısı (iyzico) kalktı; ödeme havale/EFT ile banka üzerinden.
  // 16 Kas 2026: kartla ödeme (Tosla) — canlıya alındığı gün.
  // 19 Ara 2026: Google ile giriş seçeneği (alınan veri ve amacı).
  yururluk: '2026-12-22',
}

/** Mesafeli satış sözleşmesi ve ön bilgilendirme formu. */
export const MESAFELI_SURUMU: MetinSurumu = {
  surum: SOZLESME_SURUMU,
  // Faz 11F: teslimat maddesindeki hazırlık/taşıma ayrımı esasa ilişkin
  // değişiklik sayıldı (BB kararı). Damga sipariş anında orders.metadata'ya
  // YAZILDIĞI için eski siparişlerin onay kaydı olduğu gibi kalır.
  // 5 Eyl 2026: üretim toleransı maddesindeki "el işçiliği" dayanağı düzeltildi.
  // 7 Kas 2026: ödeme maddesi — kart (iyzico) yerine havale/EFT.
  // 16 Kas 2026: ödeme maddesi — kart (Tosla) ve havale/EFT birlikte
  // (canlıya alındığı gün; bkz. lib/legal/sozlesme.ts).
  // 25 Kas 2026: cayma istisnaları — küpe/piercing için yazılan hijyen mührü
  // bendi çıkarıldı (mühür kullanılmıyor); tek istisna kişiye özel ürünler.
  // 22 Ara 2026: iade taşıyıcısı, üye olmadan cayma yolu, fiyat değişikliği
  // cümlesinin kalkması, yapay zekâ görselleri (bkz. lib/legal/sozlesme.ts).
  // 1 Oca 2027: hakem heyeti sınırının yıllık güncellemesi.
  yururluk: '2027-01-01',
}

/** ISO tarihi GG.AA.YYYY biçimine çevirir. Geçersizse olduğu gibi döner. */
export function tarihYaz(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim())
  if (!m) return iso.trim()
  return `${m[3]}.${m[2]}.${m[1]}`
}

/**
 * Sayfanın altına basılacak sürüm bloğu.
 *
 * Panelden gelen değerler önceliklidir; boşsa koddaki sürüm ve tarih basılır.
 * Yürürlük satırı ARTIK HİÇBİR KOŞULDA düşmez — eskiden boş alan satırı
 * tamamen kaldırıyordu ve sayfada yalnız "Sürüm:" görünüyordu.
 */
export function surumBloguHtml(
  varsayilan: MetinSurumu,
  panel?: { surum?: string | null; yururluk?: string | null },
  ekNot?: string
): string {
  const surum = (panel?.surum ?? '').trim() || varsayilan.surum
  const ham = (panel?.yururluk ?? '').trim() || varsayilan.yururluk
  // Panel GG.AA.YYYY girmiş olabilir; ISO ise çevrilir, değilse olduğu gibi.
  const yururluk = tarihYaz(ham)
  return `
<hr>
<p><small>
<strong>Sürüm:</strong> ${surum}<br>
<strong>Yürürlük tarihi:</strong> ${yururluk}<br>
${ekNot ?? ''}
</small></p>`.trim()
}
