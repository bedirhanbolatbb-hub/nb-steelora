/**
 * Üye oturumunu kalıcı yapar (19 Ara 2026 — BB: "müşterileri her seferinde
 * giriş yapma adımından kurtarmamız lazım").
 *
 * ÖLÇÜLEN KUSUR: oturum çerezini tarayıcıdaki Supabase istemcisi kendisi
 * (document.cookie ile) yazıyor. Safari ve iPhone'daki bütün tarayıcılar
 * böyle yazılan çerezi en çok 7 gün tutar (WebKit izleme önleme kuralı);
 * iPhone'daki üye bir haftadan uzun ara verince çıkış yapmış oluyordu.
 * Android/Chrome'da sorun yoktu (400 gün). Sunucu yanıtıyla yazılan çerezde
 * bu sınır yok: giriş, kayıt ve jeton tazelemesinden sonra çerez sunucuya
 * yeniden yazdırılır (api/hesap/oturum). Ayrıca kapılı sayfalarda (ödeme,
 * hesabım, giriş, kayıt) ara katman aynı işi kendiliğinden yapar.
 *
 * Hata sessizce yutulur: oturum zaten açıktır, yalnız süresi uzamamış olur.
 */
export function oturumuSabitle(): Promise<void> {
  return fetch('/api/hesap/oturum', { method: 'POST', credentials: 'same-origin', cache: 'no-store', keepalive: true })
    .then(() => undefined)
    .catch(() => undefined)
}
