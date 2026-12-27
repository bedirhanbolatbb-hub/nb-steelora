import { formatPrice } from '@/lib/utils'
import { htmlKacir } from '@/lib/guvenlik/girdi'
import { HAZIRLIK_LABEL, TASIMA_LABEL, tahminiTeslim, tahminiTeslimEtiketi } from '@/lib/shipping'
import { RENK_GARANTISI_AY, renkGarantisiMaddeleri } from '@/lib/legal/renkGarantisi'
import {
  AZAMI_TESLIM_GUN,
  BANKA_YANSIMA_LABEL,
  CAYMA_SURESI_GUN,
  GERI_ODEME_GUN,
  SOZLESME_KOPYASI,
  SOZLESME_SURUMU,
} from '@/lib/legal/sozlesme'
import { ORG_EMAIL } from '@/lib/seo'
import { IADE_TASIYICI_LISTESI, subeIfadesi } from '@/lib/shipping/firmalar'
import { DURUM_ETIKETLERI, type KargoDurumu } from '@/lib/shipping/providers/types'
import { havaleMi, kalemKimligi, odemeZamani, siparisKalemleri, type SiparisSatiri } from '@/lib/orders/siparisTipi'
import { sonOdemeGunu, tarihYaz } from '@/lib/orders/havaleTakibi'
import {
  BOS_EK,
  SITE,
  adresBlogu,
  dugme,
  etiket,
  kabuk,
  koyuKutu,
  kutu,
  numaraKutusu,
  odemeBilgisiAdresi,
  paragraf,
  siparisBlogu,
  takipAdresi,
  telefonYaz,
  urunSayisi,
  type SiparisEki,
} from './parcalar'

/**
 * Müşteriye ve yöneticiye giden e-postaların tek kaynağı.
 * Hem gerçek akışlar (ödeme dönüşü, kargo olayı, panel) hem de admin test
 * ucu bu şablonları kullanır — test edilen şey müşterinin aldığı şeydir.
 *
 * Şablonlar saftır (veritabanı okumaz): ürün fotoğrafı, kampanya adı ve satıcı
 * künyesi `ek` ile gelir (lib/emails/siparisEki). Ortak düzen, sipariş bloğu ve
 * yazım kuralları lib/emails/parcalar'dadır.
 */
export const MAIL_FROM = 'NB Steelora <siparis@nbsteelora.com>'

/** Panel bağlantısı — bildirim postalarında tek tıkla ilgili ekrana gitmek için. */
const PANEL = `${SITE}/panel`
const panelSiparisi = (o: { id?: string | null }) => (o.id ? `${PANEL}/siparisler/${o.id}` : `${PANEL}/siparisler`)

const KUCUK_YAZI = 'margin: 0 0 16px; font-size: 13px; line-height: 1.7; color: #7A5048;'
const BAGLANTI = 'color: #7A5048;'

/* ── Sipariş ─────────────────────────────────────────────────────────────── */

/**
 * "Siparişlerimi bul" postası (Faz 11C).
 *
 * GERÇEK OLAY: müşteri onay/kargo postasını alamayınca sipariş numarasını da
 * bilmiyor; takip sayfası numara + e-posta istediği için kısır döngü. Bu posta
 * o döngüyü kırar: adres sahibine kendi siparişlerinin numarası, durumu ve
 * takip bağlantısı gönderilir. Bilgi EKRANDA gösterilmez — yalnız kayıtlı
 * adrese gider, sızıntı olmaz.
 */
export function siparisOzetiMaili(
  siparisler: Pick<SiparisSatiri, 'order_number' | 'status' | 'created_at' | 'metadata'>[]
) {
  const durumTr: Record<string, string> = {
    pending: 'Ödeme bekleniyor', paid: 'Ödeme alındı', preparing: 'Hazırlanıyor', shipped: 'Kargoda',
    delivered: 'Teslim edildi', cancelled: 'İptal edildi',
  }
  const hucre = 'padding: 10px 8px 10px 0; border-bottom: 1px solid #E8D8D0; font-size: 13px; line-height: 1.6; color: #2A1E1E;'
  const satirlar = siparisler
    .map((o) => {
      const durum = durumTr[String(o.status)] ?? 'İşlemde'
      const odemeBekliyor = o.status === 'pending' && havaleMi(o)
      return `<tr>
        <td valign="top" style="${hucre}"><strong>${htmlKacir(o.order_number)}</strong><br><span style="color: #7A5048;">${
          o.created_at ? tarihYaz(o.created_at) : ''
        }</span></td>
        <td valign="top" style="${hucre}">${durum}${
          odemeBekliyor
            ? `<br><a href="${htmlKacir(odemeBilgisiAdresi(o.order_number))}" style="${BAGLANTI}">Ödeme bilgileri</a>`
            : ''
        }</td>
        <td valign="top" align="right" style="${hucre} padding-right: 0; white-space: nowrap;"><a href="${htmlKacir(takipAdresi(o.order_number))}" style="${BAGLANTI}">Takip et</a></td>
      </tr>`
    })
    .join('')
  return {
    subject: 'Siparişleriniz — NB Steelora',
    html: kabuk(
      'Siparişleriniz',
      `${paragraf('Bu adrese kayıtlı siparişleriniz aşağıda. "Takip et" bağlantısı sipariş numaranız yazılı açılır; e-posta adresinizi yazıp güncel durumu görebilirsiniz.')}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 20px; border-top: 1px solid #E8D8D0;">${satirlar}</table>
      <p style="${KUCUK_YAZI}">Bu e-postayı siz istemediyseniz görmezden gelebilirsiniz; adresinize kayıtlı siparişler yalnız bu adrese gönderilir.</p>`,
      { onMetin: `${siparisler.length} sipariş` }
    ),
  }
}

/** Tahmini teslim, ödemenin alındığı günden; yola çıkmış ya da süresi geçmişse yazılmaz. */
function teslimTahmini(order: SiparisSatiri, simdi: Date): string | null {
  if (!['paid', 'preparing'].includes(String(order.status ?? 'paid'))) return null
  const odeme = odemeZamani(order) ?? simdi
  return tahminiTeslim(odeme).enGec.getTime() < simdi.getTime() ? null : tahminiTeslimEtiketi(odeme)
}

export function orderConfirmationEmail(order: SiparisSatiri, ek: SiparisEki = BOS_EK, simdi: Date = new Date()) {
  // Havale/EFT (7 Kas 2026): müşteri sipariş anında "ödeme bilgileri" postasını
  // aldı; bu posta ödeme hesaba geçip panelden onaylanınca gider.
  const havale = havaleMi(order)
  const hazirlaniyor = ['paid', 'preparing'].includes(String(order.status ?? 'paid'))
  const tahmin = teslimTahmini(order, simdi)
  const giris = havale
    ? 'Havale/EFT ödemeniz hesabımıza ulaştı ve siparişiniz onaylandı.'
    : 'Siparişiniz için teşekkür ederiz.'

  return {
    subject: havale
      ? `Ödemeniz alındı, siparişiniz onaylandı — ${order.order_number}`
      : `Siparişiniz alındı — ${order.order_number}`,
    html: kabuk(
      havale ? 'Ödemeniz alındı' : 'Siparişiniz alındı',
      `${paragraf(
        hazirlaniyor
          ? `${giris} Siparişinizi ${HAZIRLIK_LABEL} içinde hediye kutusunda hazırlayıp kargoya veriyoruz.${
              tahmin ? `<br>Tahmini teslim: <strong style="color: #2A1E1E;">${tahmin}</strong>` : ''
            }`
          : `${giris} Siparişinizin bilgileri aşağıda.`
      )}
      ${numaraKutusu(order.order_number)}
      ${dugme('Siparişimi takip et', takipAdresi(order.order_number))}
      ${siparisBlogu(order, ek)}
      ${adresBlogu(order)}
      ${garantiBlogu(order, ek)}
      ${onBilgilendirmeOzeti(order)}`,
      {
        onMetin: `${urunSayisi(order)} ürün, ${formatPrice(order.total)}.${tahmin ? ` Tahmini teslim: ${tahmin}.` : ''}`,
        satici: ek.satici,
      }
    ),
  }
}

