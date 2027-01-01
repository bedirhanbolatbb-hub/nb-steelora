import type { Metadata } from 'next'
import { gonderiyiYokla } from '@/lib/shipping/yoklama'
import { notFound } from 'next/navigation'
import { createServiceClient } from '@/lib/supabase/service'
import { okunmusOlmali } from '@/lib/panel/veri'
import { modelKoduKolonuVar } from '@/lib/catalog/urunKodlari'
import { getAdminSelectableOrderStatuses } from '@/lib/orders/statusTransitions'
import { getCarrierProvider } from '@/lib/shipping/providers'
import { gonderiGetir, olaylariGetir } from '@/lib/shipping/shipments'
import { bolgeEslestir, bolgeleriSenkronla, illeriGetir } from '@/lib/shipping/geo'
import SiparisDetayClient from './SiparisDetayClient'
import { mailTeslimDurumu, olayTurkce } from '@/lib/emails/teslimDurumu'
import { baskiKaydiBul } from '@/lib/emails/baskiListesi'
import type { PanelGonderi } from './KargoBlogu'
import { musteriMailiEngeli } from '@/lib/emails/musteriMaili'
import { bildirimAdresi } from '@/lib/emails/bildirim'
import { bsDurumu } from '@/lib/orders/bsBildirimi'
import { havaleGecikmeGunu, havaleIadeBorclari, sonOdemeGunu } from '@/lib/orders/havaleTakibi'
import { ACIK_TALEP_DURUMLARI } from '@/lib/iade/akis'
import { siparisTutarlari } from '@/lib/orders/tutarlar'
import { eksikAdet } from '@/lib/orders/stokEksigi'

export const metadata: Metadata = { title: 'Sipariş detayı' }
export const dynamic = 'force-dynamic'

