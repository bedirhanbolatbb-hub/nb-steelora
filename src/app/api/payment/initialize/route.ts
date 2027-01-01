import { NextResponse } from 'next/server'
import { denemeIsareti } from '@/lib/analytics/kendiTrafik'
import { oturumKimligi } from '@/lib/auth/oturumKimligi'
import { cokFazlaIstek, hizSiniri, istekKimligi } from '@/lib/guvenlik/hizSiniri'
import { kartOdemesiKimligi, kurusa, odemeOturumuAc, ortakOdemeSayfasi } from '@/lib/tosla/client'
import type { KartIzi } from '@/lib/tosla/kartOdemesi'
import { createServiceClient } from '@/lib/supabase/service'
import { sozlesmeOnayiDamgasi } from '@/lib/legal/sozlesme'
import { kritikUyari } from '@/lib/izleme/uyari'
import { sepetOzetiHesapla, musteriDurumu } from '@/lib/campaigns/sepetOzeti'
import { sepetiDogrula } from '@/lib/campaigns/sepetDogrula'
import { sepetReddi, siparisGirdisi, siparisReddet, tutarReddi } from '@/lib/odeme/siparisGirdisi'
import { shippingCostFor } from '@/lib/shipping'

const UC = '/api/payment/initialize'

/** Tosla'nın dönüşü buraya gelir (bkz. api/payment/tosla-donus). */
function donusAdresi(): string {
  const taban = (process.env.NEXT_PUBLIC_SITE_URL || 'https://www.nbsteelora.com')
    .replace('://nbsteelora.com', '://www.nbsteelora.com')
    .replace(/\/+$/, '')
  return `${taban}/api/payment/tosla-donus`
}