/**
 * Kararmaya karşı garanti metni (27 Ara 2026). İhtiyari garanti tüketiciye yazılı
 * ya da kalıcı veri saklayıcısıyla verilmek zorunda (6502 m.57/4): kapsamdaki
 * ürünü alan müşteriye şartların tamamı bu postada gider. Kapsamda ürün yoksa boş.
 */
function garantiBlogu(order: SiparisSatiri, ek: SiparisEki): string {
  const kapsam = new Set(ek.renkGarantisi ?? [])
  const adlar = siparisKalemleri(order.items)
    .filter((k) => kapsam.has(kalemKimligi(k) ?? ''))
    .map((k) => htmlKacir(k.name))
  if (adlar.length === 0) return ''
  const P = 'margin: 0 0 10px; font-size: 13px; line-height: 1.7; color: #2A1E1E;'
  const satirlar = [
    ...renkGarantisiMaddeleri(ORG_EMAIL),
    { ad: 'Garanti veren', metin: [ek.satici ?? 'NB Steelora', ORG_EMAIL].join(' · ') },
  ]
  return kutu(`${etiket(`KARARMAYA KARŞI ${RENK_GARANTISI_AY} AY GARANTİ`)}
      <p style="${P}"><strong>Garantili ürünler:</strong> ${adlar.join(', ')}</p>
      ${satirlar.map((m) => `<p style="${P}"><strong>${m.ad}:</strong> ${htmlKacir(m.metin)}</p>`).join('\n      ')}`)
}

/**
 * Ön bilgilendirme özeti — sipariş onay e-postasına eklenir (Faz 19).
 *
 * Mesafeli Sözleşmeler Yönetmeliği, ön bilgilendirmenin tüketiciye KALICI VERİ
 * SAKLAYICISI ile verilmesini istiyor: sitede bir sayfanın durması yetmez,
 * müşterinin elinde kalan bir kopya gerekir. Sipariş onay e-postası bu işlevi
 * görüyor. Onay damgası (sürüm + zaman) da burada yazılı ki müşteri neyi
 * onayladığını sonradan da görebilsin.
 *
 * 25 Kas 2026: özet, ön bilgilendirme formuyla AYNI şeyi söyler — (1) geri
 * ödeme süresi "cayma bildirimi ulaştıktan sonra" değil, formdaki gibi ürünün
 * iade kargosuna teslim edildiği günden işler (MSY m.12/1); (2) küpe/piercing
 * istisnası kalktı, tek istisna kişiye özel ürünler. Süreler elle yazılmaz,
 * lib/legal/sozlesme.ts'ten gelir (lib/legal/__testler__/iadeMetni.test.mts).
 */
function onBilgilendirmeOzeti(order: SiparisSatiri): string {
  const onay = order.metadata?.sozlesme_onayi ?? null
  const P = 'margin: 0 0 10px; font-size: 13px; line-height: 1.7; color: #2A1E1E;'
  const onayRow = onay?.onaylandiginda
    ? `<p style="margin: 12px 0 0; font-size: 12px; line-height: 1.6; color: #7A5048;">
         Ön bilgilendirme formu ve mesafeli satış sözleşmesi
         ${new Date(onay.onaylandiginda).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'medium', timeStyle: 'short' })}
         tarihinde onaylandı (sürüm ${htmlKacir(onay.surum ?? '-')}).
         ${
           // Yukarıdaki iki bağlantı her zaman güncel metni açar; bu, onaylananın kendisidir.
           onay.surum === SOZLESME_SURUMU
             ? `<a href="${SITE}${SOZLESME_KOPYASI}" style="${BAGLANTI}">Onayladığınız metnin değişmeyen kopyası</a>`
             : ''
         }
       </p>`
    : ''

  return kutu(`${etiket('ÖN BİLGİLENDİRME ÖZETİ')}
      <p style="${P}">
        <strong>Cayma hakkı:</strong> Ürünü teslim aldığınız tarihten itibaren
        ${CAYMA_SURESI_GUN} gün içinde gerekçe göstermeden cayabilirsiniz. Cayma
        bildirimini kargo takip sayfasından (sipariş numaranız ve e-posta
        adresinizle), üyeyseniz Hesabım → Siparişlerim ekranından ya da
        ${ORG_EMAIL} adresine e-posta ile iletebilirsiniz. İade kargo bedeli
        tarafımıza aittir. İade gönderiniz için ${IADE_TASIYICI_LISTESI} kullanılır;
        hangisini kullanacağınızı ve iade kodunu talebiniz onaylandığında e-posta
        ile bildiririz.
      </p>
      <p style="${P}">
        <strong>Geri ödeme:</strong> Ürünü iade kargosuna teslim ettiğiniz tarihten
        itibaren en geç ${GERI_ODEME_GUN} gün içinde, ödemeyi yaptığınız yöntemle ve
        masrafsız olarak iade edilir.
      </p>
      <p style="${P}">
        <strong>İstisna:</strong> Cayma hakkı yalnızca kişiye özel hazırlanan
        ürünlerde (isim, harf ya da tarih yazdırılan, özel ölçüye göre üretilen)
        kullanılamaz; hazır harf kolye ve küpeler bu gruba girmez. Küpe ve piercing dâhil diğer tüm ürünlerde ambalajı açmanız
        cayma hakkınızı etkilemez.
      </p>
      <p style="${P}">
        <strong>Teslimat:</strong> Yasal azami süre ${AZAMI_TESLIM_GUN} gündür. Kargo ücretsizdir.
        <strong>Fiyatlar</strong> KDV dahildir.
      </p>
      <p style="${P} margin: 0;">
        <strong>Uyuşmazlık:</strong> Şikâyetlerinizi Tüketici Hakem Heyetine veya
        Tüketici Mahkemesine iletebilirsiniz.
      </p>
      <p style="margin: 12px 0 0; font-size: 12px; line-height: 1.8;">
        <a href="${SITE}/on-bilgilendirme-formu" style="${BAGLANTI}">Ön bilgilendirme formunun tamamı</a><br>
        <a href="${SITE}/mesafeli-satis-sozlesmesi" style="${BAGLANTI}">Mesafeli satış sözleşmesi</a>
      </p>
      ${onayRow}`)
}

/**
 * Havale/EFT · müşteriye ÖDEME BİLGİLERİ (7 Kas 2026).
 *
 * Sipariş anında gider. Sözleşme bu anda kuruluyor; ön bilgilendirmenin
 * kalıcı veri saklayıcısıyla verilmesi gereği (Mesafeli Sözleşmeler Yön.)
 * bu postanın içindeki özetle karşılanır — kart siparişinde bunu onay postası
 * yapıyordu.
 *
 * 22 Ara 2026: "2 gün içinde" yerine açık gün yazılır; ödeme sayfasına
 * bağlantı verilir (IBAN postadan elle kopyalanıyordu).
 */
