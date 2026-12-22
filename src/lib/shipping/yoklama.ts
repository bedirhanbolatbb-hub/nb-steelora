import { createServiceClient } from '@/lib/supabase/service'
import { getProviderBySlug } from '@/lib/shipping/providers'
import { gonderiGuncelle, olayEkle, siparisTakipNoSenkronla } from '@/lib/shipping/shipments'
import { siparisiIlerlet, siparisiKargodanIlerlet, type IlerletmeSonucu } from '@/lib/orders/otomatikDurum'
import { kargoSorunuBildir } from './kargoSorunu'

/**
 * Kargo yoklaması — webhook'un YEDEĞİ (Faz 30).
 *
 * Webhook birincil yoldur ve anlıktır. Ama tek yola bağlı kalmak, bir
 * webhook düşerse siparişin sonsuza kadar "Hazırlanıyor" kalması demek —
 * geçen turda tam olarak bu oldu (kargo fiilen verilmişti, sistemde durum
 * ilerlememişti).
 *
 * GECİKME RİSKİ (Vercel Hobby): dakikalık cron YOK, en sık günde bir kez
 * çalışabiliyoruz. Bu yüzden yoklama dört ayrı tetikleyiciye bağlandı:
 *   1. Gecelik sağlık işi (06:00) — garantili taban.
 *   2. Günlük Trendyol senkronu (09:00) — ikinci tur.
 *   3. Akşam fatura işi (15:10) — gün içinde yola çıkan paket için.
 *   4. Panel sipariş listesi/detayı açıldığında — BB panele baktığı an taze.
 * Webhook çalıştığı sürece bunların hiçbirine ihtiyaç olmaz; çalışmadığında
 * en kötü gecikme BB'nin panele bakmasına kadar, o da olmazsa ertesi sabah.
 *
 * Yalnız AÇIK gönderiler yoklanır: teslim edilmiş ya da iptal edilmiş bir
 * gönderiyi tekrar sormanın anlamı yok (kota ve süre boşa gitmesin).
 */

/** Yoklanmayacak — akışı bitmiş durumlar. */
const KAPALI_DURUMLAR = ['teslim_edildi', 'iptal', 'kayip']

export type YoklamaSonucu = {
  bakilan: number
  guncellenen: number
  ilerleyenSiparis: number
  gonderilenMail: number
  hata: number
  /** Süre dolduğu için bu koşuda sorulamayan gönderi sayısı. */
  kalan: number
  ayrinti: string[]
}

type AcikGonderi = {
  id: string
  order_id: string
  provider: string
  provider_shipment_id: string
  status: string
  tracking_code: string | null
}
const GONDERI_ALANLARI = 'id, order_id, provider, provider_shipment_id, status, tracking_code'

/** Tek gönderiyi sağlayıcıya sorar, değişeni yazar, siparişi ilerletir. */
async function gonderiyiSor(
  g: AcikGonderi,
  not: string
): Promise<{ degisti: boolean; durumHam: string; ilerleme: IlerletmeSonucu } | null> {
  const saglayici = getProviderBySlug(g.provider)
  if (!saglayici?.hazir) return null

  const durum = await saglayici.fetchShipment(g.provider_shipment_id)
  const degisti = durum.durum !== g.status
  const takipKodu = durum.takipKodu ?? g.tracking_code

  await gonderiGuncelle(g.id, {
    status: durum.durum,
    status_raw: durum.durumHam,
    ...(durum.takipKodu ? { tracking_code: durum.takipKodu } : {}),
    ...(durum.firmaAdi ? { carrier_name: durum.firmaAdi, carrier_slug: durum.firmaSlug } : {}),
    ...(durum.fiyat != null ? { price_real: durum.fiyat } : {}),
    // Kargonomi panelinden iptal edilen gönderi "açık" kalıp siparişin
    // iptalini engellemesin (webhook da aynısını yazar).
    ...(durum.durum === 'iptal' ? { cancelled_at: new Date().toISOString() } : {}),
  })
  if (degisti) {
    await olayEkle({
      shipmentId: g.id,
      status: durum.durum,
      statusRaw: durum.durumHam,
      note: not,
      source: 'poll',
    })
    await kargoSorunuBildir(g.order_id, { durum: durum.durum, firma: durum.firmaAdi, takipKodu })
  }
  if (durum.takipKodu) await siparisTakipNoSenkronla(g.order_id, durum.takipKodu)

  // Durum değişmese bile ilerletmeyi deneriz: önceki koşuda mail
  // gönderilememiş olabilir (damga yoksa tekrar denenir).
  const ilerleme = await siparisiKargodanIlerlet(g.order_id, durum.durum, takipKodu)
  return { degisti, durumHam: durum.durumHam, ilerleme }
}

