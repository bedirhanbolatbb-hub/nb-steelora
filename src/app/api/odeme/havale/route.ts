import { NextResponse, after } from 'next/server'
import { denemeIsareti } from '@/lib/analytics/kendiTrafik'
import { oturumKimligi } from '@/lib/auth/oturumKimligi'
import { cokFazlaIstek, hizSiniri, istekKimligi } from '@/lib/guvenlik/hizSiniri'
import { createServiceClient } from '@/lib/supabase/service'
import { sozlesmeOnayiDamgasi } from '@/lib/legal/sozlesme'
import { kritikUyari } from '@/lib/izleme/uyari'
import { sepetOzetiHesapla, musteriDurumu } from '@/lib/campaigns/sepetOzeti'
import { sepetiDogrula } from '@/lib/campaigns/sepetDogrula'
import { shippingCostFor } from '@/lib/shipping'
import { havaleAyariOku } from '@/lib/odeme/havaleAyari'
import { havaleHazirMi, havaleIndirimiHesapla, ibanBicimle } from '@/lib/odeme/havale'
import { sepetReddi, siparisGirdisi, siparisReddet, tutarReddi } from '@/lib/odeme/siparisGirdisi'
import { odemeBildirimleriniGonder } from '@/lib/odeme/odemeSonrasi'

export const maxDuration = 30

const UC = '/api/odeme/havale'

const kurus = (n: number) => Math.round(n * 100) / 100

/** Ödeme için tanınan süre — müşteri mailinde ve teşekkür sayfasında yazar. */
const ODEME_SURESI_SAAT = 48

/**
 * Havale/EFT ile sipariş oluşturma (7 Kas 2026).
 *
 * Kart ödemesi kapalıyken (bkz. /api/payment/initialize) tek sipariş yolu.
 * Kartlı akışın bütün sunucu kuralları AYNEN uygulanır:
 *  - sepet fiyatı istemciden okunmaz; fiyat DB'den, ayrışmada 409 (Faz 17/22),
 *  - indirim aynı motordan + ek havale indirimi (lib/odeme/havale.ts),
 *  - kimlik oturumdan çözülür (Faz 27), mesafeli satış onayı zorunlu (Faz 19),
 *  - kalıcı hız sınırı.
 * Sipariş 'pending' açılır, metadata.odeme_yontemi='havale'. Stok ve kupon
 * ödeme panelden onaylanınca düşer (odemeSonrasiIsle) — ödenmeyen sipariş
 * stok tutmaz.
 */