export function havaleTalimatiEmail(order: SiparisSatiri, ek: SiparisEki = BOS_EK) {
  const h = order.metadata?.havale ?? {}
  const sonGun = sonOdemeGunu(order)
  const satir = (ad: string, deger: string) =>
    `<tr><td valign="top" width="92" style="padding: 6px 0; font-size: 13px; color: #7A5048;">${ad}</td><td valign="top" style="padding: 6px 0; font-size: 15px; font-weight: 600;">${deger}</td></tr>`

  return {
    subject: `Siparişiniz alındı, ödeme bilgileri — ${order.order_number}`,
    html: kabuk(
      'Siparişiniz alındı',
      `${paragraf(
        `Siparişiniz için teşekkür ederiz. Ödemenizi aşağıdaki hesaba havale/EFT ile gönderdiğinizde siparişinizi onaylayıp ${HAZIRLIK_LABEL} içinde kargoya veriyoruz. Onaylandığında size ayrıca e-posta göndereceğiz.`
      )}
      ${numaraKutusu(order.order_number)}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 24px;"><tr><td style="background: #FFFFFF; border: 2px solid #2A1E1E; padding: 18px 18px 20px;">
        ${etiket('ÖDEME BİLGİLERİ')}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
          ${satir('Tutar', formatPrice(order.total))}
          ${satir('Alıcı', htmlKacir(h.alici))}
          ${satir('Banka', htmlKacir(h.banka))}
          <tr><td colspan="2" style="padding: 6px 0;"><span style="font-size: 13px; color: #7A5048;">IBAN</span><br><span style="font-family: Menlo, Consolas, monospace; font-size: 14px; line-height: 1.8; font-weight: 600;">${htmlKacir(h.iban_bicimli ?? h.iban)}</span></td></tr>
          ${satir('Açıklama', htmlKacir(order.order_number))}
        </table>
        <p style="margin: 12px 0 0; font-size: 13px; line-height: 1.7;">
          Açıklama alanına yalnız sipariş numaranızı yazın; ödemenizi bununla eşleştiriyoruz.
          ${
            sonGun
              ? `Ödemenizi <strong>${sonGun}</strong> gününe kadar yapmanızı rica ederiz; bu tarihe kadar ödemesi ulaşmayan siparişi iptal edebiliriz.`
              : ''
          }
        </p>
      </td></tr></table>
      ${dugme('Ödeme bilgilerini aç', odemeBilgisiAdresi(order.order_number))}
      <p style="${KUCUK_YAZI} margin-top: -8px; text-align: center;">Açılan sayfada IBAN, tutar ve açıklamayı tek dokunuşla kopyalayabilirsiniz.</p>
      ${siparisBlogu(order, ek, { toplamEtiketi: 'Ödenecek tutar (KDV dahil)' })}
      ${adresBlogu(order)}
      <p style="${KUCUK_YAZI}">Siparişinizin durumunu <a href="${htmlKacir(takipAdresi(order.order_number))}" style="${BAGLANTI}">Siparişimi takip et</a> bağlantısından görebilirsiniz.</p>
      ${garantiBlogu(order, ek)}
      ${onBilgilendirmeOzeti(order)}`,
      {
        onMetin: `Ödenecek tutar ${formatPrice(order.total)}${sonGun ? `, son gün ${sonGun}` : ''}.`,
        satici: ek.satici,
      }
    ),
  }
}

/** Kargo bildirimi — paket yola çıktığında (lib/orders/otomatikDurum). */
export function shippingNotificationEmail(
  order: SiparisSatiri,
  ek: SiparisEki = BOS_EK,
  kargo: { takipNo: string; firma?: string | null } = { takipNo: String(order.tracking_number ?? '') }
) {
  // Takip koduyla açılan sayfa durumu kendiliğinden gösterir (e-posta sormaz);
  // sipariş numarası da taşınır ki müşteri iade için ikinci kez aramasın.
  const adres = `${takipAdresi(order.order_number)}&kod=${encodeURIComponent(kargo.takipNo)}`
  return {
    subject: `Siparişiniz kargoda — ${order.order_number}`,
    html: kabuk(
      'Siparişiniz kargoda',
      `${paragraf(`Siparişiniz kargoya verildi. Kargo ${TASIMA_LABEL} içinde teslim eder; güncel durumu takip numaranızla görebilirsiniz.`)}
      ${koyuKutu('KARGO TAKİP NUMARASI', kargo.takipNo, kargo.firma)}
      ${dugme('Siparişimi takip et', adres)}
      ${numaraKutusu(order.order_number)}
      ${siparisBlogu(order, ek, { baslik: 'PAKETİNİZDEKİ ÜRÜNLER', tutarsiz: true })}
      ${adresBlogu(order)}`,
      { onMetin: `Takip numaranız: ${kargo.takipNo}`, satici: ek.satici }
    ),
  }
}

/** Teslim bildirimi ve değerlendirme daveti. */
export function reviewInviteEmail(order: SiparisSatiri, ek: SiparisEki = BOS_EK) {
  // Kaydı silinmiş ürünün sayfası yok: satırı yine basılır, ölü bağlantı verilmez.
  const sayfaVar = Object.keys(ek.sayfalar).length > 0
  return {
    subject: `Siparişiniz teslim edildi — ${order.order_number}`,
    html: kabuk(
      'Siparişiniz teslim edildi',
      `${paragraf(
        `Umarız beğenirsiniz.${sayfaVar ? ' Deneyiminizi paylaşırsanız diğer müşterilerimize yardımcı olursunuz.' : ''} Bir sorun olursa bu e-postayı yanıtlayabilirsiniz.`
      )}
      ${numaraKutusu(order.order_number)}
      ${siparisBlogu(order, ek, {
        baslik: sayfaVar ? 'ÜRÜNLERİNİZİ DEĞERLENDİRİN' : 'SİPARİŞİNİZDEKİ ÜRÜNLER',
        sag: (k) => {
          const sayfa = ek.sayfalar[kalemKimligi(k) ?? '']
          return sayfa
            ? `<a href="${SITE}/urun/${encodeURIComponent(sayfa)}#yorum" style="color: #836835; font-size: 13px;">Değerlendirin</a>`
            : ''
        },
      })}
      ${sayfaVar ? `<p style="${KUCUK_YAZI}">Değerlendirmeler yayınlanmadan önce incelenir.</p>` : ''}`,
      { onMetin: 'Umarız beğenirsiniz. Bir sorun olursa bu e-postayı yanıtlayabilirsiniz.', satici: ek.satici }
    ),
  }
}

/**
 * Müşteriye: siparişiniz iptal edildi (Faz 15).
 *
 * Tahsilat/iade durumu SİPARİŞ KAYDINDAN türetilir. "Ödeme alınmadı" cümlesi,
 * parası alınmış bir siparişte asla çıkmaz; havalede para kendiliğinden
 * dönmediği için "gönderildi" ancak panelde işaretlendikten sonra yazılır.
 */
export function orderCancelledEmail(order: SiparisSatiri, ek: SiparisEki = BOS_EK) {
  const havale = havaleMi(order)
  const iadeEdildi = Boolean(order.payment_refunded_at)
  const odendi = Boolean(order.iyzico_payment_id) || Boolean(order.metadata?.havale?.odeme_onaylandi) || iadeEdildi
  const tutar = `<strong style="color: #2A1E1E;">${formatPrice(order.total)}</strong>`

  const para = !odendi
    ? havale
      ? 'Ödeme hesabımıza ulaşmadığı için iade işlemi gerekmedi. Ödemeyi yaptıysanız bu e-postayı yanıtlayın.'
      : 'Ödeme alınmadığı için iade işlemi gerekmedi.'
    : havale
      ? iadeEdildi
        ? `${tutar} tutarındaki ödemeniz, havale/EFT yaptığınız hesaba gönderildi.`
        : `${tutar} tutarındaki ödemenizi en geç ${GERI_ODEME_GUN} gün içinde havale/EFT yaptığınız hesaba göndereceğiz; gönderdiğimizde e-postayla bildireceğiz.`
      : iadeEdildi
        ? `${tutar} tutarındaki ödemeniz kartınıza iade edildi. Kartınıza yansıması bankanıza göre ${BANKA_YANSIMA_LABEL} sürebilir.`
        : `${tutar} tutarındaki ödemenizin iadesi işleme alındı; sonucu ayrıca bildireceğiz.`

  return {
    subject: `Siparişiniz iptal edildi — ${order.order_number}`,
    html: kabuk(
      'Siparişiniz iptal edildi',
      `${paragraf(`${htmlKacir(order.order_number)} numaralı siparişiniz iptal edildi. ${para}`)}
      ${siparisBlogu(order, ek, { baslik: 'İPTAL EDİLEN SİPARİŞ' })}
      <p style="${KUCUK_YAZI}">Sorunuz olursa bu e-postayı yanıtlayabilirsiniz.</p>`,
      { satici: ek.satici, onMetin: odendi ? `Ödemenizin iadesi hakkında bilgi içerir.` : 'Ödeme alınmadı.' }
    ),
  }
}