function sonucaEkle(sonuc: YoklamaSonucu, gonderiNo: string, durumHam: string, i: IlerletmeSonucu): void {
  if (i.durumDegisti) sonuc.ilerleyenSiparis++
  sonuc.gonderilenMail += i.mailGonderildi.length
  if (!i.durumDegisti && !i.mailGonderildi.length) return
  sonuc.ayrinti.push(
    `${gonderiNo}: ${durumHam}` +
      (i.yeniDurum ? ` → sipariş ${i.yeniDurum}` : '') +
      (i.mailGonderildi.length ? ` · mail ${i.mailGonderildi.join('+')}` : '')
  )
}

/**
 * Paketi teslim edilmiş ama siparişi geride kalmış kayıtlar (22 Ara 2026).
 * Teslim edilen gönderi sağlayıcıya bir daha sorulmadığı için, o an
 * ilerletilemeyen sipariş sonsuza kadar geride kalıyordu.
 */
async function geridekiSiparisleriIlerlet(sonuc: YoklamaSonucu): Promise<void> {
  const supabase = createServiceClient()
  const { data: teslimler } = await supabase
    .from('shipments')
    .select(GONDERI_ALANLARI)
    .eq('status', 'teslim_edildi')
    .is('cancelled_at', null)
    .gte('updated_at', new Date(Date.now() - 14 * 86_400_000).toISOString())
    .limit(100)
  if (!teslimler?.length) return
  const { data: geride } = await supabase
    .from('orders')
    .select('id')
    .in('id', teslimler.map((t) => t.order_id))
    .in('status', ['paid', 'preparing', 'shipped'])
  for (const o of geride ?? []) {
    const g = teslimler.find((t) => t.order_id === o.id)!
    sonucaEkle(sonuc, g.provider_shipment_id, 'teslim edilmişti', await siparisiIlerlet(o.id, 'delivered', g.tracking_code))
  }
}

/**
 * Açık gönderileri sağlayıcıdan yoklar, değişeni yazar ve siparişi ilerletir.
 *
 * @param azami Tek koşuda en fazla kaç gönderi.
 * @param azamiMs Bu süre dolunca yeni gönderi sorulmaz: ağırlaşan sağlayıcı
 *   çağıran işin (sabah raporu, senkron) süresini tüketmesin.
 */
export async function gonderileriYokla(azami = 25, azamiMs = 25_000): Promise<YoklamaSonucu> {
  const basla = Date.now()
  const sonuc: YoklamaSonucu = {
    bakilan: 0,
    guncellenen: 0,
    ilerleyenSiparis: 0,
    gonderilenMail: 0,
    hata: 0,
    kalan: 0,
    ayrinti: [],
  }

  try {
    await geridekiSiparisleriIlerlet(sonuc)

    const supabase = createServiceClient()
    const { data, error } = await supabase
      .from('shipments')
      .select(GONDERI_ALANLARI)
      .not('status', 'in', `(${KAPALI_DURUMLAR.join(',')})`)
      .is('cancelled_at', null)
      .order('updated_at', { ascending: true })
      .limit(azami)

    if (error || !data?.length) return sonuc

    for (const [i, g] of data.entries()) {
      if (Date.now() - basla > azamiMs) {
        sonuc.kalan = data.length - i
        break
      }
      sonuc.bakilan++
      try {
        const r = await gonderiyiSor(g, 'Yoklamayla güncellendi')
        if (!r) continue
        if (r.degisti) sonuc.guncellenen++
        sonucaEkle(sonuc, g.provider_shipment_id, r.durumHam, r.ilerleme)
      } catch (e) {
        sonuc.hata++
        console.error('[yoklama] gönderi okunamadı:', g.provider_shipment_id, e instanceof Error ? e.message : e)
        // Sıranın sonuna geçsin: yanıt alınamayan birkaç gönderi her koşuda
        // süreyi tüketip diğerlerini bekletmesin.
        await gonderiGuncelle(g.id, {}).catch(() => {})
      }
    }
  } catch (e) {
    sonuc.hata++
    console.error('[yoklama] beklenmeyen hata:', e instanceof Error ? e.message : e)
  }

  return sonuc
}

/**
 * Tek bir siparişin gönderisini yoklar (panel sayfası açılışında).
 *
 * Süre maliyeti bir HTTP çağrısı; sayfa zaten dinamik. Gönderi kapalı
 * durumdaysa hiç sorulmaz.
 */
export async function gonderiyiYokla(orderId: string): Promise<void> {
  const { data: g } = await createServiceClient()
    .from('shipments')
    .select(GONDERI_ALANLARI)
    .eq('order_id', orderId)
    .is('cancelled_at', null)
    .maybeSingle()
  if (!g || KAPALI_DURUMLAR.includes(String(g.status))) return
  await gonderiyiSor(g, 'Panel açılışında yoklandı')
}
