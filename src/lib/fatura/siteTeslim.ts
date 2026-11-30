/**
 * nbsteelora.com siparişlerinin İMZALI faturasını müşteriye iletme (30 Kas 2026).
 *
 * Trendyol'da "yükleme"nin karşılığı: e-Arşiv faturası alıcıya elektronik
 * olarak iletilmelidir. Site siparişinde alıcıya ulaşılacak tek kanal
 * sipariş e-postasıdır; fatura PDF'i oraya tek bir işlem maili olarak gider
 * (pazarlama değil, yasal teslim). Bir siparişe bir kez gider.
 *
 * Denetimler Trendyol yüklemesiyle aynı (eslesme.ts): tek belge, imzalı,
 * nottaki tek sipariş no bu sipariş, alıcı/kalem/tutar alan alan aynı,
 * görüntüde belge no ve ETTN. Gönderimden hemen önce sipariş veritabanından
 * taze okunur ve denetim yeniden yapılır. Şüphede gönderilmez, BB'ye "elle".
 *
 * Mükerrer koruması: gönderimden ÖNCE siparişe `metadata.e_arsiv =
 * {durum:'gonderiliyor'}` yazılır, mail gidince 'gonderildi'. Mail
 * gönderilemezse kayıt geri alınır. 'gonderiliyor'da kalmış sipariş (tur
 * yarıda koptu) bir daha otomatik gönderilmez, elle bakılır. Turlar zaten
 * fatura kilidiyle tekleşir (is.ts).
 *
 * Kişisel veri loglanmaz: sonuçta yalnız sipariş/belge numarası ve tutar.
 */
import type { Browser } from 'puppeteer-core'
import { createServiceClient } from '@/lib/supabase/service'
import { musteriMailiEngeli, musteriMailiGonder } from '@/lib/emails/musteriMaili'
import { bildirimAdresi } from '@/lib/emails/bildirim'
import { faturaMaili } from '@/lib/emails/templates'
import { faturaGoruntusu, type GibOturum } from './gib'
import { goruntuBelgeyleUyumlu, IMZALI, yuklemeDenetimi, type GibKaydi } from './eslesme'
import { faturaPdf, pdfTarayicisiAc, pdfTarayicisiKapat } from './pdf'
import { eArsivKaydi, siteKesilebilir, sitePaketi, siteSiparisiGetir, type SiteSiparisi } from './siteSiparis'

export const TUR_BASINA_GONDERIM = 10

export interface SiteTeslimSonucu {
  imzaBekleyen: number
  gonderilecek: { siparis: string; belge: string; tutar: number }[]
  gonderildi: { siparis: string; belge: string; tutar: number }[]
  elle: { siparis: string; neden: string }[]
  hatalar: string[]
}

const mesaj = (e: unknown) => String((e as Error)?.message ?? e).slice(0, 240)
const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms))

async function kaydiYaz(o: SiteSiparisi, kayit: Record<string, unknown> | null): Promise<void> {
  const metadata = { ...(o.metadata ?? {}) } as Record<string, unknown>
  if (kayit) metadata.e_arsiv = kayit
  else delete metadata.e_arsiv
  const { error } = await createServiceClient().from('orders').update({ metadata }).eq('id', o.id)
  if (error) throw new Error(`sipariş kaydı yazılamadı: ${error.message}`)
}