/**
 * Kalem iptali — ürün siparişten çıkarıldı (Faz 30).
 *
 * 22 Ara 2026: ürün ancak müşteriyle görüşülüp kabul alındıktan sonra
 * çıkarılır (panelde onay kutusu). Ön bilgilendirme formu da "sizinle
 * iletişime geçeriz, tek taraflı iptal etmeyiz" diyor; posta aynı şeyi söyler.
 */
export function kalemIptalEmail(
  order: SiparisSatiri,
  ek: SiparisEki,
  kalem: { ad: string; adet: number; iadeTutari: number; sebep?: string | null }
) {
  const tutar = formatPrice(kalem.iadeTutari)
  return {
    subject: `Siparişinizde bir değişiklik — ${order.order_number}`,
    html: kabuk(
      'Bir ürün siparişinizden çıkarıldı',
      `${paragraf(
        `Sizinle görüştüğümüz gibi <strong style="color: #2A1E1E;">${htmlKacir(kalem.ad)}</strong> ürününü siparişinizden çıkardık. Kalan ürünlerinizi hazırlıyoruz; kargoya verildiğinde ayrıca haber vereceğiz.`
      )}
      ${kalem.sebep ? paragraf(htmlKacir(kalem.sebep)) : ''}
      ${kutu(`<p style="margin: 0 0 6px; font-size: 14px; line-height: 1.7;"><strong>Çıkarılan ürün:</strong> ${htmlKacir(kalem.ad)}${kalem.adet > 1 ? ` (${kalem.adet} adet)` : ''}</p>
        <p style="margin: 0; font-size: 14px; line-height: 1.7;"><strong>Size dönecek tutar:</strong> ${tutar}</p>
        <p style="margin: 8px 0 0; font-size: 13px; line-height: 1.7; color: #7A5048;">${
          havaleMi(order)
            ? `${tutar}, en geç ${GERI_ODEME_GUN} gün içinde havale/EFT yaptığınız hesaba gönderilecek.`
            : `${tutar} kartınıza iade edildi. Kartınıza yansıması bankanıza göre ${BANKA_YANSIMA_LABEL} sürebilir.`
        }</p>`)}
      ${numaraKutusu(order.order_number)}
      ${siparisBlogu(order, ek, { baslik: 'SİPARİŞİNİZİN GÜNCEL HÂLİ' })}`,
      { onMetin: `${kalem.ad} siparişinizden çıkarıldı.`, satici: ek.satici }
    ),
  }
}

/**
 * e-Arşiv faturasının müşteriye iletilmesi (30 Kas 2026). Yasal teslim postası:
 * pazarlama satırı, kupon ya da bağlantı çağrısı YOK; PDF ekte.
 */
export function faturaMaili(orderNumber: string, belgeNo: string) {
  return {
    subject: `Faturanız — ${orderNumber}`,
    html: kabuk(
      'Faturanız',
      `${paragraf('Siparişinizin e-Arşiv faturası ekte PDF olarak yer alıyor.')}
      ${numaraKutusu(orderNumber)}
      <p style="${KUCUK_YAZI}">Fatura numarası: ${htmlKacir(belgeNo)}</p>`,
      { onMetin: 'e-Arşiv faturanız ektedir.' }
    ),
  }
}

/* ── İade ve iptal talebi ────────────────────────────────────────────────── */

/**
 * Müşteriye: iade/iptal talebi alındı teyidi (Faz 20).
 *
 * Mesafeli Sözleşmeler Yönetmeliği m.11/2 son cümle: internet sitesi üzerinden
 * cayma hakkı sunuluyorsa, talebin ulaştığına ilişkin teyit bilgisinin
 * tüketiciye DERHÂL iletilmesi ZORUNLUDUR. Bu posta o yükümlülüğü karşılıyor.
 */
export function talepTeyidiEmail(params: { orderNumber: string; tip: 'return' | 'cancel'; gonderimGunu: number }) {
  const iade = params.tip === 'return'
  const ad = iade ? 'İade' : 'İptal'
  return {
    subject: `${ad} talebinizi aldık — ${params.orderNumber}`,
    html: kabuk(
      `${ad} talebiniz alındı`,
      `${paragraf(
        `${ad} talebiniz bize ulaştı; en kısa sürede inceleyeceğiz. Talebinizin durumunu <a href="${htmlKacir(takipAdresi(params.orderNumber))}" style="${BAGLANTI}">kargo takip sayfasından</a> sipariş numaranız ve e-postanızla görebilirsiniz.`
      )}
      ${numaraKutusu(params.orderNumber)}
      ${
        iade
          ? kutu(`<p style="margin: 0 0 8px; font-size: 14px;"><strong>Sırada ne var?</strong></p>
             <p style="margin: 0; font-size: 13px; line-height: 1.8; color: #7A5048;">
               Talebinizi onayladığımızda ürünü hangi kargo firmasıyla ve nasıl göndereceğinizi
               ayrı bir e-postayla bildireceğiz. <strong>İade kargo ücreti bize aittir</strong>,
               sizden hiçbir bedel talep edilmez.
             </p>
             <p style="margin: 10px 0 0; font-size: 12px; line-height: 1.7; color: #7A5048;">
               Cayma bildiriminizi gönderdiğiniz tarihten itibaren ${params.gonderimGunu} gün içinde
               ürünü kargoya vermeniz gerekir.
             </p>`)
          : ''
      }
      <p style="${KUCUK_YAZI}">Bu e-posta, talebinizin tarafımıza ulaştığının teyididir.</p>`,
      { onMetin: `${ad} talebiniz bize ulaştı.` }
    ),
  }
}

/**
 * Müşteriye: iade onaylandı, kargo talimatı (Faz 20).
 * Kod ve firma panelden elle girilir (Kargonomi API'sinde iade ucu yok).
 */
