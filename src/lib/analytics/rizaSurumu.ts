/**
 * Rıza çerezinin adı ve rıza metninin sürümü. Ayrı dosyada durur: istemcideki
 * kapı ve bant, sunucu tarafındaki rıza modülünü indirmeden aynı değeri okusun.
 *
 * Metin ya da amaç esaslı değişirse sürüm artar; bant yeniden sorar ve
 * consent_logs.version yeni değeri saklar. Çerez politikasının sürümü de budur
 * (lib/legal/surum).
 * v1.1 (22 Ara 2026): izin, üyenin site içi hareketlerini hesabına bağlar.
 */
export const CONSENT_COOKIE = 'nb_consent'
export const CONSENT_VERSION = 'v1.1'
