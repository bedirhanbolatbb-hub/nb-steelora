import { tahminiTeslim, tahminiTeslimEtiketi } from '@/lib/shipping'
import { BANKA_YANSIMA_LABEL, GERI_ODEME_GUN } from '@/lib/legal/sozlesme'
import type { KargoDurumu } from '@/lib/shipping/providers/types'
import { havaleGecikmeGunu, sonOdemeGunu } from './havaleTakibi'
import { havaleMi, odemeZamani, type SiparisSatiri } from './siparisTipi'

/**
 * Müşteriye söylenen sipariş durumu — kargo takip sayfası ve Hesabım aynı
 * cümleyi kullanır (22 Ara 2026).
 *
 * KUSUR: gönderi kaydı olmayan HER siparişe "Siparişiniz hazırlanıyor"
 * deniyordu: ödenmemiş havaleye, reddedilen karta, iptal edilmiş ve teslim
 * edilmiş siparişe de. Cümle artık siparişin gerçek durumundan üretilir.
 *
 * Saf: veritabanı okumaz, tarayıcıda da çalışır.
 */
export type TakipDurumu = {
  baslik: string
  mesaj: string | null
  /** Paketin adımları gösterilsin mi (yalnız ödemesi alınmış ve süren siparişte). */
  cizelge: boolean
  /** Müşterinin yapacağı tek iş varsa. */
  eylem: 'odeme-bilgileri' | 'odeme-kontrol' | 'bize-yazin' | null
  /** Hazırlanan siparişte, ödemenin alındığı günden: "28–31 Aralık". Süresi geçtiyse yok. */
  tahminiTeslim?: string | null
}

/** Ödenmemiş siparişte iptal edilen paranın akıbeti — yöntem ve duruma göre tek cümle. */
function iptalCumlesi(o: SiparisSatiri): string {
  const havale = havaleMi(o)
  const iade = Boolean(o.payment_refunded_at)
  const odendi = havale
    ? Boolean(o.metadata?.havale?.odeme_onaylandi)
    : Boolean(o.iyzico_payment_id) || o.metadata?.kart?.durum === 'odendi'
  if (!odendi && !iade) return 'Ödeme alınmadığı için iade işlemi gerekmedi.'
  if (havale) {
    return iade
      ? 'Ödemeniz, havale/EFT yaptığınız hesaba gönderildi.'
      : `Ödemeniz en geç ${GERI_ODEME_GUN} gün içinde havale/EFT yaptığınız hesaba gönderilecek.`
  }
  return iade
    ? `Ödemeniz kartınıza iade edildi. Kartınıza yansıması bankanıza göre ${BANKA_YANSIMA_LABEL} sürebilir.`
    : 'Ödemenizin iadesi işleme alındı.'
}

function bekleyenOdeme(o: SiparisSatiri, simdi: Date): TakipDurumu {
  if (havaleMi(o)) {
    const gun = sonOdemeGunu(o)
    return {
      baslik: 'Ödemeniz bekleniyor',
      mesaj:
        havaleGecikmeGunu(o, simdi) > 0
          ? 'Havale/EFT henüz hesabımıza ulaşmadı. Ödemeyi yaptıysanız bize yazın; siparişinizi hemen kontrol edelim.'
          : `Havale/EFT hesabımıza geçince siparişinizi onaylayıp hazırlarız.${gun ? ` Ödemenizi ${gun} gününe kadar yapmanızı rica ederiz.` : ''}`,
      cizelge: false,
      eylem: 'odeme-bilgileri',
    }
  }
  const kartDurumu = String(o.metadata?.kart?.durum)
  // Ödeyip sekmeyi kapatan da, kart girmeden geri dönen de böyle görünür; sonucu
  // süpürge öğrenir (en geç altı saat, lib/odeme/kartSupurgesi). Vazgeçen müşteriye
  // "yeni bir ödeme yapmayın" denmez.
  if (kartDurumu === 'bekliyor') {
    return {
      baslik: 'Ödeme sonucu bekleniyor',
      mesaj:
        'Kartla ödemeyi tamamladıysanız siparişiniz birkaç saat içinde onaylanır ve size e-posta göndeririz; yeniden ödemeyin. Ödeme sayfasından çıktıysanız sepetinizden yeniden sipariş verebilirsiniz.',
      cizelge: false,
      eylem: 'odeme-kontrol',
    }
  }
  if (kartDurumu === 'inceleme') {
    return {
      baslik: 'Ödemeniz kontrol ediliyor',
      mesaj: 'Ödemenizin sonucunu bankadan henüz kesin olarak alamadık. Sonuç gelmeden yeni bir ödeme yapmayın.',
      cizelge: false,
      eylem: 'odeme-kontrol',
    }
  }
  return {
    baslik: 'Ödeme tamamlanmadı',
    mesaj: 'Bu siparişin ödemesi tamamlanmadı; kartınızdan çekim yapılmadı.',
    cizelge: false,
    eylem: null,
  }
}