export function iadeTalimatiEmail(params: {
  order: SiparisSatiri
  ek?: SiparisEki
  kargoFirmasi: string
  /**
   * Anlaşmalı iade kodu. Faz 30: BOŞ OLABİLİR. Kod firma bazında, kargo
   * firmasıyla yapılan anlaşmadan gelir (Kargonomi API'sinde iade ucu yok —
   * belgeler okundu). Kod yokken akış durmaz: müşteriye karşı ödemeli
   * gönderim talimatı gider, ücreti yine biz öderiz. 22 Ara 2026: o hâlde konu
   * ve gövde de koddan söz etmez ("İade kodunuz hazır" yazıyordu, kod yoktu).
   */
  iadeKodu: string | null
  sonGun: Date
  adres: string[]
}) {
  const { order, ek = BOS_EK, iadeKodu } = params
  const firma = htmlKacir(params.kargoFirmasi)
  const sube = htmlKacir(subeIfadesi(params.kargoFirmasi))
  const tarih = tarihYaz(params.sonGun)
  const LI = 'margin: 0 0 6px;'

  return {
    subject: `${iadeKodu ? 'İade kodunuz hazır' : 'İade talebiniz onaylandı'} — ${order.order_number}`,
    html: kabuk(
      'İade talebiniz onaylandı',
      `${paragraf(
        iadeKodu
          ? 'Aşağıdaki kodu kullanarak ürünü ücretsiz olarak bize gönderebilirsiniz.'
          : 'Ürünü aşağıdaki kargo firmasıyla ücretsiz olarak bize gönderebilirsiniz.'
      )}
      ${iadeKodu ? koyuKutu('İADE KARGO KODU', iadeKodu, params.kargoFirmasi) : koyuKutu('KARGO FİRMASI', params.kargoFirmasi, 'Karşı ödemeli, ücret bize ait')}
      ${numaraKutusu(order.order_number)}
      ${kutu(`<p style="margin: 0 0 10px; font-size: 14px;"><strong>Nasıl gönderirsiniz?</strong></p>
        <ol style="margin: 0; padding-left: 18px; font-size: 13px; line-height: 1.8; color: #7A5048;">
          <li style="${LI}">Ürünü, varsa kutusu ve koruyucu ambalajıyla birlikte paketleyin.</li>
          <li style="${LI}">Takının çizilmemesi için yumuşak bir bezle sarın; kutuyu boşluk kalmayacak şekilde doldurun.</li>
          ${
            iadeKodu
              ? `<li style="${LI}">Paketin üzerine <strong>${htmlKacir(iadeKodu)}</strong> kodunu, adınızı ve telefonunuzu yazın.</li>
                 <li style="${LI}">En yakın <strong>${sube}</strong> bırakın ve kodu görevliye belirtin.</li>`
              : `<li style="${LI}">Paketin üzerine aşağıdaki iade adresini, adınızı ve telefonunuzu yazın.</li>
                 <li style="${LI}">En yakın <strong>${sube}</strong> bırakın ve gönderinin <strong>karşı ödemeli</strong> olduğunu görevliye belirtin.</li>`
          }
        </ol>
        <p style="margin: 10px 0 0; font-size: 13px; line-height: 1.7; color: #7A5048;">
          <strong>Ücret ödemeyin.</strong> İade kargo bedeli bize aittir; şubede sizden ücret istenirse bizimle iletişime geçin.
        </p>`)}
      ${paragraf(`Ürünü <strong style="color: #2A1E1E;">${tarih}</strong> tarihine kadar ${firma} ile kargoya vermeniz gerekiyor. Ödemeniz, ürünü kargoya verdiğiniz tarihten itibaren en geç ${GERI_ODEME_GUN} gün içinde iade edilir; iade yapıldığında size ayrıca e-posta göndeririz.`)}
      ${
        params.adres.length > 0
          ? kutu(`${etiket('İADE ADRESİ')}<p style="margin: 0; font-size: 14px; line-height: 1.7;">${params.adres.map((a) => htmlKacir(a)).join('<br>')}</p>`)
          : ''
      }
      ${siparisBlogu(order, ek, { baslik: 'SİPARİŞİNİZDEKİ ÜRÜNLER', tutarsiz: true })}`,
      { onMetin: `Ürünü ${tarih} tarihine kadar kargoya verebilirsiniz.`, satici: ek.satici }
    ),
  }
}

/**
 * Müşteriye: para iade edildi (Faz 20).
 *
 * 22 Ara 2026: havale siparişinde kart cümleleri yazıyordu ve posta, para
 * hareketi olmadan gidebiliyordu. Havalede yalnız paranın bankadan gönderildiği
 * panelde işaretlenince gider; `neden` hangi paranın döndüğünü söyler.
 */
export function iadeTamamlandiEmail(params: {
  orderNumber: string
  tutar: number | null
  yontem: 'kart' | 'havale'
  neden?: 'iade' | 'iptal' | 'urun'
}) {
  const havale = params.yontem === 'havale'
  const tutar = params.tutar != null ? `<strong style="color: #2A1E1E;">${formatPrice(params.tutar)}</strong> tutarındaki ödemeniz` : 'ödemeniz'
  const giris =
    params.neden === 'iptal'
      ? 'İptal edilen siparişiniz için'
      : params.neden === 'urun'
        ? 'Siparişinizden çıkarılan ürünün bedeli olan'
        : 'İade ettiğiniz ürün bize ulaştı;'
  return {
    subject: `${havale ? 'İadeniz gönderildi' : 'İadeniz tamamlandı'} — ${params.orderNumber}`,
    html: kabuk(
      havale ? 'İadeniz gönderildi' : 'İadeniz tamamlandı',
      `${paragraf(
        havale
          ? `${giris} ${tutar}, havale/EFT yaptığınız hesaba gönderildi.`
          : `${giris} ${tutar} kartınıza iade edildi.`
      )}
      ${numaraKutusu(params.orderNumber)}
      ${
        havale
          ? ''
          : kutu(`<p style="margin: 0; font-size: 13px; line-height: 1.8; color: #7A5048;">
              Bankanız, kendisine ulaşan tutarı kullanılabilir limitinize <strong>tek seferde</strong> eklemekle
              yükümlüdür. Kartınıza yansıması bankanıza bağlı olarak <strong>${BANKA_YANSIMA_LABEL}</strong>
              sürebilir; bu süre bizim kontrolümüzde değildir.
            </p>`)
      }
      <p style="${KUCUK_YAZI}">Bir sorun olduğunu düşünüyorsanız bu e-postayı yanıtlayabilirsiniz.</p>`,
      { onMetin: params.tutar != null ? `${formatPrice(params.tutar)} iade edildi.` : 'Ödemeniz iade edildi.' }
    ),
  }
}

/* ── Hesap ve kupon ──────────────────────────────────────────────────────── */

/**
 * Hesap silme teyidi (Faz 14). Kullanıcıya neyin silindiğini ve neyin yasal
 * zorunlulukla anonim olarak kaldığını açıkça söyler — KVKK m.11 kapsamındaki
 * "işlemin sonucundan haberdar edilme" beklentisini karşılar.
 */
export function accountDeletedEmail(params: { anonimSiparis: number }) {
  const LISTE = 'margin: 0; padding-left: 18px; color: #7A5048; line-height: 1.8; font-size: 14px;'
  const LI = 'margin-bottom: 6px;'
  const siparisSatiri =
    params.anonimSiparis > 0
      ? `<li style="${LI}"><strong>${params.anonimSiparis} sipariş kaydı</strong> — kişisel bilgiler çıkarılarak anonim biçimde saklandı</li>`
      : `<li style="${LI}">Saklanması gereken sipariş kaydınız bulunmuyordu</li>`

  return {
    subject: 'Hesabınız silindi — NB Steelora',
    html: kabuk(
      'Hesabınız silindi',
      `${paragraf('Talebiniz üzerine NB Steelora hesabınız silindi. Bu e-postayı, işlemin tamamlandığını bilmeniz için gönderiyoruz.')}
      ${kutu(`${etiket('SİLİNENLER')}
        <ul style="${LISTE}">
          <li style="${LI}">Ad, e-posta, telefon ve giriş bilgileriniz</li>
          <li style="${LI}">Kayıtlı adresleriniz ve fatura bilgileriniz</li>
          <li style="${LI}">Favorileriniz ve çerez tercihi kaydınız</li>
          <li style="${LI}">Yorumlarınızdaki yazar bilgisi ve fotoğraf (yorum metni anonim olarak kalır)</li>
        </ul>`)}
      ${kutu(`${etiket('YASAL ZORUNLULUKLA KALANLAR')}
        <ul style="${LISTE}">${siparisSatiri}</ul>
        <p style="margin: 12px 0 0; color: #7A5048; font-size: 13px; line-height: 1.7;">
          Vergi Usul Kanunu ve Türk Ticaret Kanunu, satış kayıtlarının 10 yıl saklanmasını
          zorunlu kılar. Bu kayıtlarda sipariş numarası, ürünler, tutarlar ve tarih durur;
          adınız, e-postanız, telefonunuz ve adresiniz çıkarılmıştır — kayıt size geri
          bağlanamaz. Üye olmadan verdiğiniz siparişler hesabınıza bağlı değildir; onlardaki
          bilgileriniz için bu e-postayı yanıtlayabilirsiniz.
        </p>`)}
      <p style="${KUCUK_YAZI}">Bu işlemi siz yapmadıysanız lütfen bizimle iletişime geçin. Dilediğiniz zaman yeniden üye olabilirsiniz.</p>
      ${dugme('Mağazaya dön', SITE)}`,
      { onMetin: 'Hesabınız ve kişisel bilgileriniz silindi.' }
    ),
  }
}

