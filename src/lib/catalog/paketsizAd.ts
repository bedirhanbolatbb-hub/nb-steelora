/**
 * Trendyol adındaki paket sözünü atar: "… Kadın Küpe Hediye Kutulu" → "… Kadın Küpe",
 * "… Küpe Hediye Kutulu Takı Seti" → "… Küpe Hediye Seti" (24 Ara 2026).
 *
 * NEDEN: "hediye kutulu" pazaryerinde aranan bir söz; 24 Ara'da 94 ürünün adına
 * eklendi, ötekilere de eklenecek. Sitede HER ürün hediye kutusunda gider, yani söz
 * ürünü ötekinden ayırmaz. Atılmayınca (yeni adlarla denendi) 94 ürünün Google
 * başlığı "Hediye Kutulu …" diye başlıyor, site aramasında "hediye" yazana 9 set
 * yerine 84 ürün geliyor, eki alan ürün almayan öteki rengiyle eşleşmiyordu.
 *
 * Müşterinin gördüğü adı değiştirmez; yalnız adın anlamını okuyan kurallar
 * kullanır: aramaBasligi, oneri, aramaMotoru. Saf modül, import'u yok.
 */
export const paketsizAd = (ad: string | null | undefined): string =>
  String(ad ?? '')
    .replace(/(?<!\p{L})Hediye\s+(?:Kutulu\s+)?Takı\s+Seti\s*$/u, 'Hediye Seti')
    .replace(/(?<!\p{L})Hediye\s+Kutulu(?!\p{L})/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
