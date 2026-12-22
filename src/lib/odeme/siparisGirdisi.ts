import { NextResponse, after } from 'next/server'
import { metinAlani } from '@/lib/guvenlik/girdi'
import { hizSiniri, istekKimligi } from '@/lib/guvenlik/hizSiniri'
import { kritikUyari } from '@/lib/izleme/uyari'
import type { DogrulanmisSepet } from '@/lib/campaigns/sepetDogrula'
import { ALAN_HATALARI, acikAdres, adSoyad, cepTelefonu, epostaAdresi, vergiNumarasi } from './dogrulama'

/**
 * İki sipariş ucunun (kart ve havale/EFT) ORTAK kapısı (22 Ara 2026).
 *
 * Girdi denetimi, sepet ve tutar redleri iki uçta ayrı ayrı yazılıydı ve
 * birbirinden ayrılmıştı; ikisi de "1234" telefonu ve tek harflik adresi kabul
 * ediyor, stoğu hiç karşılaştırmıyordu. Kural ve cümle artık tek yerde.
 */

export type SiparisGirdisi = {
  eposta: string
  /** orders.shipping_address olarak aynen saklanır. */
  adres: { full_name: string; phone: string; city: string; district: string; address: string }
  fatura: { firma: string; vergiDairesi: string; vergiNo: string } | null
  hediyeNotu: string | null
  /** Aynı siparişin ikinci kez açılmaması için tarayıcının ürettiği numara. */
  istekNo: string | null
  /** Ekranda gösterilen tutar; gelmediyse null. */
  beklenenToplam: number | null
}

/**
 * Gövdeyi okur ve doğrular. Üyenin e-postası oturumdan gelir (istemci kimlik
 * iddia edemez); misafirde formdaki adres küçük harfle saklanır ki kargo
 * takibinde ve ilk sipariş denetiminde eşleşsin.
 */
export function siparisGirdisi(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any,
  oturumEpostasi: string | null
): { hata: string } | { girdi: SiparisGirdisi } {
  // Mesafeli Sözleşmeler Yönetmeliği m.5/m.6 (Faz 19): ön bilgilendirme ve
  // sözleşme onayı sipariş ÖNCESİNDE verilir, ispat yükü satıcıdadır. Kutu
  // atlanarak da istek atılabildiği için burada da aranır, siparişe damgalanır.
  if (body?.sozlesmeOnay !== true) {
    return { hata: 'Ön bilgilendirme formunu ve mesafeli satış sözleşmesini onaylamanız gerekiyor.' }
  }

  const alici = body?.buyer ?? {}
  const eposta = oturumEpostasi ? oturumEpostasi.trim().toLowerCase() : epostaAdresi(alici.email)
  if (!eposta) return { hata: ALAN_HATALARI.email }

  const ad = adSoyad(
    metinAlani(alici.adSoyad ?? [alici.firstName, alici.lastName].filter(Boolean).join(' '), 100)
  )
  if (!ad) return { hata: ALAN_HATALARI.adSoyad }
  const telefon = cepTelefonu(alici.phone)
  if (!telefon) return { hata: ALAN_HATALARI.phone }

  const a = body?.shippingAddress ?? {}
  const il = metinAlani(a.city, 50)
  const ilce = metinAlani(a.district, 50)
  if (!il) return { hata: ALAN_HATALARI.city }
  if (!ilce) return { hata: ALAN_HATALARI.district }
  const adres = acikAdres(metinAlani(a.address, 500))
  if (!adres) return { hata: ALAN_HATALARI.address }

  // Kurumsal fatura (Faz 28) yalnız isteyene. Eksik ya da hatalı bilgi sessizce
  // atılmaz: müşteri şirketine fatura beklerken adına kesilmiş fatura alırdı.
  let fatura: SiparisGirdisi['fatura'] = null
  if (body?.fatura) {
    const firma = metinAlani(body.fatura.firma, 150)
    const vergiDairesi = metinAlani(body.fatura.vergiDairesi, 80)
    const vergiNo = vergiNumarasi(body.fatura.vergiNo)
    if (!firma) return { hata: ALAN_HATALARI.firma }
    if (!vergiDairesi) return { hata: ALAN_HATALARI.vergiDairesi }
    if (!vergiNo) return { hata: ALAN_HATALARI.vergiNo }
    fatura = { firma, vergiDairesi, vergiNo }
  }

  const beklenen = Number(body?.beklenenToplam)
  return {
    girdi: {
      eposta,
      adres: { full_name: ad, phone: telefon, city: il, district: ilce, address: adres },
      fatura,
      hediyeNotu: metinAlani(body?.giftNote, 300) || null,
      istekNo: /^[0-9a-f]{32}$/.test(String(body?.istekNo ?? '')) ? body.istekNo : null,
      beklenenToplam: Number.isFinite(beklenen) && beklenen > 0 ? beklenen : null,
    },
  }
}