export async function siteFaturalariniGonder(g: {
  kip: 'onizleme' | 'kes'
  oturum: GibOturum
  siparisler: SiteSiparisi[]
  belgeler: Map<string, GibKaydi[]>
  sureSonu: number
}): Promise<SiteTeslimSonucu> {
  const s: SiteTeslimSonucu = { imzaBekleyen: 0, gonderilecek: [], gonderildi: [], elle: [], hatalar: [] }
  const elle = (siparis: string, neden: string) => s.elle.push({ siparis, neden: `müşteriye gönderim: ${neden}` })
  let yapilan = 0
  let tarayici: Browser | null = null
  const yonetici = await bildirimAdresi()

  try {
    for (const o of g.siparisler) {
      const no = o.order_number
      const kayitlar = g.belgeler.get(no) ?? []
      if (!kayitlar.length || !siteKesilebilir(o)) continue
      const onceki = eArsivKaydi(o)
      if (onceki?.durum === 'gonderildi') continue
      if (onceki?.durum === 'gonderiliyor') {
        elle(no, 'önceki gönderim yarıda kalmış; müşteriye gidip gitmediğine bakın')
        continue
      }
      if (!kayitlar.some((k) => k.onay === IMZALI)) {
        s.imzaBekleyen++
        continue
      }
      if (kayitlar.length !== 1) {
        elle(no, 'siparişi anan birden çok e-Arşiv belgesi var')
        continue
      }
      const kayit = kayitlar[0]
      const p = sitePaketi(o)
      if (!p.tamam) {
        elle(no, p.neden)
        continue
      }
      const denetim = yuklemeDenetimi(p.paket, kayit, new Date())
      if (!denetim.tamam) {
        elle(no, denetim.neden)
        continue
      }
      const engel = musteriMailiEngeli(o.guest_email, no, yonetici)
      if (engel) {
        elle(no, engel.sebep === 'yonetici-adresi' ? 'sipariş e-postası mağazanın kendi adresi' : 'müşteri e-postası yok')
        continue
      }
      if (g.kip === 'kes' && (yapilan >= TUR_BASINA_GONDERIM || Date.now() > g.sureSonu)) {
        s.hatalar.push(`${no}: bu turun gönderim sınırı doldu; sonraki tura kaldı`)
        continue
      }

      let html: string
      try {
        html = await faturaGoruntusu(g.oturum, kayit.ettn, kayit.onay)
      } catch (e) {
        s.hatalar.push(`${no}: ${mesaj(e)}`)
        continue
      }
      if (!goruntuBelgeyleUyumlu(html, kayit.belge, kayit.ettn)) {
        elle(no, 'fatura görüntüsü belgeyle eşleşmedi')
        continue
      }
      if (g.kip === 'onizleme') {
        s.gonderilecek.push({ siparis: no, belge: kayit.belge, tutar: denetim.tutar })
        continue
      }
      yapilan++

      // Taze bakış ve yeniden denetim.
      let taze: SiteSiparisi | null
      try {
        taze = await siteSiparisiGetir(o.id)
      } catch (e) {
        s.hatalar.push(`${no}: ${mesaj(e)}`)
        continue
      }
      if (!taze || taze.order_number !== no || !siteKesilebilir(taze)) {
        elle(no, 'sipariş bu arada değişti (iptal, iade ya da durum)')
        continue
      }
      if (eArsivKaydi(taze)) continue
      const tp = sitePaketi(taze)
      const son = tp.tamam ? yuklemeDenetimi(tp.paket, kayit, new Date()) : null
      if (!tp.tamam || !son?.tamam) {
        elle(no, !tp.tamam ? tp.neden : son && !son.tamam ? son.neden : 'denetim geçmedi')
        continue
      }

      let pdf: Buffer
      try {
        tarayici ??= await pdfTarayicisiAc()
        pdf = await faturaPdf(tarayici, html, kayit.belge, kayit.ettn)
      } catch (e) {
        s.hatalar.push(`${no}: PDF üretilemedi — ${mesaj(e)}; gönderilmedi`)
        continue
      }

      const damga = new Date().toISOString()
      try {
        await kaydiYaz(taze, { durum: 'gonderiliyor', belge: kayit.belge, ettn: kayit.ettn, at: damga })
      } catch (e) {
        s.hatalar.push(`${no}: ${mesaj(e)}; gönderilmedi`)
        continue
      }
      const mail = faturaMaili(no, kayit.belge)
      const sonuc = await musteriMailiGonder({
        eposta: taze.guest_email,
        orderNumber: no,
        subject: mail.subject,
        html: mail.html,
        label: 'Fatura',
        attachments: [{ filename: `${kayit.belge}.pdf`, content: pdf }],
      })
      const yeniMeta = { ...(taze.metadata ?? {}), e_arsiv: { durum: 'gonderiliyor', belge: kayit.belge, ettn: kayit.ettn, at: damga } }
      const kayitli = { ...taze, metadata: yeniMeta }
      if (!sonuc.gonderildi) {
        try {
          await kaydiYaz(kayitli, null)
        } catch {
          /* 'gonderiliyor' kalırsa sonraki tur elle der */
        }
        s.hatalar.push(`${no}: fatura maili gönderilemedi (${sonuc.sebep}${sonuc.detay ? `: ${sonuc.detay}` : ''})`)
        continue
      }
      try {
        await kaydiYaz(kayitli, {
          durum: 'gonderildi',
          belge: kayit.belge,
          ettn: kayit.ettn,
          gonderildi_at: new Date().toISOString(),
          mail_id: sonuc.id,
        })
      } catch (e) {
        s.hatalar.push(`${no}: fatura gönderildi ama siparişe işlenemedi (${mesaj(e)})`)
      }
      s.gonderildi.push({ siparis: no, belge: kayit.belge, tutar: son.tutar })
      await bekle(300)
    }
  } finally {
    await pdfTarayicisiKapat(tarayici)
  }
  return s
}