export async function POST(request: Request) {
  // Faz 27: kalıcı hız sınırı (bkz. lib/guvenlik/hizSiniri.ts).
  const _sinir = await hizSiniri(`odeme:${istekKimligi(request)}`, 10, 3600)
  if (!_sinir.gecer) return cokFazlaIstek(_sinir.bekleSaniye)

  // 12 Kas 2026 · KART ÖDEMESİ TOSLA İŞİM ÜZERİNDEN. Kimlik (Vercel ortam
  // değişkenleri) tam VE TOSLA_ODEME_ACIK=evet değilse kart kapalıdır;
  // müşteri havale/EFT ile öder. 7 Kas'ta kapatılan iyzico (eski firmanın
  // üye işyeri) bir daha kullanılmaz.
  const kimlik = kartOdemesiKimligi()
  if (!kimlik) {
    return NextResponse.json(
      {
        error: 'Kartla ödeme şu an kapalı. Havale/EFT ile ödeyebilirsiniz.',
        code: 'KART_KAPALI',
      },
      { status: 503 }
    )
  }

  try {
    const body = await request.json()
    // ── Faz 27 · kimlik SUNUCUDAN çözülür ───────────────────────────────
    // `userId` ve `buyer.email` istek gövdesinden geliyordu ve hiç
    // doğrulanmıyordu: başka bir kullanıcının kimliğiyle sipariş açılabiliyor,
    // rastgele kimlik yazan misafir "yalnız üyelere" kampanyasını
    // alabiliyordu. Sepet özetiyle AYNI yol (lib/auth/oturumKimligi).
    const oturum = await oturumKimligi()
    // Kart bilgisi bu uca HİÇ gelmez: müşteri kartını Tosla'nın sayfasında girer.
    const okunan = siparisGirdisi(body, oturum.eposta)
    if ('hata' in okunan) return NextResponse.json({ error: okunan.hata }, { status: 400 })
    const { girdi } = okunan
    const { items, discountCode } = body

    // NBS-<13 hane> = 17 karakter; Tosla sipariş numarası ≤ 20 (ölçüldü, 12 Kas).
    const orderNumber = `NBS-${Date.now()}`

    // ── Sepet SUNUCUDA doğrulanır (Faz 17) ────────────────────────────────
    // İstemciden yalnız "hangi üründen kaç adet" kabul edilir; fiyat, stok,
    // kategori ve koleksiyon veritabanından okunur. İstemcinin gördüğü fiyat
    // yalnız karşılaştırma içindir: farklıysa sipariş açılmaz.
    const serviceClient = createServiceClient()
    const dogrulanmis = await sepetiDogrula(serviceClient, items)
    const sepetKarari = sepetReddi(dogrulanmis)
    if (sepetKarari) return siparisReddet(request, UC, sepetKarari)

    const subtotal = dogrulanmis.araToplam

    // ── İndirim: sepet/ödeme ekranıyla AYNI motordan (Faz 17) ─────────────
    // Kampanya seçimi, kapsam, tavan ve toplam tek yerde hesaplanır; ekranda
    // görünen tutar ile karttan çekilen tutar yapısal olarak ayrışamaz.
    const musteri = await musteriDurumu(serviceClient, { userId: oturum.userId, eposta: girdi.eposta })
    const { ozet, kodHatasi, kisiselKuponId } = await sepetOzetiHesapla(serviceClient, {
      items,
      kod: discountCode ? String(discountCode) : null,
      musteriEpostasi: girdi.eposta,
      musteri,
    })
    // Kod çalışmadıysa bu tek başına ret sebebi değildir: müşteri indirimsiz
    // tutarı görüp onayladı (beklenenToplam). Tutar ayrışırsa aşağıda 409 döner.
    if (discountCode && kodHatasi && girdi.beklenenToplam === null) {
      return NextResponse.json({ error: `İndirim kodu uygulanamadı: ${kodHatasi}` }, { status: 400 })
    }

    const uygulananKampanyaId = ozet.uygulananlar[0]?.kampanyaId ?? null
    const discountTotal = Math.min(ozet.indirimToplami, subtotal)
    const indirimliAraToplam = Math.round((subtotal - discountTotal) * 100) / 100
    // Kargo koşulsuz ücretsiz (lib/shipping tek kaynağı) — kampanya bayrağı da
    // aynı sonucu verir, hesap tek yerden okunur.
    const shippingCost = shippingCostFor(indirimliAraToplam)
    const total = Math.round((indirimliAraToplam + shippingCost) * 100) / 100

    const tutarKarari = tutarReddi(girdi.beklenenToplam, total)
    if (tutarKarari) return siparisReddet(request, UC, tutarKarari)

    // Siparişe yazılan fiyatlar da doğrulanmış (DB) fiyatlardır.
    const orderItems = dogrulanmis.kalemler.map((k) => ({
      productId: k.productId,
      name: k.ad ?? 'Ürün',
      quantity: k.adet,
      price: k.fiyat,
      category: k.kategori ?? null,
    }))

    const kartIzi: KartIzi = {
      saglayici: 'tosla',
      ortam: kimlik.ortam,
      durum: 'bekliyor',
      oturum_at: new Date().toISOString(),
    }
    const siparisMetadata = {
      ...(await denemeIsareti(request.headers.get('cookie'))),
      ...(kisiselKuponId ? { kisisel_kupon_id: kisiselKuponId } : {}),
      sozlesme_onayi: sozlesmeOnayiDamgasi(),
      // Faz 28: kurumsal fatura YALNIZ müşteri istediyse saklanır. Yeni
      // sütun açmak yerine metadata: bu veri her siparişte yok ve yalnız
      // fatura düzenlemek için okunuyor.
      ...(girdi.fatura ? { fatura: girdi.fatura } : {}),
      odeme_yontemi: 'kart' as const,
      kart: kartIzi,
    }

    const { error: pendingOrderError } = await serviceClient.from('orders').insert({
      order_number: orderNumber,
      status: 'pending',
      user_id: oturum.userId,
      guest_email: girdi.eposta,
      shipping_address: girdi.adres,
      items: orderItems,
      subtotal,
      shipping_cost: shippingCost,
      // Faz 11: indirim ve uygulanan kampanya siparişe yazılır (eskiden 0/null
      // kalıyordu); hediye notu da artık kayboluyordu, birlikte kaydedilir.
      discount_amount: discountTotal,
      applied_campaign_id: uygulananKampanyaId,
      gift_note: girdi.hediyeNotu,
      // Kişisel kupon kullanıldıysa hangi kupon olduğu metadata'da taşınır;
      // ödeme onaylanınca callback bunu harcar (kupon yalnız gerçekten
      // uygulandığında tüketilir).
      // metadata KOŞULSUZ yazılır: eskiden yalnız kişisel kupon varken
      // ekleniyordu, o yüzden kuponsuz siparişlerde sözleşme onayı da
      // kaybolurdu.
      metadata: siparisMetadata,
      total,
      iyzico_payment_id: null,
    })

    if (pendingOrderError) {
      console.error('PENDING ORDER FAILED', pendingOrderError)
      throw new Error(`PENDING ORDER FAILED: ${pendingOrderError.message}`)
    }
    console.log('PENDING ORDER CREATED')

    // ── Tosla ödeme oturumu ────────────────────────────────────────────
    // Tutar SUNUCUDA hesaplanan `total`; kuruşa çevrilip gider. Tosla
    // sonucu müşterinin tarayıcısıyla dönüş ucuna yollar, karar orada
    // Tosla'ya yeniden sorularak verilir (lib/tosla/kartOdemesi).
    let odemeOturumu: { oturumId: string; islemNo: string | null }
    try {
      odemeOturumu = await odemeOturumuAc(kimlik, {
        siparisNo: orderNumber,
        tutarKurus: kurusa(total),
        // Türkçe harf taşımaz (1 Oca 2027): Tosla'ya giden alanlar içinde harf
        // kodlamasına bağlı olan tek alan buydu, bankaya kadar gidebiliyor.
        aciklama: `NB Steelora ${orderNumber}`,
        donusAdresi: donusAdresi(),
      })
    } catch (e: any) {
      // Oturum açılamadı: sipariş "yarım kalan" olarak işaretlenir, hata
      // aşağıda BB'ye uyarı olarak gider. Müşteriden para alınmadı.
      const kartBasarisiz: KartIzi = {
        ...kartIzi,
        durum: 'basarisiz',
        neden: `oturum açılamadı: ${String(e?.message ?? e).slice(0, 200)}`,
        sonuc_at: new Date().toISOString(),
      }
      await serviceClient
        .from('orders')
        .update({ metadata: { ...siparisMetadata, kart: kartBasarisiz } })
        .eq('order_number', orderNumber)
        .eq('status', 'pending')
      throw e
    }

    // Oturumun işlem numarası destek için saklanır (Tosla sorgusu ödenmiş
    // işlemde bunu 0 döndürüyor — ölçüldü). Yazılamazsa ödeme etkilenmez.
    if (odemeOturumu.islemNo) {
      await serviceClient
        .from('orders')
        .update({ metadata: { ...siparisMetadata, kart: { ...kartIzi, islem_no: odemeOturumu.islemNo } } })
        .eq('order_number', orderNumber)
        .eq('status', 'pending')
        .eq('metadata->kart->>durum', 'bekliyor')
    }

    return NextResponse.json({
      success: true,
      // Müşteri bu adrese gider; kartı Tosla'nın sayfasında girer.
      yonlendir: ortakOdemeSayfasi(kimlik, odemeOturumu.oturumId),
      orderNumber,
    })
  } catch (error: any) {
    console.error('Payment init error:', error)
    // Ödeme başlatma çökmesi sessiz kalmamalı: müşteri ödeyemiyor demektir.
    await kritikUyari({
      tip: 'odeme_baslatma',
      baslik: 'Ödeme başlatılamıyor',
      mesaj: error?.message ?? 'bilinmeyen hata',
      detay: { uc: UC },
    })
    // Ham hata metni istemciye SIZDIRILMAZ: Postgres mesajları tablo ve sütun
    // adlarını açık ediyordu. Ayrıntı log'a ve uyarı mailine gidiyor.
    return NextResponse.json(
      { error: 'Ödeme başlatılamadı. Lütfen birkaç dakika sonra tekrar deneyin.' },
      { status: 500 }
    )
  }
}