/** Paketin takıldığı durumlar: ne oldu, müşteri ne yapabilir. */
const PAKET_SORUNU: Partial<Record<KargoDurumu, { baslik: string; mesaj: string }>> = {
  teslim_edilemedi: {
    baslik: 'Paketiniz teslim edilemedi',
    mesaj: 'Kargo firması paketinizi teslim edemedi. Uygun olduğunuz günü bize yazın; yeniden dağıtımı kargo firmasından biz isteriz.',
  },
  iade_surecinde: {
    baslik: 'Paketiniz bize geri dönüyor',
    mesaj: 'Yeniden gönderim ya da iptal için bize yazın.',
  },
  kayip: {
    baslik: 'Paketiniz kayıp görünüyor',
    mesaj: 'Kargo firması paketinizi kayıp olarak bildirdi. Firmaya başvuruyu biz yaparız; yeni gönderim ya da para iadesi için bize yazın.',
  },
}

export function takipDurumu(
  o: SiparisSatiri,
  /** Siparişin AÇIK gönderisinin durumu; gönderi yoksa ya da iptal edildiyse null. */
  paket: KargoDurumu | null = null,
  simdi: Date = new Date()
): TakipDurumu {
  const durum = String(o.status)

  if (durum === 'cancelled') {
    return { baslik: 'Bu sipariş iptal edildi', mesaj: iptalCumlesi(o), cizelge: false, eylem: null }
  }
  if (durum === 'pending') return bekleyenOdeme(o, simdi)

  if (durum === 'delivered') {
    return {
      baslik: 'Siparişiniz teslim edildi',
      mesaj: o.payment_refunded_at ? 'İadeniz tamamlandı; ödemeniz geri gönderildi.' : null,
      cizelge: !o.payment_refunded_at,
      eylem: null,
    }
  }

  const sorun = paket ? PAKET_SORUNU[paket] : undefined
  if (sorun) return { ...sorun, cizelge: false, eylem: 'bize-yazin' }

  if (paket === 'dagitimda') {
    return { baslik: 'Paketiniz dağıtımda', mesaj: null, cizelge: true, eylem: null }
  }
  if (durum === 'shipped' || paket === 'yolda' || paket === 'teslim_edildi') {
    return { baslik: 'Siparişiniz kargoda', mesaj: null, cizelge: true, eylem: null }
  }

  // Ödendi / hazırlanıyor.
  const odeme = odemeZamani(o)
  const tahmin = odeme && tahminiTeslim(odeme).enGec.getTime() >= simdi.getTime() ? tahminiTeslimEtiketi(odeme) : null
  return {
    baslik: 'Siparişiniz hazırlanıyor',
    mesaj: `${tahmin ? `Tahmini teslim: ${tahmin}. ` : ''}Kargoya verildiğinde takip bilgisi burada görünür, size de e-posta gelir.`,
    cizelge: true,
    eylem: null,
    tahminiTeslim: tahmin,
  }
}

/** Çizelgede gelinen adım: 0 hazırlanıyor · 1 kargoda · 2 dağıtımda · 3 teslim edildi. */
export function takipAdimi(o: Pick<SiparisSatiri, 'status'>, paket: KargoDurumu | null = null): number {
  if (o.status === 'delivered' || paket === 'teslim_edildi') return 3
  if (paket === 'dagitimda') return 2
  return o.status === 'shipped' || paket === 'yolda' ? 1 : 0
}
