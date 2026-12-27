import { formatPrice } from '@/lib/utils'
import { MARKA_ALT_SATIR_BUYUK } from '@/lib/metin/marka'
import { htmlKacir } from '@/lib/guvenlik/girdi'
import { WHATSAPP_URL } from '@/lib/contact'
import { ORG_EMAIL } from '@/lib/seo'
import { gorselBoyutu } from '@/lib/images'
import { SHIPPING_LINE_LABEL } from '@/lib/shipping'
import { kalemKimligi, siparisKalemleri, type SiparisKalemi, type SiparisSatiri } from '@/lib/orders/siparisTipi'
import { satirTutari, siparisTutarlari } from '@/lib/orders/tutarlar'

/**
 * Postaların ortak parçaları (22 Ara 2026).
 *
 * Kabuk, düğme, etiket ve SİPARİŞ BLOĞU tek yerde: sipariş onayı ile havale
 * talimatı ürünleri iki ayrı kopya kodla basıyordu; ikisinde de adet, indirim,
 * ilçe ve telefon eksikti, müşterinin yazdığı ad HTML'e kaçırılmadan giriyordu.
 *
 * Yazım kuralları:
 *  - Tablo düzeni: posta programlarının bir kısmı flex'i tanımıyor.
 *  - Büyük harfli etiket ELLE büyük yazılır ("SİPARİŞ NUMARASI"). CSS
 *    text-transform posta programında dili bilmiyor, "i"yi noktasız büyütüp
 *    "SIPARIŞ" basıyordu.
 *  - Dışarıdan gelen her metin htmlKacir'dan geçer; şablonlar bu parçaları
 *    kullandıkça kaçırmayı unutamaz.
 */

export const SITE = 'https://www.nbsteelora.com'

const YAZI = "font-family: Georgia, 'Times New Roman', serif;"

/** Şablonun veritabanından gelen ek bilgisi (lib/emails/siparisEki). */
export type SiparisEki = {
  /** productId → fotoğraf adresi (sipariş kaydında fotoğraf yok). */
  gorseller: Record<string, string>
  /** productId → ürünün sayfa adı; satıştan kalkan ürünün sayfası da açılır. */
  sayfalar: Record<string, string>
  kampanyaAdi: string | null
  /** Satıcı künyesinin tek satırlık hâli (panel → Site Metinleri). */
  satici: string | null
  /** Kararmaya karşı garantisi olan ürünlerin kimlikleri (lib/legal/renkGarantisi). */
  renkGarantisi?: string[]
}

export const BOS_EK: SiparisEki = { gorseller: {}, sayfalar: {}, kampanyaAdi: null, satici: null }

/**
 * Ortak kabuk. `baslik` ve `onMetin` düz metindir, burada kaçırılır.
 * `onMetin` gelen kutusunda konunun yanında görünen önizlemedir; verilmezse
 * posta programı ilk satırı ("NB STEELORA ÇELİK VE KAPLAMA TAKI") basıyordu.
 */
export function kabuk(
  baslik: string,
  govde: string,
  secenek: { onMetin?: string; satici?: string | null } = {}
): string {
  const { onMetin, satici } = secenek
  // Önizlemeden sonra gövdenin ilk satırı sızmasın diye görünmez boşlukla doldurulur.
  const onizleme = onMetin
    ? `<div data-onizleme style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:#FFFFFF;">${htmlKacir(onMetin)}${'&#847;&zwnj;&nbsp;'.repeat(60)}</div>`
    : ''
  return `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no, date=no, address=no, email=no">
<meta name="color-scheme" content="light">
<title>${htmlKacir(baslik)}</title>
</head>
<body style="margin: 0; padding: 0; background: #FFFFFF;">
${onizleme}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 600px;">
<tr><td align="center" style="${YAZI} padding: 40px 20px 28px; color: #2A1E1E;">
  <p style="letter-spacing: 0.3em; font-size: 20px; margin: 0;">NB STEELORA</p>
  <p style="font-size: 11px; color: #C89080; letter-spacing: 0.2em; margin: 5px 0 0;">${MARKA_ALT_SATIR_BUYUK}</p>
</td></tr>
<tr><td style="padding: 0 20px;"><div style="border-top: 1px solid #E8D8D0; font-size: 0; line-height: 0;">&nbsp;</div></td></tr>
<tr><td style="${YAZI} padding: 32px 20px 36px; color: #2A1E1E;">
  <h1 style="font-size: 24px; font-weight: 400; line-height: 1.3; margin: 0 0 14px;">${htmlKacir(baslik)}</h1>
  ${govde}
</td></tr>
<tr><td style="padding: 0 20px;"><div style="border-top: 1px solid #E8D8D0; font-size: 0; line-height: 0;">&nbsp;</div></td></tr>
<tr><td align="center" style="${YAZI} padding: 24px 20px 36px; color: #7A5048; font-size: 12px; line-height: 1.7;">
  <p style="margin: 0 0 6px;">Sorularınız için <a href="mailto:${ORG_EMAIL}" style="color: #7A5048;">${ORG_EMAIL}</a> ya da <a href="${WHATSAPP_URL}" style="color: #7A5048;">WhatsApp</a></p>
  ${satici ? `<p style="margin: 0 0 6px;">Satıcı: ${htmlKacir(satici)}</p>` : ''}
  <p style="margin: 0;">© ${new Date().getFullYear()} NB Steelora®</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`
}