function kuponKosullari(sonKullanim: Date | null, kullanimHakki: number, minSepet = 0): string {
  return `<ul style="margin: 0 0 24px; padding-left: 18px; font-size: 13px; line-height: 1.8; color: #7A5048;">
      <li>Yalnızca bu e-postanın gönderildiği adrese tanımlıdır.</li>
      <li>${kullanimHakki > 1 ? `${kullanimHakki} kez kullanılabilir.` : 'Bir kez kullanılabilir.'}</li>
      ${minSepet > 0 ? `<li>${formatPrice(minSepet)} ve üzeri sepetlerde geçerlidir.</li>` : ''}
      ${sonKullanim ? `<li><strong>${tarihYaz(sonKullanim)}</strong> tarihine kadar geçerlidir.</li>` : ''}
      <li>Diğer kampanyalarla birleştirilemez. Sepetinizde daha yüksek bir indirim varsa o uygulanır; kodunuz harcanmadan sizde kalır.</li>
    </ul>`
}

const kuponDegeri = (oran: number, tip: 'percent' | 'fixed') => (tip === 'fixed' ? formatPrice(oran) : `%${oran}`)

const KOD_NEREYE = 'Ödeme adımında <strong>"İndirim kodunuz var mı?"</strong> yazısına dokunup kodu girmeniz yeterli.'

/**
 * Panelden elle üretilen kişiye özel kupon postası (Faz 11E).
 *
 * Metin BB'nin panelde yazdığı/seçtiği başlık+gövdeden gelir (Faz 21
 * kütüphanesi, "Başka öner" destekli); kupon kuralları burada sabittir çünkü
 * motorun gerçek davranışını anlatır — pazarlama metni değil, doğru bilgi:
 * kod kişiye tanımlıdır, N kez kullanılabilir, tarihe kadar geçerlidir ve
 * daha yüksek bir otomatik indirim varsa harcanmadan kalır (çakışma kuralı).
 */
export function kisiselKuponEmail(params: {
  baslik: string
  govde: string
  kod: string
  oran: number
  tip: 'percent' | 'fixed'
  sonKullanim: Date | null
  kullanimHakki: number
}) {
  const deger = kuponDegeri(params.oran, params.tip)
  return {
    subject: `${deger} indirim kodunuz — NB Steelora`,
    html: kabuk(
      params.baslik,
      `${paragraf(htmlKacir(params.govde))}
      ${koyuKutu('KİŞİYE ÖZEL İNDİRİM KODUNUZ', params.kod, deger)}
      ${paragraf(KOD_NEREYE)}
      ${kuponKosullari(params.sonKullanim, params.kullanimHakki)}
      ${dugme('Ürünleri keşfedin', `${SITE}/urunler`)}`,
      { onMetin: `Kodunuz: ${params.kod}` }
    ),
  }
}

/**
 * İkinci sipariş kuponu (Faz 17) — teslimat sonrası kişiye özel, tek
 * kullanımlık kod.
 *
 * TİCARİ İLETİDİR (22 Ara 2026): yalnız bülten onayı süren adrese gider
 * (lib/kuponlar/ikinciSiparis); gövdede listeden çıkma yolu ve satıcının
 * kimliği yazar. Onayı olmayan müşteri kodu Hesabım'da ve kargo takip
 * sonucunda görür.
 */
export function secondOrderCouponEmail(params: {
  orderNumber: string
  kod: string
  oran: number
  tip: 'percent' | 'fixed'
  minSepet?: number
  sonKullanim: Date | null
  satici?: string | null
}) {
  const deger = kuponDegeri(params.oran, params.tip)
  const cikis = `mailto:${ORG_EMAIL}?subject=${encodeURIComponent('Bülten aboneliğinden çıkmak istiyorum')}`
  return {
    subject: `Bir sonraki siparişiniz için ${deger} — NB Steelora`,
    html: kabuk(
      'Bir sonraki siparişiniz için',
      `${paragraf(
        `${htmlKacir(params.orderNumber)} numaralı siparişiniz elinize ulaştı. Teşekkür olarak yalnız size ait, tek kullanımlık bir indirim kodu ayırdık.`
      )}
      ${koyuKutu('KİŞİYE ÖZEL İNDİRİM KODUNUZ', params.kod, deger)}
      ${paragraf(KOD_NEREYE)}
      ${kuponKosullari(params.sonKullanim, 1, params.minSepet)}
      ${dugme('Ürünleri keşfedin', `${SITE}/urunler`)}
      <p style="${KUCUK_YAZI} font-size: 12px;">Bu e-postayı, bültenimize onay verdiğiniz için alıyorsunuz. Artık almak istemiyorsanız <a href="${htmlKacir(cikis)}" style="${BAGLANTI}">abonelikten çıkın</a>; ücretsizdir.</p>`,
      { onMetin: `Kodunuz: ${params.kod}`, satici: params.satici }
    ),
  }
}

/* ── Yönetici bildirimleri ───────────────────────────────────────────────── */

function musteriSatiri(order: SiparisSatiri): string {
  const a = order.shipping_address ?? {}
  return paragraf(
    [a.full_name || a.fullName || 'Müşteri', telefonYaz(a.phone), order.guest_email]
      .filter(Boolean)
      .map((s) => htmlKacir(s))
      .join(' · ')
  )
}

/** Hediye notu yöneticide ayrı ve belirgin durur: karta yazılacak metin bu. */
function hediyeNotuKutusu(order: SiparisSatiri): string {
  const not = String(order.gift_note ?? '').trim()
  return not
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 24px;"><tr><td style="background: #FFF8E6; border: 1px solid #E8D8A0; padding: 14px 16px;">${etiket('HEDİYE NOTU')}<p style="margin: 0; font-size: 14px; line-height: 1.7;">${htmlKacir(not).replace(/\r?\n/g, '<br>')}</p></td></tr></table>`
    : ''
}

/** Yöneticiye: yeni sipariş (Faz 15). */
export function adminNewOrderEmail(order: SiparisSatiri, ek: SiparisEki = BOS_EK) {
  return {
    subject: `Yeni sipariş — ${order.order_number} · ${formatPrice(order.total)}`,
    html: kabuk(
      'Yeni sipariş',
      `${numaraKutusu(order.order_number)}
      ${musteriSatiri(order)}
      ${hediyeNotuKutusu(order)}
      ${siparisBlogu(order, ek)}
      ${adresBlogu({ shipping_address: order.shipping_address })}
      ${dugme('Panelde aç', panelSiparisi(order))}`,
      { onMetin: `${urunSayisi(order)} ürün, ${formatPrice(order.total)}` }
    ),
  }
}