export type SiparisReddi = { durum: number; code: string; hata: string; toplam?: number }

/**
 * Sepet, müşterinin ekranda gördüğü sepet mi? Değilse sipariş açılmaz: ekran
 * özeti yeniler (hooks/useOtomatikIndirim), müşteri güncel tutarı görüp yeniden
 * onaylar.
 */
export function sepetReddi(s: DogrulanmisSepet): SiparisReddi | null {
  if (s.gecersizler.length > 0) {
    return {
      durum: 409,
      code: 'URUN_YOK',
      hata: 'Sepetinizdeki bir ürün artık satışta değil; sepetinizden çıkarıldı. Güncel tutarı kontrol edip yeniden onaylayın.',
    }
  }
  if (s.kalemler.length === 0) return { durum: 400, code: 'SEPET_BOS', hata: 'Sepetiniz boş görünüyor.' }
  const y = s.stokYetersiz[0]
  if (y) {
    return {
      durum: 409,
      code: 'STOK_YETERSIZ',
      hata:
        y.stok > 0
          ? `${y.ad ?? 'Sepetinizdeki bir ürün'}: stokta ${y.stok} adet var, adet güncellendi. Tutarı kontrol edip yeniden onaylayın.`
          : `${y.ad ?? 'Sepetinizdeki bir ürün'} stokta kalmadı; sepetinizden çıkarıldı. Tutarı kontrol edip yeniden onaylayın.`,
    }
  }
  if (s.fiyatFarklari.length > 0) {
    // Fiyat değişmiş olabilir (senkron) ya da istek kurcalanmış olabilir; iki
    // durumda da güncel tutar gösterilmeden sipariş açılmaz.
    return {
      durum: 409,
      code: 'FIYAT_DEGISTI',
      hata: 'Sepetinizdeki bir ürünün fiyatı güncellendi. Güncel tutarı kontrol edip yeniden onaylayın.',
    }
  }
  return null
}

/**
 * Ekranda gösterilen tutar ile siparişe yazılacak tutar ayrışamaz: sayfa
 * açıkken bir indirim başlamış ya da bitmiş olabilir. `toplam` yanıtta gider;
 * ekran onu gösterip ikinci onayda onu yollar (müşteri kilitlenmez).
 */
export function tutarReddi(beklenen: number | null, toplam: number): SiparisReddi | null {
  if (beklenen === null || Math.abs(beklenen - toplam) <= 0.009) return null
  return {
    durum: 409,
    code: 'TUTAR_DEGISTI',
    hata: `Sepet tutarı güncellendi (${toplam.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} TL). Lütfen kontrol edip tekrar onaylayın.`,
    toplam,
  }
}

/**
 * Siparişi açmadan döner. Aynı kişi 10 dakika içinde ikinci kez geri çevrilirse
 * bize haber gider: 11–21 Aralık'ta üyeler hiç sipariş veremiyordu ve bunun
 * tek izi "ödemeye başladı ama almadı" idi.
 */
export function siparisReddet(request: Request, uc: string, red: SiparisReddi) {
  const kimlik = istekKimligi(request)
  after(async () => {
    const { gecer } = await hizSiniri(`odeme-red:${kimlik}`, 1, 600)
    if (gecer) return
    await kritikUyari({
      tip: 'odeme_baslatma',
      baslik: 'Müşteri siparişini tamamlayamıyor',
      mesaj: `Sunucu siparişi iki kez açmadı: ${red.code}`,
      detay: { uc, kod: red.code },
    })
  })
  return NextResponse.json(
    { error: red.hata, code: red.code, ...(red.toplam === undefined ? {} : { toplam: red.toplam }) },
    { status: red.durum }
  )
}