export function paragraf(icHtml: string, stil = ''): string {
  return `<p style="margin: 0 0 20px; font-size: 15px; line-height: 1.7; color: #7A5048;${stil}">${icHtml}</p>`
}

/** Küçük büyük-harfli etiket. Metin zaten BÜYÜK yazılır (bkz. dosya başı). */
export function etiket(metin: string, renk = '#7A5048'): string {
  return `<p style="margin: 0 0 10px; font-size: 12px; letter-spacing: 0.1em; color: ${renk};">${metin}</p>`
}

export function kutu(icHtml: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 24px;"><tr><td style="background: #FFF8F6; border: 1px solid #E8D8D0; padding: 18px 20px;">${icHtml}</td></tr></table>`
}

export function numaraKutusu(siparisNo: string): string {
  return kutu(
    `${etiket('SİPARİŞ NUMARASI')}<p style="margin: 0; font-size: 16px; font-weight: 600;">${htmlKacir(siparisNo)}</p>`
  )
}

/** Koyu zeminli vurgu kutusu — takip numarası, iade kodu, kupon kodu. */
export function koyuKutu(ustEtiket: string, deger: string, alt?: string | null): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 24px;"><tr><td align="center" style="background: #2A1E1E; padding: 20px 16px;">
    ${etiket(ustEtiket, '#C89080')}
    <p style="margin: 0; font-size: 21px; font-weight: 600; letter-spacing: 0.08em; color: #FFF8F6;">${htmlKacir(deger)}</p>
    ${alt ? `<p style="margin: 8px 0 0; font-size: 14px; color: #E8D8D0;">${htmlKacir(alt)}</p>` : ''}
  </td></tr></table>`
}

export function dugme(metin: string, adres: string): string {
  return `<table role="presentation" align="center" cellpadding="0" cellspacing="0" border="0" style="margin: 4px auto 24px;"><tr><td align="center" bgcolor="#2A1E1E" style="background: #2A1E1E;"><a href="${htmlKacir(adres)}" style="display: inline-block; ${YAZI} padding: 14px 32px; font-size: 14px; letter-spacing: 0.04em; color: #FFF8F6; text-decoration: none;">${htmlKacir(metin)}</a></td></tr></table>`
}

export const takipAdresi = (siparisNo: string) => `${SITE}/kargo-takip?no=${encodeURIComponent(siparisNo)}`

/** Havale siparişinin kopyala düğmeli ödeme bilgisi sayfası. */
export const odemeBilgisiAdresi = (siparisNo: string) =>
  `${SITE}/siparis-tamamlandi?siparis=${encodeURIComponent(siparisNo)}&odeme=havale`

const adetYaz = (k: SiparisKalemi): number => Math.max(1, Number(k.quantity) || 1)

export function urunSayisi(o: Pick<SiparisSatiri, 'items'>): number {
  return siparisKalemleri(o.items).reduce((t, k) => t + adetYaz(k), 0)
}

/** Fotoğraf + ad + adet satırları; `sag` verilmezse satır tutarı basılır. */
function urunSatirlari(
  o: Pick<SiparisSatiri, 'items'>,
  ek: SiparisEki,
  sag?: (k: SiparisKalemi) => string
): string {
  const CIZGI = 'border-bottom: 1px solid #F0E8E0;'
  return siparisKalemleri(o.items)
    .map((k) => {
      const kimlik = kalemKimligi(k)
      const gorsel = kimlik ? ek.gorseller[kimlik] : null
      const adet = adetYaz(k)
      return `<tr>
        <td width="64" valign="top" style="width: 64px; padding: 12px 0; ${CIZGI}">${
          gorsel
            ? `<img src="${htmlKacir(gorselBoyutu(gorsel, 160))}" width="64" alt="" style="display: block; width: 64px; height: auto; border: 0;">`
            : '&nbsp;'
        }</td>
        <td valign="top" style="${YAZI} padding: 12px 10px 12px 14px; ${CIZGI} color: #2A1E1E;">
          <p style="margin: 0; font-size: 14px; line-height: 1.5;">${htmlKacir(k.name || 'Ürün')}</p>
          <p style="margin: 4px 0 0; font-size: 13px; color: #7A5048;">${adet} adet${sag || adet === 1 ? '' : ` × ${formatPrice(Number(k.price) || 0)}`}</p>
        </td>
        <td valign="top" align="right" style="${YAZI} padding: 12px 0; ${CIZGI} font-size: 14px; white-space: nowrap; color: #2A1E1E;">${
          sag ? sag(k) : formatPrice(satirTutari(k))
        }</td>
      </tr>`
    })
    .join('')
}

/**
 * Sipariş bloğu — bütün sipariş postalarında AYNI: ürünler, ara toplam,
 * kampanya indirimi (adıyla), havale indirimi, kargo, toplam.
 * `tutarsiz`: yalnız ürünler (kargo bildirimi, iade talimatı).
 */
export function siparisBlogu(
  o: SiparisSatiri,
  ek: SiparisEki,
  secenek: { baslik?: string; toplamEtiketi?: string; tutarsiz?: boolean; sag?: (k: SiparisKalemi) => string } = {}
): string {
  const { baslik = 'SİPARİŞ DETAYLARI', toplamEtiketi = 'Toplam (KDV dahil)', tutarsiz = false, sag } = secenek
  const satir = (ad: string, deger: string, stil = 'font-size: 14px; color: #7A5048;') =>
    `<tr><td colspan="2" style="${YAZI} padding: 5px 10px 5px 0; ${stil}">${ad}</td><td align="right" style="${YAZI} padding: 5px 0; white-space: nowrap; ${stil}">${deger}</td></tr>`

  let toplamlar = ''
  if (!tutarsiz && !sag) {
    const t = siparisTutarlari(o)
    toplamlar = [
      `<tr><td colspan="3" style="height: 10px; font-size: 0; line-height: 0;">&nbsp;</td></tr>`,
      satir('Ara toplam', formatPrice(t.araToplam)),
      t.kampanyaIndirimi > 0
        ? satir(htmlKacir(ek.kampanyaAdi || 'İndirim'), `−${formatPrice(t.kampanyaIndirimi)}`)
        : '',
      t.havaleIndirimi
        ? satir(
            `Havale/EFT indirimi${t.havaleIndirimi.oran ? ` (%${t.havaleIndirimi.oran})` : ''}`,
            `−${formatPrice(t.havaleIndirimi.tutar)}`
          )
        : '',
      satir('Kargo', t.kargo === 0 ? SHIPPING_LINE_LABEL : formatPrice(t.kargo)),
      satir(toplamEtiketi, formatPrice(t.toplam), 'font-size: 17px; font-weight: 600; color: #2A1E1E; padding-top: 10px;'),
    ].join('')
  }

  const satirlar = urunSatirlari(o, ek, tutarsiz ? (sag ?? (() => '')) : sag)
  if (!satirlar) return ''
  return `${etiket(baslik)}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 28px; border-top: 1px solid #F0E8E0;">${satirlar}${toplamlar}</table>`
}