/** Havale/EFT · yöneticiye "ödeme bekleniyor" bildirimi (7 Kas 2026). */
export function adminHavaleSiparisiEmail(order: SiparisSatiri, ek: SiparisEki = BOS_EK) {
  const sonGun = sonOdemeGunu(order)
  return {
    subject: `Havale bekleniyor — ${order.order_number} · ${formatPrice(order.total)}`,
    html: kabuk(
      'Yeni sipariş: havale bekleniyor',
      `${numaraKutusu(order.order_number)}
      ${musteriSatiri(order)}
      ${paragraf(
        `Beklenen tutar: <strong style="color: #2A1E1E;">${formatPrice(order.total)}</strong> · açıklama: <strong style="color: #2A1E1E;">${htmlKacir(order.order_number)}</strong>${sonGun ? ` · son gün: ${sonGun}` : ''}`
      )}
      ${paragraf(
        'Para hesaba geçince panelde siparişi açıp <strong>"Ödeme geldi, onayla"</strong> düğmesine basın: stok düşer, müşteriye onay e-postası gider. Ödeme gelmezse siparişi iptal edin.'
      )}
      ${dugme('Siparişi aç', panelSiparisi(order))}
      ${hediyeNotuKutusu(order)}
      ${siparisBlogu(order, ek)}
      ${adresBlogu({ shipping_address: order.shipping_address })}`,
      { onMetin: `Beklenen tutar ${formatPrice(order.total)}` }
    ),
  }
}

/**
 * Yöneticiye: müşteri postası ULAŞMADI (Faz 34).
 *
 * GERÇEK OLAY (26 Eki 2026): sipariş onayı müşterinin adresinden kalıcı
 * olarak geri döndü (adres yok); kimse fark etmedi, sonraki her gönderim
 * sessizce durduruldu. Mesafeli Sözleşmeler Yönetmeliği m.11/2 gereği
 * sipariş teyidi tüketiciye ULAŞMALI — bunun yolu müşteriyi arayıp doğru
 * adresi almak. Bu posta BB'yi o an haberdar eder.
 */
export function adminMailUlasmadiEmail(order: SiparisSatiri, konu: string, olay: 'bounced' | 'complained') {
  const sikayet = olay === 'complained'
  return {
    subject: sikayet
      ? `Müşteri e-postamızı spam işaretledi — ${order.order_number}`
      : `Müşteriye e-posta ulaşmadı — ${order.order_number}`,
    html: kabuk(
      sikayet ? 'E-posta spam olarak işaretlendi' : 'Müşteriye e-posta ulaşmadı',
      `${numaraKutusu(order.order_number)}
      ${paragraf(
        `<strong style="color: #2A1E1E;">&quot;${htmlKacir(konu)}&quot;</strong> ${
          sikayet
            ? 'başlıklı e-posta müşteri tarafından <strong>spam olarak işaretlendi</strong>. Bu adrese artık hiçbir e-posta gönderilmiyor.'
            : 'başlıklı e-posta müşterinin adresinden <strong>kalıcı olarak geri döndü</strong>; adres büyük ihtimalle yanlış yazılmış ya da kapalı. Bu adrese sonraki hiçbir e-posta (kargo bildirimi dahil) ulaşmayacak.'
        }`
      )}
      ${musteriSatiri(order)}
      ${paragraf(
        sikayet
          ? 'Müşteri açıkça istemedikçe engeli kaldırmayın.'
          : 'Müşteriyi arayıp doğru e-posta adresini alın, panelde siparişin içinden düzeltin; ulaşmayan e-postalar yeni adrese kendiliğinden yeniden gider.'
      )}
      ${dugme('Siparişi aç', panelSiparisi(order))}`
    ),
  }
}

/** Yöneticiye: iptal/iade talebi (Faz 15). */
export function adminOrderRequestEmail(
  order: Pick<SiparisSatiri, 'order_number' | 'total' | 'metadata'>,
  tur: 'cancel' | 'return',
  mesaj?: string | null
) {
  const baslik = tur === 'cancel' ? 'İptal talebi' : 'İade talebi'
  const havale = havaleMi(order)
  const para = havale
    ? 'Sipariş havale/EFT ile ödendi: tutarı müşterinin ödeme yaptığı hesaba bankadan sizin göndermeniz, sonra panelde işaretlemeniz gerekir.'
    : 'Kartla ödendiyse para karta otomatik geri verilir.'
  return {
    subject: `${baslik} — ${order.order_number}`,
    html: kabuk(
      baslik,
      `${numaraKutusu(order.order_number)}
      ${paragraf(
        `Müşteri <strong>${tur === 'cancel' ? 'iptal' : 'iade'} talebi</strong> oluşturdu. Tutar: <strong style="color: #2A1E1E;">${formatPrice(order.total)}</strong>`
      )}
      ${mesaj ? paragraf(`Müşteri mesajı: ${htmlKacir(mesaj)}`) : ''}
      <p style="${KUCUK_YAZI}">${
        tur === 'cancel'
          ? `Onayladığınızda sipariş iptal edilir ve stok geri eklenir. ${para}`
          : `Ürün size ulaşıp panelde teslim alındı işaretlendikten sonra para iadesi yapılır. ${para}`
      }</p>
      ${dugme('Talebi incele', `${PANEL}/siparisler?tab=talepler`)}`
    ),
  }
}

/** Yöneticiye: yeni yorum (Faz 15). */
export function adminNewReviewEmail(params: {
  urun: string
  puan: number
  govde: string
  yazar?: string | null
  /** Bu e-postayla bu ürünün teslim alındığı bulundu mu? */
  dogrulandi: boolean
}) {
  return {
    subject: `Yeni yorum (${params.puan}/5) — ${params.urun}`,
    html: kabuk(
      'Yeni ürün yorumu',
      `${paragraf(
        `<strong style="color: #2A1E1E;">${htmlKacir(params.urun)}</strong> · ${params.puan}/5${params.yazar ? ` · ${htmlKacir(params.yazar)}` : ''}`
      )}
      ${kutu(`<p style="margin: 0; font-size: 14px; line-height: 1.7;">${htmlKacir(params.govde)}</p>`)}
      <p style="${KUCUK_YAZI}">${
        params.dogrulandi
          ? 'Satın alım doğrulandı. Yorum onaylanana kadar sitede görünmez.'
          : 'Bu e-postayla teslim edilmiş bir sipariş bulunamadı. Satın alımı doğrulanmayan yorum yayınlanamaz.'
      }</p>
      ${dugme('Yorumları aç', `${PANEL}/yorumlar`)}`
    ),
  }
}

/**
 * Değerlendirmesi yayınlanmayan müşteriye (22 Ara 2026). Yönetmelik, yayınlanmayan
 * değerlendirmenin sahibine haber verilmesini istiyor; panelde "Sil" derken
 * gerekçe yazılırsa gider. İndirim ya da ürün önerisi yazılmaz.
 */
export function yorumYayinlanmadiEmail(params: { ad: string; urun: string; gerekce: string }) {
  return {
    subject: 'Değerlendirmenizi yayınlayamadık',
    html: kabuk(
      'Değerlendirmeniz hakkında',
      `${paragraf(`Merhaba${params.ad ? ` ${htmlKacir(params.ad)}` : ''},`)}
      ${paragraf(`${htmlKacir(params.urun)} için yazdığınız değerlendirmeyi yayınlayamadık.`)}
      ${kutu(`<p style="margin: 0; font-size: 14px; line-height: 1.7;">Neden: ${htmlKacir(params.gerekce)}</p>`)}
      ${paragraf('Metni düzeltip ürünün sayfasından yeniden gönderebilirsiniz.')}`
    ),
  }
}

/** Mağazanın haber alması gereken kargo durumları ve yapılacak iş (22 Ara 2026). */
export const KARGO_SORUNLARI: Partial<Record<KargoDurumu, string>> = {
  teslim_edilemedi:
    'Kargo paketi teslim edemedi. Müşteriyi arayıp adresi ve uygun günü doğrulayın, sonra kargo firmasına yeniden dağıtım verin; alınmayan paket mağazaya geri döner.',
  iade_surecinde:
    'Paket mağazaya geri dönüyor. Müşteriyi arayıp yeniden gönderim mi yoksa iptal mi istediğini öğrenin.',
  kayip:
    'Kargo firması paketi kayıp olarak işaretledi. Firmaya kayıp başvurusu açın ve müşteriyi arayın; yeni ürün gönderimi ya da para iadesi gerekir.',
}

