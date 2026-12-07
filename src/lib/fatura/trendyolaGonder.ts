/**
 * Trendyol'a kesilen İMZALI faturayı Trendyol'a iletme (7 Ara 2026).
 *
 * Trendyol'un yazılı şartı (tazmin faturası; BB aktardı): fatura e-Arşiv
 * olarak kesilir ve ebelge@trendyol.com adresine gönderilir. Bu modül yalnız
 * BB'nin İMZALADIĞI belgeyi gönderir; imzasız taslak gönderilmez.
 *
 * Denetimler (biri tutmazsa gönderilmez):
 *  - Fatura Kodunu notunda taşıyan TEK belge var ve "Onaylandı" (imzalı).
 *  - Alıcı vergi numarası Trendyol'un ekranındakiyle aynı (TRENDYOL_ALICI).
 *  - Ödenecek tutar talepteki KDV dahil tutarla kuruşu kuruşuna aynı.
 *  - GİB görüntüsü belge numarasını ve ETTN'yi taşıyor; PDF imzasız
 *    filigranı taşımıyor (pdf.ts).
 *  - Aynı kod daha önce gönderilmemiş (alert_state'te `trendyola_gonderildi:<kod>`).
 */
import { createServiceClient } from '@/lib/supabase/service'
import { sendMail } from '@/lib/emails/send'
import { belgeGetir, belgeleriAralikta, faturaGoruntusu, gibCikis, gibGiris, istanbulSimdi, type GibOturum } from './gib'
import { goruntuBelgeyleUyumlu, IMZALI, tutarOku } from './eslesme'
import { faturaPdf, pdfTarayicisiAc, pdfTarayicisiKapat } from './pdf'
import { kilitAl, kilitBirak } from './is'
import { FATURA_KODU, koddakiTarih, notundaKodVar, TRENDYOL_ALICI } from './trendyolaFatura'

export const TRENDYOL_EBELGE = 'ebelge@trendyol.com'
const GUN = 86_400_000
const isaretAnahtari = (kod: string) => `trendyola_gonderildi:${kod}`

export interface GonderimSonucu {
  tamam: boolean
  neden?: string
  kip: 'onizleme' | 'gonder'
  kod: string
  belge?: string
  onay?: string
  tutar?: string
  gonderildi?: boolean
  oncedenGonderildi?: string | null
}

const mesaj = (e: unknown) => String((e as Error)?.message ?? e).slice(0, 240)

async function oncekiGonderim(kod: string): Promise<string | null> {
  const { data } = await createServiceClient().from('alert_state').select('first_seen_at').eq('key', isaretAnahtari(kod)).maybeSingle()
  return (data?.first_seen_at as string | undefined) ?? null
}

export async function trendyolaGonder(kip: 'onizleme' | 'gonder', kod: string, beklenenToplam: number): Promise<GonderimSonucu> {
  const s: GonderimSonucu = { tamam: false, kip, kod }
  const hata = (neden: string) => ({ ...s, tamam: false, neden })
  if (!FATURA_KODU.test(kod)) return hata('Fatura Kodu Trendyol biçiminde değil')
  if (!(beklenenToplam > 0)) return hata('talepteki tutar yok')

  s.oncedenGonderildi = await oncekiGonderim(kod)
  if (s.oncedenGonderildi) return hata(`bu fatura ${s.oncedenGonderildi.slice(0, 10)} tarihinde Trendyol'a gönderilmiş; ikinci kez gönderilmez`)

  const kullanici = process.env.GIB_KULLANICI?.trim()
  const sifre = process.env.GIB_SIFRE?.trim()
  if (!kullanici || !sifre) return hata('GİB giriş bilgisi tanımlı değil')

  const kilit = await kilitAl().catch(() => null)
  if (!kilit) return hata('başka bir fatura turu sürüyor; birkaç dakika sonra tekrar deneyin')
  let oturum: GibOturum | null = null
  let tarayici: Awaited<ReturnType<typeof pdfTarayicisiAc>> | null = null
  try {
    oturum = await gibGiris(kullanici, sifre)
    const bugun = istanbulSimdi().gun
    const bas = koddakiTarih(kod) ?? new Date(bugun.getTime() - 35 * GUN)
    const liste = await belgeleriAralikta(oturum, new Date(Math.min(bas.getTime() - GUN, bugun.getTime())), bugun)
    const eslesen: { b: (typeof liste)[number]; d: Record<string, unknown> }[] = []
    for (const b of liste) {
      const d = await belgeGetir(oturum, b.ettn)
      if (notundaKodVar(d.not, kod)) eslesen.push({ b, d })
    }
    if (eslesen.length !== 1) return hata(eslesen.length ? 'bu kodla birden çok belge var; elle bakın' : 'bu kodla kesilmiş belge yok')
    const { b, d } = eslesen[0]
    s.belge = b.belgeNumarasi
    s.onay = b.onayDurumu
    s.tutar = String(d.odenecekTutar ?? '')
    if (b.onayDurumu !== IMZALI) return hata('belge henüz imzalı değil; önce GİB\'de imzalayın')
    if (String(d.vknTckn ?? '').replace(/\D/g, '') !== TRENDYOL_ALICI.vknTckn) return hata('belgenin alıcısı Trendyol\'un şirketi değil')
    const toplam = tutarOku(d.odenecekTutar)
    if (!Number.isFinite(toplam) || Math.abs(toplam - beklenenToplam) > 1e-9) return hata(`belgenin tutarı (${s.tutar}) talepteki tutarla aynı değil`)
    if (kip === 'onizleme') return { ...s, tamam: true }

    const html = await faturaGoruntusu(oturum, b.ettn, b.onayDurumu)
    if (!goruntuBelgeyleUyumlu(html, b.belgeNumarasi, b.ettn)) return hata('GİB görüntüsü belgeyle uyuşmuyor')
    tarayici = await pdfTarayicisiAc()
    const pdf = await faturaPdf(tarayici, html, b.belgeNumarasi, b.ettn)

    // Önce işaret (çift gönderim olmasın); mail düşerse geri alınır.
    const db = createServiceClient()
    const simdi = new Date().toISOString()
    const { error: isaretHatasi } = await db.from('alert_state').insert({
      key: isaretAnahtari(kod),
      fingerprint: b.belgeNumarasi,
      last_sent_at: simdi,
      count: 1,
      first_seen_at: simdi,
      updated_at: simdi,
    })
    if (isaretHatasi) return hata(`gönderim kaydı yazılamadı (${isaretHatasi.message}); gönderilmedi`)
    const m = await sendMail({
      to: TRENDYOL_EBELGE,
      subject: `${kod} — e-Arşiv Fatura ${b.belgeNumarasi} — NB STEELORA (satıcı no 1181208)`,
      html: `<p>Merhaba,</p><p>${kod} kodlu fatura talebiniz için düzenlenen e-Arşiv faturası ektedir.</p><p>Fatura No: ${b.belgeNumarasi}<br>Tutar: ${s.tutar} TL</p><p>NB STEELORA</p>`,
      label: 'trendyola-fatura',
      attachments: [{ filename: `${b.belgeNumarasi}.pdf`, content: pdf }],
    })
    if (m.error) {
      await db.from('alert_state').delete().eq('key', isaretAnahtari(kod))
      return hata(`e-posta gönderilemedi: ${m.error}`)
    }
    return { ...s, tamam: true, gonderildi: true }
  } catch (e) {
    return hata(mesaj(e))
  } finally {
    await pdfTarayicisiKapat(tarayici)
    if (oturum) await gibCikis(oturum)
    await kilitBirak(kilit)
  }
}