export default async function PanelSiparisDetayPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = createServiceClient()

  /**
   * Faz 30: sayfa açılışında kargo yoklaması.
   *
   * Vercel Hobby'de dakikalık cron yok; webhook düşerse durumun ilerlemesi
   * için üçüncü tetikleyici bu. BB siparişe baktığı an veri taze olur.
   * Hata yutulur — yoklama başarısızsa sayfa yine açılır.
   */
  try {
    await gonderiyiYokla(id)
  } catch {
    /* sayfa yoklamaya bağımlı değil */
  }

  const { data: o, error: siparisHata } = await supabase.from('orders').select('*').eq('id', id).maybeSingle()
  okunmusOlmali({ error: siparisHata })
  const yoneticiAdresi = await bildirimAdresi()
  // Faz 28: Bs bildirimi eşiği — aynı müşteriye aynı gün 5.000 TL (KDV hariç)
  // üzeri satış yapıldıysa panelde uyarı çıkar. Kimlik numarası otomatik
  // TOPLANMAZ; gerekirse BB müşteriden ister.
  const bs = o ? await bsDurumu(supabase, o.guest_email, o.created_at) : null
  if (!o) notFound()

  /**
   * Faz 33: panelden müşteri adına iade talebi açılabilir mi?
   *
   * Panelin iade adımları (kod gönder, ürünü teslim al, parayı iade et)
   * hepsi AÇIK BİR TALEBE bağlı. Telefonla arayan müşteride talebi başlatan
   * düğme yoktu; artık var — ama açık talep zaten varsa ikincisi açılmasın.
   */
  const { data: acikIadeTalebi } = await supabase
    .from('order_requests')
    .select('id, request_type')
    .eq('order_id', o.id)
    .in('status', ACIK_TALEP_DURUMLARI)
    .limit(1)
    .maybeSingle()

  // Kalemlerdeki ürünlerin güncel görsel/slug bilgisi ve Trendyol kodları
  // (barkod + model kodu: siparişi hazırlarken ürünü Trendyol'da bulmak için).
  // Kodlar ürünün GÜNCEL kaydından okunur; sipariş kaydına dokunulmaz.
  const itemler = Array.isArray(o.items) ? (o.items as any[]) : []
  const tutarlar = siparisTutarlari(o)
  const productIds = itemler.map((i) => i?.productId ?? i?.product_id).filter((x) => x && x !== 'KARGO')
  let urunler: Record<
    string,
    {
      slug: string
      image: string | null
      barkod: string | null
      model: string | null
      secenek: string | null
      stok: number
    }
  > = {}
  if (productIds.length > 0) {
    const modelVar = await modelKoduKolonuVar(supabase)
    const { data } = await supabase
      .from('products')
      .select(
        'id, slug, override_images, trendyol_images, trendyol_barcode, variant_label, trendyol_stock' +
          (modelVar ? ', trendyol_model_code' : '')
      )
      .in('id', productIds)
    urunler = Object.fromEntries(
      (data || []).map((p: any) => [
        p.id,
        {
          slug: p.slug,
          image:
            (p.override_images as string[] | null)?.[0] ??
            (p.trendyol_images as string[] | null)?.[0] ??
            null,
          barkod: p.trendyol_barcode ?? null,
          model: modelVar ? (p.trendyol_model_code ?? null) : null,
          secenek: p.variant_label ?? null,
          stok: Number(p.trendyol_stock) || 0,
        },
      ])
    )
  }

  // Uygulanan kampanya (indirim satırında kod göstermek için)
  let kuponKodu: string | null = null
  if (o.applied_campaign_id) {
    const { data: kampanya } = await supabase
      .from('campaigns')
      .select('code, name')
      .eq('id', o.applied_campaign_id)
      .maybeSingle()
    kuponKodu = kampanya?.code || kampanya?.name || null
  }

  // ── Kargo katmanı (Faz 10A) ────────────────────────────────────────────
  const saglayici = getCarrierProvider()
  const adres = (o.shipping_address || {}) as Record<string, string>

  // Bölge önbelleği boşsa ilk açılışta sağlayıcıdan doldurulur.
  if ((await illeriGetir()).length === 0) {
    await bolgeleriSenkronla().catch(() => null)
  }

  const [gonderiSatiri, eslesme, bakiye] = await Promise.all([
    gonderiGetir(o.id),
    bolgeEslestir(adres.city || '', adres.district || '').catch(() => ({
      eslesti: false,
      stateId: null,
      cityId: null,
      ilAdi: null,
      ilceAdi: null,
      neden: 'Bölge listesi okunamadı — manuel seçim gerekiyor',
    })),
    saglayici.hazir ? saglayici.getBalance().catch(() => null) : Promise.resolve(null),
  ])

  const gonderi: PanelGonderi = gonderiSatiri
    ? {
        id: gonderiSatiri.id,
        saglayici: gonderiSatiri.provider,
        saglayiciAdi: saglayici.ad,
        saglayiciHazir: saglayici.hazir,
        saglayiciGonderiId: gonderiSatiri.provider_shipment_id,
        takipKodu: gonderiSatiri.tracking_code,
        firmaAdi: gonderiSatiri.carrier_name,
        durum: gonderiSatiri.status,
        durumHam: gonderiSatiri.status_raw,
        fiyat: gonderiSatiri.price_real != null ? Number(gonderiSatiri.price_real) : null,
        desi: gonderiSatiri.desi != null ? Number(gonderiSatiri.desi) : null,
        paketSayisi: gonderiSatiri.package_count,
        createdAt: gonderiSatiri.created_at,
        olaylar: (await olaylariGetir(gonderiSatiri.id)).map((e) => ({
          id: e.id,
          durum: e.status,
          not: e.note,
          zaman: e.occurred_at,
          kaynak: e.source,
        })),
      }
    : null

  return (
    <SiparisDetayClient
      kargo={{
        siparisId: o.id,
        siparisDurumu: o.status ?? 'pending',
        gonderi,
        saglayiciAdi: saglayici.ad,
        saglayiciHazir: saglayici.hazir,
        onDolu: {
          ad: adres.full_name || '',
          telefon: adres.phone || '',
          adres: adres.address || '',
          il: eslesme.ilAdi || adres.city || '',
          ilce: eslesme.ilceAdi || adres.district || '',
        },
        bolgeEslesme: {
          eslesti: eslesme.eslesti,
          stateId: eslesme.stateId,
          cityId: eslesme.cityId,
          neden: eslesme.neden,
        },
        bakiye,
      }}
      siparis={{
        id: o.id,
        no: o.order_number ?? '—',
        durum: o.status ?? 'pending',
        secilebilirDurumlar: getAdminSelectableOrderStatuses(o.status),
        email: o.guest_email ?? null,
        // Müşteri maili gidebilir mi? Panelde kırmızı uyarı için (Faz 15 sonrası).
        mailEngeli: musteriMailiEngeli(o.guest_email, o.order_number, yoneticiAdresi)?.sebep ?? null,
        items: itemler
          .filter((i) => (i?.productId ?? i?.product_id) !== 'KARGO')
          .map((i: any) => {
            const pid = i?.productId ?? i?.product_id
            return {
              // Faz 30: kalem iptali için ürün kimliği de taşınıyor.
              productId: String(pid ?? ''),
              ad: i?.name ?? '—',
              adet: Number(i?.quantity || 1),
              birim: Number(i?.price || 0),
              slug: urunler[pid]?.slug ?? null,
              image: urunler[pid]?.image ?? null,
              barkod: urunler[pid]?.barkod ?? null,
              model: urunler[pid]?.model ?? null,
              secenek: urunler[pid]?.secenek ?? null,
            }
          }),
        // Satırlardan hesaplanır: içinden ürün çıkarılmış siparişte kayıttaki ara
        // toplam ilk hâliyle kalır ve listeyi tutmazdı (22 Ara 2026).
        araToplam: tutarlar.araToplam,
        kargo: tutarlar.kargo,
        indirim: tutarlar.kampanyaIndirimi + (tutarlar.havaleIndirimi?.tutar ?? 0),
        kuponKodu,
        toplam: Number(o.total || 0),
        adres: (o.shipping_address as any) ?? null,
        hediyeNotu: o.gift_note ?? null,
        // Kalem iptali yalnız kargo oluşturulmadan ve ödeme aşamasındayken.
        kalemIptalMumkun:
          ['paid', 'preparing'].includes(String(o.status)) &&
          (!gonderiSatiri || Boolean(gonderiSatiri.cancelled_at)) &&
          itemler.length > 1,
        // Stoğu yetmeyen ürünler: onay bekleyen havalede bugünkü stoktan, ödenmiş
        // siparişte satış anında bulunan eksikten (lib/orders/stokEksigi).
        stokEksikleri: itemler.flatMap((i) => {
          const pid = String(i?.productId ?? i?.product_id ?? '')
          const adet = Number(i?.quantity || 1)
          const eksik =
            o.status === 'pending' && (o.metadata as any)?.odeme_yontemi === 'havale' && urunler[pid]
              ? Math.max(0, adet - urunler[pid].stok)
              : ['paid', 'preparing'].includes(String(o.status))
                ? eksikAdet(o, pid)
                : 0
          return eksik > 0 ? [{ ad: String(i?.name ?? 'Ürün'), eksik }] : []
        }),
        iptalEdilenKalemler: ((o.metadata as any)?.iptal_kalemler ?? []) as any[],
        // Faz 30: hangi mail ne zaman gitti — panelde görünür olsun.
        mailGecmisi: ((o.metadata as any)?.bildirim ?? {}) as Record<string, string>,
        // Faz 11D: iç notlar — müşteriye görünmez, panel-yalnız.
        icNotlar: (Array.isArray((o.metadata as any)?.panel_notlari)
          ? (o.metadata as any).panel_notlari
          : []) as { t: string; m: string }[],
        // Faz 11C: gönderildi ≠ ulaştı. Damgada saklanan Resend id'siyle son
        // olay sorgulanır (delivered / bounced / complained). Anahtar
        // yalnız-gönderim yetkiliyse panel bunu açıkça söyler.
        ...(await (async () => {
          const idler = ((o.metadata as any)?.bildirim_id ?? {}) as Record<string, string>
          const girisler = Object.entries(idler)
          if (!girisler.length) return { mailDurumlari: {}, mailDurumuKisitli: false }
          const sonuclar = await Promise.all(
            girisler.map(async ([tur, id]) => [tur, await mailTeslimDurumu(id)] as const)
          )
          const durumlar: Record<string, { etiket: string; olay: string }> = {}
          let kisitli = false
          for (const [tur, d] of sonuclar) {
            if (d.durum === 'ok') durumlar[tur] = { etiket: olayTurkce(d.sonOlay), olay: d.sonOlay }
            else if (d.durum === 'kisitli') kisitli = true
          }
          // Faz 34: bir mail geri döndüyse (bounced), spam işaretlendiyse
          // (complained) ya da durdurulduysa (suppressed) alıcı Resend baskı
          // listesindedir; sebebi ve kaynağı panelde görünsün. İlk geri dönüşte
          // son olay "bounced" olur — yalnız "suppressed"a bakmak en sık
          // durumu kaçırırdı.
          const engellenmis = Object.values(durumlar).some((d) =>
            ['suppressed', 'bounced', 'complained'].includes(d.olay)
          )
          const baski = engellenmis && o.guest_email ? await baskiKaydiBul(o.guest_email) : null
          return {
            mailDurumlari: durumlar,
            mailDurumuKisitli: kisitli,
            mailBaskisi: baski && baski.durum === 'var' ? baski.kayit : null,
          }
        })()),
        // Kurumsal fatura yalnız müşteri istediyse dolu (Faz 28).
        fatura: (o.metadata as any)?.fatura ?? null,
        bsUyarisi: bs?.asildi
          ? {
              gunlukToplam: bs.gunlukToplam,
              matrah: bs.matrah,
              siparisSayisi: bs.siparisSayisi,
            }
          : null,
        acikTalepVar: Boolean(acikIadeTalebi),
        iyzicoId: o.iyzico_payment_id ?? null,
        // Kartla ödeme (Tosla, 12 Kas 2026) — panelde durum bloğu çıkar.
        kart:
          (o.metadata as any)?.odeme_yontemi === 'kart' && (o.metadata as any)?.kart?.saglayici === 'tosla'
            ? {
                durum: String((o.metadata as any).kart.durum ?? ''),
                ortam: String((o.metadata as any).kart.ortam ?? ''),
                kart: (o.metadata as any).kart.kart ?? null,
                yetkiKodu: (o.metadata as any).kart.yetki_kodu ?? null,
                islemNo: (o.metadata as any).kart.islem_no ?? null,
                bankaMesaji: (o.metadata as any).kart.banka_mesaji ?? null,
                bankaKodu: (o.metadata as any).kart.banka_kodu ?? null,
                ucD: (o.metadata as any).kart.uc_d ?? null,
                neden: (o.metadata as any).kart.neden ?? null,
                oturum: (o.metadata as any).kart.oturum_at ?? null,
                odendi: (o.metadata as any).kart.odendi_at ?? null,
              }
            : null,
        // Havale/EFT siparişi (7 Kas 2026) — panelde onay bloğu çıkar.
        havale:
          (o.metadata as any)?.odeme_yontemi === 'havale'
            ? {
                durum: o.status ?? 'pending',
                tutar: Number((o.metadata as any)?.havale?.tutar ?? o.total) || 0,
                banka: String((o.metadata as any)?.havale?.banka ?? ''),
                alici: String((o.metadata as any)?.havale?.alici ?? ''),
                iban: String((o.metadata as any)?.havale?.iban_bicimli ?? (o.metadata as any)?.havale?.iban ?? ''),
                sonGun: sonOdemeGunu(o),
                gecikmeGunu: havaleGecikmeGunu(o),
                iadeBorclari: havaleIadeBorclari(o),
                onaylandi: (o.metadata as any)?.havale?.odeme_onaylandi ?? null,
                indirim: (o.metadata as any)?.havale?.indirim ?? null,
              }
            : null,
        takipNo: o.tracking_number ?? null,
        createdAt: o.created_at,
        updatedAt: o.updated_at,
        stockDeductedAt: o.stock_deducted_at,
        stockRestoredAt: o.stock_restored_at,
        paymentRefundedAt: o.payment_refunded_at,
        reviewInviteSentAt: o.review_invite_sent_at,
      }}
    />
  )
}