/** 05551112233 → 0555 111 22 33; tanınmayan biçim olduğu gibi kalır. */
export function telefonYaz(ham: string | null | undefined): string {
  const t = String(ham ?? '').trim()
  const m = t.replace(/\D/g, '').match(/^(?:90|0)?(\d{3})(\d{3})(\d{2})(\d{2})$/)
  return m ? `0${m[1]} ${m[2]} ${m[3]} ${m[4]}` : t
}

/** Teslimat adresi (ilçe ve telefonla) + müşterinin yazdığı hediye notu. */
export function adresBlogu(o: Pick<SiparisSatiri, 'shipping_address' | 'gift_note'>, baslik = 'TESLİMAT ADRESİ'): string {
  const a = o.shipping_address ?? {}
  const satirlar = [
    a.full_name || a.fullName,
    [a.neighborhood, a.address].filter(Boolean).join(' '),
    [a.district, a.city].filter(Boolean).join(' / ') + (a.zip_code ? ` ${a.zip_code}` : ''),
    telefonYaz(a.phone),
  ]
    .map((s) => String(s ?? '').trim())
    .filter(Boolean)
    .map((s) => htmlKacir(s))
  const not = String(o.gift_note ?? '').trim()
  if (!satirlar.length && !not) return ''
  return kutu(
    [
      satirlar.length ? `${etiket(baslik)}<p style="margin: 0; font-size: 14px; line-height: 1.8;">${satirlar.join('<br>')}</p>` : '',
      not
        ? `<p style="margin: ${satirlar.length ? '14px' : '0'} 0 0; font-size: 14px; line-height: 1.7;"><span style="color: #7A5048;">Hediye notunuz:</span> ${htmlKacir(not).replace(/\r?\n/g, '<br>')}</p>`
        : '',
    ].join('')
  )
}
