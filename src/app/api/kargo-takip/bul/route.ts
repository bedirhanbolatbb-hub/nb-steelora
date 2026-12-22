import { createHash } from 'node:crypto'
import { NextResponse, after } from 'next/server'
import { cokFazlaIstek, hizSiniri, istekKimligi } from '@/lib/guvenlik/hizSiniri'
import { createServiceClient } from '@/lib/supabase/service'
import { siparisOzetiMaili } from '@/lib/emails/templates'
import { sendMail } from '@/lib/emails/send'
import { siparisPostasiGonder } from '@/lib/emails/siparisPostasi'
import { epostaDeseni, epostaDuzelt, siparisNoDuzelt } from '@/lib/orders/siparisArama'
import { havaleMi, type SiparisSatiri } from '@/lib/orders/siparisTipi'
import { epostaMaskele } from '@/lib/uyeler/liste'

export const dynamic = 'force-dynamic'

/**
 * "Siparişlerimi bul" + "takip bağlantısını tekrar gönder" (Faz 11C).
 *
 * GERÇEK OLAY: onay/kargo maili müşteriye ulaşmayınca sipariş numarası da
 * elinde olmuyor; takip sayfası numara + e-posta istediği için müşteri
 * kilitleniyor. Bu uç iki modu da tek kapıdan çözer:
 *   - { eposta }    → o adrese kayıtlı siparişlerin özeti maillenir
 *   - { siparisNo } → o siparişin KAYITLI adresine ASIL postası yeniden gider:
 *                     ödenmişse sipariş onayı, havale bekliyorsa ödeme bilgileri
 *                     (22 Ara 2026: "onay gelmedi mi?" diyen müşteriye onay değil
 *                     sipariş listesi gidiyordu)
 *
 * SIZINTI YOK: yanıt her iki modda ve her durumda AYNI genel mesajdır —
 * adresin/numaranın sistemde olup olmadığı dışarı sızmaz; bilgi yalnız
 * kayıtlı adresin gelen kutusuna gider. Yanıt süresi de dallanmaz: iş yanıttan
 * sonra (after) yapılır, "var/yok" zamanlamadan da okunamaz.
 */
export async function POST(request: Request) {
  const govde = await request.json().catch(() => null)
  const eposta = epostaDuzelt(govde?.eposta)
  const siparisNo = siparisNoDuzelt(govde?.siparisNo)
  const gecerliEposta = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta)
  const gecerliNo = /^NBS-\d{6,}$/.test(siparisNo)

  const genelYanit = NextResponse.json({
    ok: true,
    mesaj: 'Kayıtlı bir adres varsa sipariş bilgileri o adrese gönderildi.',
  })
  if (!gecerliEposta && !gecerliNo) return genelYanit

  // Posta üreten uçta iki sayaç: isteği yapan ve postanın gideceği hedef. Eskiden
  // tek anahtar yazılan e-postadan kuruluyordu; aynı sipariş numarasını her
  // seferinde başka uydurma adresle gönderen, müşteriye sınırsız posta
  // attırabiliyordu (22 Ara 2026). Hedef sayacı kayıt olsa da olmasa da artar.
  const hedef = createHash('sha256').update(gecerliNo ? siparisNo : eposta).digest('hex').slice(0, 40)
  for (const [anahtar, azami, pencere] of [
    [`siparis-bul:${istekKimligi(request)}`, 10, 3600],
    [`siparis-bul-hedef:${hedef}`, 3, 900],
  ] as const) {
    const sinir = await hizSiniri(anahtar, azami, pencere)
    if (!sinir.gecer) return cokFazlaIstek(sinir.bekleSaniye)
  }

  after(async () => {
    try {
      if (gecerliNo) await asilPostayiGonder(siparisNo)
      else await listeyiGonder(eposta)
    } catch (e) {
      console.error('[siparis-bul] hata:', e instanceof Error ? e.message : e)
    }
  })

  return genelYanit
}

async function asilPostayiGonder(siparisNo: string): Promise<void> {
  const { data } = await createServiceClient().from('orders').select('*').eq('order_number', siparisNo).maybeSingle()
  const order = data as SiparisSatiri | null
  if (!order || order.status === 'cancelled') return
  if (order.status !== 'pending') await siparisPostasiGonder(order, 'onay', { yeniden: true })
  else if (havaleMi(order)) await siparisPostasiGonder(order, 'havale_talimati', { yeniden: true })
}

async function listeyiGonder(eposta: string): Promise<void> {
  const desen = epostaDeseni(eposta)
  if (!desen) return
  const { data } = await createServiceClient()
    .from('orders')
    .select('order_number, status, created_at, metadata')
    // Eski siparişlerde adres müşterinin yazdığı harflerle duruyor.
    .ilike('guest_email', desen)
    .order('created_at', { ascending: false })
    .limit(30)
  // Ödemesi tamamlanmamış kart denemesi sipariş değildir; listelenmez.
  const siparisler = ((data ?? []) as SiparisSatiri[]).filter((o) => o.status !== 'pending' || havaleMi(o)).slice(0, 10)
  if (!siparisler.length) return
  const sonuc = await sendMail({ to: eposta, ...siparisOzetiMaili(siparisler), label: 'Order lookup' })
  console.log(
    `[siparis-bul] ${sonuc.error ? 'HATA: ' + sonuc.error : 'gönderildi'} · alıcı=${epostaMaskele(eposta)} · ${siparisler.length} sipariş`
  )
}