export async function POST(request: Request) {
  const _sinir = await hizSiniri(`havale:${istekKimligi(request)}`, 10, 3600)
  if (!_sinir.gecer) return cokFazlaIstek(_sinir.bekleSaniye)

  try {
    const ayar = await havaleAyariOku()
    if (!havaleHazirMi(ayar)) {
      return NextResponse.json(
        {
          error:
            'Havale/EFT ile ödeme kısa süre içinde açılıyor. Dilerseniz ürünlerimizi Trendyol mağazamızdan (NB STEELORA) da alabilirsiniz.',
          code: 'HAVALE_HAZIR_DEGIL',
        },
        { status: 503 }
      )
    }

    const body = await request.json().catch(() => null)
    // Kimlik SUNUCUDAN (Faz 27), sepet özetiyle aynı yol.
    const oturum = await oturumKimligi()
    const okunan = siparisGirdisi(body, oturum.eposta)
    if ('hata' in okunan) return NextResponse.json({ error: okunan.hata }, { status: 400 })
    const { girdi } = okunan
    const items = Array.isArray(body?.items) ? body.items : []
    const discountCode = body?.discountCode

    const serviceClient = createServiceClient()

    // Aynı istek ikinci kez geldiyse (yanıt yolda kaybolmuş, müşteri yeniden
    // basmış) ikinci sipariş açılmaz, ilkinin numarası döner (22 Ara 2026).
    // İptal edilmiş ya da bir günden eski sipariş yerine yenisi açılır.
    const ayniIstek = () =>
      serviceClient
        .from('orders')
        .select('id, order_number')
        .eq('metadata->>istek_no', girdi.istekNo)
        .neq('status', 'cancelled')
        .gte('created_at', new Date(Date.now() - 24 * 3_600_000).toISOString())
        .order('created_at')
        .order('order_number')
        .limit(1)
        .maybeSingle()
    if (girdi.istekNo) {
      const { data: onceki } = await ayniIstek()
      if (onceki) return NextResponse.json({ success: true, orderNumber: onceki.order_number })
    }

    const dogrulanmis = await sepetiDogrula(serviceClient, items)
    const sepetKarari = sepetReddi(dogrulanmis)
    if (sepetKarari) return siparisReddet(request, UC, sepetKarari)

    const subtotal = dogrulanmis.araToplam
    const musteri = await musteriDurumu(serviceClient, { userId: oturum.userId, eposta: girdi.eposta })
    const { ozet, kodHatasi, kisiselKuponId } = await sepetOzetiHesapla(serviceClient, {
      items,
      kod: discountCode ? String(discountCode) : null,
      musteriEpostasi: girdi.eposta,
      musteri,
    })
    // Kod çalışmadıysa bu tek başına ret sebebi değildir (bkz. kart ucu).
    if (discountCode && kodHatasi && girdi.beklenenToplam === null) {
      return NextResponse.json({ error: `İndirim kodu uygulanamadı: ${kodHatasi}` }, { status: 400 })
    }

    const uygulananKampanyaId = ozet.uygulananlar[0]?.kampanyaId ?? null
    const kampanyaIndirimi = Math.min(ozet.indirimToplami, subtotal)
    const havaleInd = havaleIndirimiHesapla({
      araToplam: subtotal,
      kampanyaIndirimi,
      ayar,
      simdi: new Date(),
    })
    const indirimToplami = kurus(kampanyaIndirimi + havaleInd.tutar)
    const indirimliAraToplam = kurus(subtotal - indirimToplami)
    const shippingCost = shippingCostFor(indirimliAraToplam)
    const total = kurus(indirimliAraToplam + shippingCost)

    const tutarKarari = tutarReddi(girdi.beklenenToplam, total)
    if (tutarKarari) return siparisReddet(request, UC, tutarKarari)

    const orderNumber = `NBS-${Date.now()}`
    const simdi = new Date()
    const { data: siparis, error: insertError } = await serviceClient
      .from('orders')
      .insert({
        order_number: orderNumber,
        status: 'pending',
        user_id: oturum.userId,
        guest_email: girdi.eposta,
        shipping_address: girdi.adres,
        items: dogrulanmis.kalemler.map((k) => ({
          productId: k.productId,
          name: k.ad ?? 'Ürün',
          quantity: k.adet,
          price: k.fiyat,
          category: k.kategori ?? null,
        })),
        subtotal,
        shipping_cost: shippingCost,
        discount_amount: indirimToplami,
        applied_campaign_id: uygulananKampanyaId,
        gift_note: girdi.hediyeNotu,
        metadata: {
          ...(await denemeIsareti(request.headers.get('cookie'))),
          ...(kisiselKuponId ? { kisisel_kupon_id: kisiselKuponId } : {}),
          sozlesme_onayi: sozlesmeOnayiDamgasi(),
          ...(girdi.fatura ? { fatura: girdi.fatura } : {}),
          ...(girdi.istekNo ? { istek_no: girdi.istekNo } : {}),
          odeme_yontemi: 'havale',
          havale: {
            banka: ayar.banka,
            alici: ayar.alici,
            iban: ayar.iban,
            iban_bicimli: ibanBicimle(ayar.iban),
            tutar: total,
            kampanya_indirimi: kampanyaIndirimi,
            indirim: havaleInd.tutar > 0 ? { oran: havaleInd.oran, tutar: havaleInd.tutar } : null,
            son_odeme: new Date(simdi.getTime() + ODEME_SURESI_SAAT * 3_600_000).toISOString(),
          },
        },
        total,
        iyzico_payment_id: null,
      })
      .select()
      .single()

    if (insertError || !siparis) {
      throw new Error(`HAVALE ORDER FAILED: ${insertError?.message ?? 'satır yok'}`)
    }

    // İki istek aynı anda işlendiyse baştaki kontrol birbirini göremez: ilk açılan
    // sipariş kalır, öteki e-posta gitmeden silinir.
    if (girdi.istekNo) {
      const { data: ilk } = await ayniIstek()
      if (ilk && ilk.id !== siparis.id) {
        await serviceClient.from('orders').delete().eq('id', siparis.id).eq('status', 'pending')
        return NextResponse.json({ success: true, orderNumber: ilk.order_number })
      }
    }

    // Bildirimler yanıtı bekletmez. Yönetici önce: parayı o kontrol edecek.
    after(() => odemeBildirimleriniGonder(siparis, { yonetici: true }))

    return NextResponse.json({ success: true, orderNumber })
  } catch (error: any) {
    console.error('[havale] sipariş hatası:', error)
    await kritikUyari({
      tip: 'odeme_baslatma',
      baslik: 'Havale siparişi oluşturulamıyor',
      mesaj: error?.message ?? 'bilinmeyen hata',
      detay: { uc: UC },
    })
    return NextResponse.json(
      { error: 'Sipariş oluşturulamadı. Lütfen birkaç dakika sonra tekrar deneyin.' },
      { status: 500 }
    )
  }
}