/**
 * Yöneticiye: pakette sorun var (22 Ara 2026).
 *
 * KUSUR: teslim edilemeyen, geri dönen ya da kaybolan pakette hiç kimseye
 * haber gitmiyor, sipariş "Kargoda" kalıyordu; takip sayfası ise müşteriye
 * "sizinle iletişime geçiyoruz" diyordu.
 */
export function adminKargoSorunuEmail(
  order: SiparisSatiri,
  gonderi: { durum: KargoDurumu; firma: string | null; takipKodu: string | null }
) {
  const durum = DURUM_ETIKETLERI[gonderi.durum]
  return {
    subject: `Kargo sorunu: ${durum.toLocaleLowerCase('tr-TR')} — ${order.order_number}`,
    html: kabuk(
      `Kargo sorunu: ${durum.toLocaleLowerCase('tr-TR')}`,
      `${numaraKutusu(order.order_number)}
      ${paragraf(KARGO_SORUNLARI[gonderi.durum] ?? durum)}
      ${musteriSatiri(order)}
      ${paragraf(`Kargo firması: ${htmlKacir(gonderi.firma || 'bilinmiyor')} · takip kodu: ${htmlKacir(gonderi.takipKodu || 'yok')}`)}
      ${adresBlogu({ shipping_address: order.shipping_address })}
      ${dugme('Siparişi aç', panelSiparisi(order))}`
    ),
  }
}

/**
 * Yöneticiye: kritik hata uyarısı (Faz 19).
 * Aynı uyarı için saatte bir gönderilir; bastırılan tekrar sayısı yazılır.
 */
export function kritikUyariEmail(params: {
  baslik: string
  mesaj: string
  tip: string
  bastirilan: number
  ilkGorulme: string | null
  detay: Record<string, unknown> | null
}) {
  const tr = (d: string) =>
    new Date(d).toLocaleString('tr-TR', { timeZone: 'Europe/Istanbul', dateStyle: 'medium', timeStyle: 'short' })

  const detaySatirlari = Object.entries(params.detay ?? {})
    .map(
      ([k, v]) =>
        `<tr><td valign="top" style="padding: 4px 12px 4px 0; color: #7A5048; font-size: 12px;">${htmlKacir(k)}</td>
         <td style="padding: 4px 0; font-size: 12px; font-family: monospace;">${htmlKacir(String(v).slice(0, 300))}</td></tr>`
    )
    .join('')

  return {
    subject: `Kritik uyarı: ${params.baslik} — NB Steelora`,
    html: kabuk(
      params.baslik,
      `${uyariKutusu(`<p style="margin: 0; color: #991B1B; font-size: 13px; line-height: 1.7; font-family: monospace;">${htmlKacir(params.mesaj.slice(0, 800))}</p>`)}
      ${
        params.bastirilan > 0
          ? paragraf(
              `Bu hata son bir saatte <strong>${params.bastirilan} kez daha</strong> tekrarlandı${params.ilkGorulme ? ` (ilk görülme ${tr(params.ilkGorulme)})` : ''}.`
            )
          : ''
      }
      ${detaySatirlari ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 16px;">${detaySatirlari}</table>` : ''}
      <p style="${KUCUK_YAZI}">
        Uyarı tipi: <code>${htmlKacir(params.tip)}</code>. Aynı hata için saatte en fazla bir uyarı
        gönderilir. Sağlık durumunu <a href="${SITE}/api/health" style="${BAGLANTI}">/api/health</a>
        adresinden de görebilirsiniz.
      </p>
      ${dugme('Paneli aç', PANEL)}`
    ),
  }
}

function uyariKutusu(icHtml: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 20px;"><tr><td style="background: #FEF2F2; border: 1px solid #FECACA; padding: 16px;">${icHtml}</td></tr></table>`
}

export type SaglikRaporu = {
  gun: string
  ziyaretci: number
  oturum: number
  sayfaGoruntuleme: number
  sepeteEkleme: number
  odemeBaslatma: number
  /** Yalnız ödemesi alınmış ve iade edilmemiş siparişler (lib/analytics/kampanyaRaporu · satisMi). */
  siparis: number
  ciro: number
  /** Dün açılıp ödemesi beklenen havale siparişleri. */
  havaleBekleyen: { adet: number; tutar: number }
  /** Dün yarım kalan kart ödemeleri ve bankaların yanıtları. */
  yarimKart: { adet: number; yanitlar: string[] }
  syncDurum: string
  syncYasiSaat: number | null
  stokKuyrugu: { bekleyen: number; basarisiz: number }
  uyarilar: string[]
}

/** Yöneticiye: günlük sağlık raporu (Faz 19). */
export function saglikRaporuEmail(params: SaglikRaporu) {
  const satir = (ad: string, deger: string | number) =>
    `<tr>
      <td style="padding: 8px 0; border-bottom: 1px solid #F0E4DE; color: #7A5048; font-size: 13px;">${ad}</td>
      <td align="right" style="padding: 8px 0; border-bottom: 1px solid #F0E4DE; font-size: 13px; font-weight: 600;">${htmlKacir(deger)}</td>
    </tr>`

  const n = params.uyarilar.length

  return {
    subject: `Günlük rapor · ${params.gun} · ${n > 0 ? `${n} uyarı` : 'sorun yok'} — NB Steelora`,
    html: kabuk(
      `Günlük rapor · ${params.gun}`,
      `${
        n > 0
          ? uyariKutusu(`<p style="margin: 0 0 8px; color: #991B1B; font-size: 13px; font-weight: 600;">Dikkat gerektiren ${n} konu:</p>
               <ul style="margin: 0; padding-left: 18px; color: #991B1B; font-size: 13px; line-height: 1.8;">
                 ${params.uyarilar.map((u) => `<li>${htmlKacir(u)}</li>`).join('')}
               </ul>`)
          : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 20px;"><tr><td style="background: #F0FDF4; border: 1px solid #BBF7D0; padding: 14px; color: #166534; font-size: 13px;">Dikkat gerektiren bir durum yok.</td></tr></table>`
      }
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin: 0 0 24px;">
        ${satir('Ziyaretçi', params.ziyaretci)}
        ${satir('Oturum', params.oturum)}
        ${satir('Sayfa görüntüleme', params.sayfaGoruntuleme)}
        ${satir('Sepete ekleme', params.sepeteEkleme)}
        ${satir('Ödeme başlatma', params.odemeBaslatma)}
        ${satir('Satış (ödemesi alınmış)', params.siparis)}
        ${satir('Ciro', formatPrice(params.ciro))}
        ${params.havaleBekleyen.adet > 0 ? satir('Havale bekleyen', `${params.havaleBekleyen.adet} · ${formatPrice(params.havaleBekleyen.tutar)}`) : ''}
        ${params.yarimKart.adet > 0 ? satir('Yarım kalan kart ödemesi', `${params.yarimKart.adet}${params.yarimKart.yanitlar.length ? ` · ${params.yarimKart.yanitlar.join(', ')}` : ''}`) : ''}
        ${satir('Senkron', `${params.syncDurum}${params.syncYasiSaat != null ? ` · ${params.syncYasiSaat} sa önce` : ''}`)}
        ${satir('Stok kuyruğu', `${params.stokKuyrugu.bekleyen} bekleyen · ${params.stokKuyrugu.basarisiz} başarısız`)}
      </table>
      ${dugme('Paneli aç', PANEL)}`,
      { onMetin: n > 0 ? params.uyarilar[0] : `${params.siparis} satış, ${formatPrice(params.ciro)}` }
    ),
  }
}
