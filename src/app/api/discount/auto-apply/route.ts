import { NextResponse } from 'next/server'
import { cokFazlaIstek, hizSiniri, istekKimligi } from '@/lib/guvenlik/hizSiniri'
import { oturumKimligi } from '@/lib/auth/oturumKimligi'
import { createServiceClient } from '@/lib/supabase/service'
import { sepetOzetiHesapla, musteriDurumu } from '@/lib/campaigns/sepetOzeti'
import { ilkSiparisDuyurusu } from '@/lib/campaigns/ilkSiparisKuponu'
import { havaleAyariOku } from '@/lib/odeme/havaleAyari'
import { havaleIndirimiHesapla } from '@/lib/odeme/havale'
import { kartOdemesiAcikMi } from '@/lib/tosla/client'

export const dynamic = 'force-dynamic'

/**
 * Sepet özetinin tek ucu (Faz 17'de yeniden yazıldı).
 *
 * Eskiden istemci sepet tutarını ve fiyat listesini kendisi gönderiyor, kampanya
 * seçimini de kendi kodunda tekrarlıyordu; ödeme ekranı `quantity` bilgisini hiç
 * taşımadığı için X al Y öde gibi kampanyalarda ekran ile tahsilat ayrışıyordu.
 * Artık istemciden yalnız "hangi üründen kaç adet" ve varsa kupon kodu gelir;
 * fiyat, kampanya seçimi, tavan ve toplam sunucuda hesaplanır.
 */
export async function POST(request: Request) {
  // Faz 27: kalıcı hız sınırı (bkz. lib/guvenlik/hizSiniri.ts).
  const _sinir = await hizSiniri(`sepet-ozeti:${istekKimligi(request)}`, 300, 3600)
  if (!_sinir.gecer) return cokFazlaIstek(_sinir.bekleSaniye)

  const body = await request.json().catch(() => null)
  const items = Array.isArray(body?.items) ? body.items : []
  const kod = typeof body?.kod === 'string' ? body.kod : null

  if (items.length === 0) {
    return NextResponse.json({
      ozet: {
        araToplam: 0,
        uygulananlar: [],
        indirimToplami: 0,
        tavanUygulandi: false,
        tavanTutari: 0,
        ucretsizKargo: false,
        yaklasanlar: [],
        toplam: 0,
      },
      kodHatasi: null,
      uyeTeklifi: null,
      ilkSiparisMetni: (await ilkSiparisDuyurusu())?.sepet ?? null,
      kartAcik: kartOdemesiAcikMi(),
    })
  }

  const supabase = createServiceClient()
  // 22 Ara 2026: üyelik OTURUMDAN çözülür — kart ve havale uçlarıyla aynı yol.
  // Eskiden gövdedeki `userId` bekleniyordu ama hiçbir ekran göndermiyordu:
  // "yalnız üyelere" kampanyası başlayınca ekran tam fiyatı gösterdi, ödeme
  // uçları indirimli tutarı hesapladı ve üyenin her denemesi 409 ile döndü.
  // Gövdeden kimlik okunmaz: istemci üyelik iddia edemez.
  const oturum = await oturumKimligi()
  const eposta = oturum.eposta ?? (typeof body?.eposta === 'string' ? body.eposta.trim() : null)
  const musteri = await musteriDurumu(supabase, { userId: oturum.userId, eposta })

  const { ozet, kodHatasi, kuponDurumu, kalemler, gecersizler, uyeTeklifi } = await sepetOzetiHesapla(supabase, {
    items,
    kod,
    // Kişiye özel kuponun sahiplik kontrolü için: kupon yalnız kendi
    // adresinde çalışır.
    musteriEpostasi: eposta,
    musteri,
  })
  // Kupon kutusunun altında gösterilecek hatırlatma. Otomatik bir vitrin
  // kampanyası varken null döner — müşteriyi daha kötü olan kodu girmeye
  // davet etmemek için (indirimler birleşmiyor, motor en yükseğini uyguluyor).
  const duyuru = await ilkSiparisDuyurusu()

  // Ek havale/EFT indirimi (7 Kas 2026): sipariş ucuyla AYNI fonksiyon —
  // sepette ve ödeme adımında gösterilen tutar ile siparişe yazılan tutar
  // ayrışamaz. Ürün kartında gösterilmez (BB kararı).
  const havale = havaleIndirimiHesapla({
    araToplam: ozet.araToplam,
    kampanyaIndirimi: Math.min(ozet.indirimToplami, ozet.araToplam),
    ayar: await havaleAyariOku(),
    simdi: new Date(),
  })

  return NextResponse.json({
    ozet,
    havale: havale.tutar > 0 ? havale : null,
    kodHatasi,
    // Ekran mesajın TONUNU buradan öğrenir: "daha avantajlı kampanya var"
    // kırmızı basılmamalı, o iyi haber (Faz 25).
    kuponDurumu,
    ilkSiparisMetni: duyuru?.sepet ?? null,
    // Kartla ödeme açık mı (12 Kas 2026): ödeme başlatma ucuyla AYNI karar
    // (lib/tosla/client). Kart açıkken sepet kart tutarını gösterir, havale
    // indirimi ödeme adımında havale seçilince düşer. Yalnız evet/hayır
    // döner; kimlik bilgisinin hiçbir parçası istemciye gitmez.
    kartAcik: kartOdemesiAcikMi(),
    // 21 Kas 2026 · sepet eşitlemesi: tarayıcıdaki sepet kalemlerin GÜNCEL
    // fiyatını ve satışta olmayanları buradan öğrenir (lib/campaigns/
    // sepetEsitleme). Eskiden eklendiği günün fiyatı sepette kalıyor, ödeme ucu
    // "fiyat değişti" deyip her denemeyi reddediyordu.
    // 22 Ara 2026: stok da gider; adet stoktan fazlaysa sepet kendini düzeltir.
    fiyatlar: ((kalemler ?? []) as { productId: string; fiyat: number; stok?: number | null }[]).map((k) => ({
      productId: k.productId,
      fiyat: k.fiyat,
      stok: k.stok ?? null,
    })),
    gecersizler,
    // Misafirin üye olursa ödeyeceği tutar (22 Ara 2026) — yoksa null.
    uyeTeklifi,
  })
}
