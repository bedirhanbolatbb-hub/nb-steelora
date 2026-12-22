'use client'

import Link from 'next/link'
import { IADE_ADIMLARI, type IadeIzi } from '@/lib/iade/akis'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useRef, useState } from 'react'
import { Truck } from 'lucide-react'
import { cn, formatPrice } from '@/lib/utils'
import { ORDER_STATUS, PBadge, PInput, PSelect, type BadgeTone, PSayfaNotu } from '../_components/ui'
import { PDialog, PTabs, useToast } from '../_components/overlays'
import { PButton } from '../_components/ui'

export type SiparisSatiri = {
  id: string
  no: string
  musteri: string
  email: string | null
  tutar: number
  durum: string
  tarih: string
  takipVar: boolean
  /** Sipariş notu olan satırlar listede işaretlenir (Faz 15). */
  notVar?: boolean
  /** Havale/EFT siparişi (7 Kas 2026): bekliyorsa "Havale bekleniyor" yazar. */
  havale?: boolean
}

/** Durum rozeti — bekleyen havale siparişi "yarım ödeme" ile karışmasın. */
function durumRozeti(s: SiparisSatiri) {
  if (s.havale && s.durum === 'pending') return { label: 'Havale bekleniyor', tone: 'warning' as const }
  return ORDER_STATUS[s.durum] ?? { label: s.durum, tone: 'neutral' as const }
}

export type TalepSatiri = {
  id: string
  tip: string
  durum: string
  sebep: string | null
  tarih: string
  guncelleme: string | null
  siparisNo: string
  email: string | null
  tutar: number
  kargoFirmasi: string | null
  /** Gidiş gönderisinde kullanılan firma — iade için önerilir. */
  gidisFirmasi: string | null
  iadeKodu: string | null
  kodGonderimi: string | null
  iz: IadeIzi
  paraIadeEdildi: boolean
  /** Havaleyle ödenmiş: para kendiliğinden dönmez, bankadan gönderilip işaretlenir. */
  havale: boolean
}

const TALEP_TIP: Record<string, string> = { cancel: 'İptal talebi', return: 'İade talebi' }
const TALEP_DURUM: Record<string, { label: string; tone: BadgeTone }> = {
  pending: { label: 'Talep alındı', tone: 'warning' },
  cargo_sent: { label: 'Kod gönderildi', tone: 'accent' },
  inspecting: { label: 'Ürün teslim alındı', tone: 'accent' },
  approved: { label: 'Para iade edildi', tone: 'success' },
  rejected: { label: 'Reddedildi', tone: 'danger' },
  completed: { label: 'Tamamlandı', tone: 'success' },
}

type TalepEylemi = 'approve' | 'reject' | 'received' | 'refund' | 'refund_manual'

const tarihStr = (t: string) =>
  new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Istanbul' })

export default function SiparislerClient({
  satirlar,
  talepler,
  yarimKalan,
  params,
  iadeVarsayilanlari,
  kargoFirmalari,
}: {
  satirlar: SiparisSatiri[]
  talepler: TalepSatiri[]
  yarimKalan: SiparisSatiri[]
  params: { durum: string; q: string; tab: string }
  iadeVarsayilanlari: { firma: string; kod: string }
  kargoFirmalari: string[]
}) {
  const router = useRouter()
  const pathname = usePathname()
  const sp = useSearchParams()
  const { push: toast } = useToast()
  const [arama, setArama] = useState(params.q)
  const zamanlayici = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [talepIslem, setTalepIslem] = useState<{
    talep: TalepSatiri
    action: TalepEylemi
  } | null>(null)
  const [isleniyor, setIsleniyor] = useState(false)
  const [kargoFirmasi, setKargoFirmasi] = useState(iadeVarsayilanlari.firma)
  const [iadeKodu, setIadeKodu] = useState(iadeVarsayilanlari.kod)
  /** Kart iadesi düşerse satırın altında kırmızı kalır (Faz 20). */
  const [iadeHatalari, setIadeHatalari] = useState<Record<string, string>>({})
  /** İade gelen ürünler stoka geri eklensin mi: iade akışında evet; kart parası başka yerden döndüyse hayır başlar. */
  const [stokIade, setStokIade] = useState(false)

  const talepAc = (talep: TalepSatiri, action: TalepEylemi) => {
    // Sıra: daha önce kaydedilmiş > siparişin GİDİŞ firması > isteğe bağlı
    // varsayılan > boş. Gidiş gönderisi yoksa alan boş gelir, BB elle seçer.
    setKargoFirmasi(talep.kargoFirmasi || talep.gidisFirmasi || iadeVarsayilanlari.firma)
    setIadeKodu(talep.iadeKodu || iadeVarsayilanlari.kod)
    setStokIade(action === 'refund' || (action === 'refund_manual' && talep.havale))
    setTalepIslem({ talep, action })
  }

  const talepUygula = async () => {
    if (!talepIslem) return
    setIsleniyor(true)
    const { talep, action } = talepIslem
    try {
      const res = await fetch(`/api/admin/order-requests/${talep.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          action === 'approve' && talep.tip === 'return'
            ? { action, kargoFirmasi, iadeKodu }
            : action === 'refund_manual' || action === 'refund'
              ? { action, stokIade }
              : { action }
        ),
      })
      const data = await res.json()
      if (!res.ok || !data.success) throw new Error(data.error || 'İşlem başarısız')

      setIadeHatalari((o) => {
        const y = { ...o }
        delete y[talep.id]
        return y
      })
      toast(
        action === 'approve'
          ? talep.tip === 'return'
            ? 'İade kodu müşteriye gönderildi'
            : 'Talep onaylandı'
          : action === 'received'
            ? 'Ürün teslim alındı olarak işaretlendi'
            : action === 'refund'
              ? `Para iadesi yapıldı; ${data.iade?.stok}`
              : action === 'refund_manual'
                ? `Talep kapatıldı; ${talep.havale ? 'müşteriye paranın gönderildiği bildirildi' : 'elle yapılan iade kaydedildi'}; ${data.iade?.stok}`
                : 'Talep reddedildi',
        'success'
      )
      setTalepIslem(null)
      router.refresh()
    } catch (e: any) {
      if (action === 'refund') setIadeHatalari((o) => ({ ...o, [talep.id]: e.message }))
      toast(e.message, 'danger')
    }
    setIsleniyor(false)
  }

  const guncelle = useCallback(
    (updates: Record<string, string>) => {
      const next = new URLSearchParams(sp.toString())
      for (const [k, v] of Object.entries(updates)) {
        if (v) next.set(k, v)
        else next.delete(k)
      }
      router.push(`${pathname}?${next.toString()}`)
    },
    [sp, pathname, router]
  )

  const tab = params.tab

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <PSayfaNotu>
        Gelen siparişleri durumuna göre izler, kargo takip numarası girer, iade ve iptal taleplerini burada karara bağlarsınız.
      </PSayfaNotu>
      <PTabs
        tabs={[
          { id: 'siparisler', label: `Siparişler (${satirlar.length})` },
          { id: 'talepler', label: `Müşteri talepleri (${talepler.filter((t) => ['pending', 'cargo_sent', 'inspecting'].includes(t.durum)).length} açık)` },
          { id: 'yarim', label: `Yarım kalan ödemeler (${yarimKalan.length})` },
        ]}
        value={tab}
        onChange={(id) => guncelle({ tab: id === 'siparisler' ? '' : id })}
      />

      {tab === 'siparisler' && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <PInput
              placeholder="Ara: sipariş no, ad, telefon, e-posta…"
              value={arama}
              onChange={(e) => {
                setArama(e.target.value)
                if (zamanlayici.current) clearTimeout(zamanlayici.current)
                const v = e.target.value
                zamanlayici.current = setTimeout(() => guncelle({ q: v.trim() }), 350)
              }}
              className="w-full sm:max-w-xs"
            />
            <PSelect
              value={params.durum}
              onChange={(e) => guncelle({ durum: e.target.value })}
              className="w-auto"
              aria-label="Durum filtresi"
            >
              <option value="">Durum: tümü</option>
              {/* 'refunded' diye bir sipariş durumu yok; iade edilenler 'Müşteri talepleri'nde. */}
              {Object.entries(ORDER_STATUS).filter(([key]) => key !== 'refunded').map(([key, s]) => (
                <option key={key} value={key}>{s.label}</option>
              ))}
            </PSelect>
          </div>

          {/* Masaüstü tablo */}
          <div className="hidden overflow-x-auto rounded-[6px] border border-[var(--p-line)] bg-[var(--p-surface)] sm:block">
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-[var(--p-line)] text-left text-[11px] uppercase tracking-[0.08em] text-[var(--p-muted)]">
                  <th className="px-3 py-2.5 font-semibold">No</th>
                  <th className="px-3 py-2.5 font-semibold">Müşteri</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Tutar</th>
                  <th className="px-3 py-2.5 font-semibold">Durum</th>
                  <th className="px-3 py-2.5 font-semibold">Takip</th>
                  <th className="px-3 py-2.5 font-semibold">Tarih</th>
                </tr>
              </thead>
              <tbody>
                {satirlar.map((s) => {
                  const d = durumRozeti(s)
                  return (
                    <tr
                      key={s.id}
                      onClick={() => router.push(`/panel/siparisler/${s.id}`)}
                      className="cursor-pointer border-b border-[var(--p-line)]/60 last:border-0 hover:bg-[var(--p-bg)]/60"
                    >
                      <td className="px-3 py-2.5 font-medium">
                        {s.no}
                        {s.notVar && <span title="Sipariş notu var" className="ml-1.5">🎁</span>}
                      </td>
                      <td className="px-3 py-2.5 text-[var(--p-ink-soft)]">{s.musteri}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{formatPrice(s.tutar)}</td>
                      <td className="px-3 py-2.5"><PBadge tone={d.tone}>{d.label}</PBadge></td>
                      <td className="px-3 py-2.5">
                        {s.takipVar && <Truck size={14} className="text-[var(--p-success)]" aria-label="Takip no girildi" />}
                      </td>
                      <td className="px-3 py-2.5 text-[var(--p-muted)]">{tarihStr(s.tarih)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {satirlar.length === 0 && (
              <p className="px-4 py-10 text-center text-[13px] text-[var(--p-muted)]">Sipariş bulunamadı.</p>
            )}
          </div>

          {/* Mobil kartlar */}
          <div className="space-y-2 sm:hidden">
            {satirlar.map((s) => {
              const d = durumRozeti(s)
              return (
                <Link prefetch={false}
                  key={s.id}
                  href={`/panel/siparisler/${s.id}`}
                  className="block rounded-[6px] border border-[var(--p-line)] bg-[var(--p-surface)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[13px] font-medium">
                      {s.no}
                      {s.notVar && <span title="Sipariş notu var" className="ml-1.5">🎁</span>}
                    </p>
                    <PBadge tone={d.tone}>{d.label}</PBadge>
                  </div>
                  <p className="mt-1 truncate text-[12px] text-[var(--p-ink-soft)]">{s.musteri}</p>
                  <div className="mt-1 flex items-center justify-between text-[12px]">
                    <span className="tabular-nums font-medium">{formatPrice(s.tutar)}</span>
                    <span className="flex items-center gap-1.5 text-[var(--p-muted)]">
                      {s.takipVar && <Truck size={13} className="text-[var(--p-success)]" />}
                      {tarihStr(s.tarih)}
                    </span>
                  </div>
                </Link>
              )
            })}
            {satirlar.length === 0 && (
              <p className="rounded-[6px] border border-[var(--p-line)] bg-[var(--p-surface)] px-4 py-10 text-center text-[13px] text-[var(--p-muted)]">
                Sipariş bulunamadı.
              </p>
            )}
          </div>
        </>
      )}

      {/* ── Müşteri talepleri (salt okunur) ── */}
      {tab === 'talepler' && (
        <div className="space-y-2">
          {talepler.length === 0 && (
            <p className="rounded-[6px] border border-[var(--p-line)] bg-[var(--p-surface)] px-4 py-10 text-center text-[13px] text-[var(--p-muted)]">
              Bekleyen talep yok.
            </p>
          )}
          {talepler.map((t) => {
            // İptal talebinin onayı parayı değil siparişi anlatır: ödenmemişse iade de yoktur.
            const d =
              t.tip === 'cancel' && t.durum === 'approved'
                ? { label: 'Onaylandı, sipariş iptal edildi', tone: 'success' as const }
                : (TALEP_DURUM[t.durum] ?? { label: t.durum, tone: 'neutral' as const })
            return (
              <div key={t.id} className="rounded-[6px] border border-[var(--p-line)] bg-[var(--p-surface)] p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <PBadge tone={t.tip === 'cancel' ? 'danger' : 'warning'}>{TALEP_TIP[t.tip] ?? t.tip}</PBadge>
                  <span className="text-[13px] font-medium">{t.siparisNo}</span>
                  <PBadge tone={d.tone}>{d.label}</PBadge>
                  <span className="ml-auto text-[12px] text-[var(--p-muted)]">{tarihStr(t.tarih)}</span>
                </div>
                <p className="mt-1 text-[12px] text-[var(--p-ink-soft)]">
                  {t.email ?? '—'} · {formatPrice(t.tutar)}
                </p>
                {t.sebep && <p className="mt-1 text-[12px] text-[var(--p-muted)]">Sebep: {t.sebep}</p>}

                {/* Durum akışı: her adımın zaman damgası ve müşteriye giden
                    mailin kimliği (Faz 20). İz siparişin metadata'sında. */}
                {t.tip === 'return' && (
                  <ol className="mt-3 space-y-1.5 border-l border-[var(--p-line)] pl-4">
                    {IADE_ADIMLARI.map(({ adim, etiket }) => {
                      const k = t.iz?.[adim]
                      return (
                        <li key={adim} className="relative text-[12px]">
                          <span
                            className={cn(
                              'absolute -left-[21px] top-1.5 h-2 w-2 rounded-full',
                              k ? 'bg-[var(--p-success)]' : 'bg-[var(--p-line)]'
                            )}
                          />
                          <span className={k ? 'text-[var(--p-ink)]' : 'text-[var(--p-muted)]'}>{etiket}</span>
                          {k && (
                            <span className="ml-2 tabular-nums text-[var(--p-muted)]">
                              {new Date(k.at).toLocaleString('tr-TR', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                                timeZone: 'Europe/Istanbul',
                              })}
                            </span>
                          )}
                          {k?.mailId && (
                            <span className="ml-2 font-mono text-[10px] text-[var(--p-muted)]">
                              mail {String(k.mailId).slice(0, 8)}…
                            </span>
                          )}
                          {k && !k.mailId && k.mailNotu && (
                            <span className="ml-2 text-[10px] text-[var(--p-warning)]">
                              mail gönderilmedi: {k.mailNotu}
                            </span>
                          )}
                          {k?.not && (
                            <span className="ml-2 text-[10px] text-[var(--p-muted)]">{k.not}</span>
                          )}
                        </li>
                      )
                    })}
                  </ol>
                )}

                {iadeHatalari[t.id] && (
                  <p className="mt-2 rounded-[4px] bg-[var(--p-danger-bg)] px-3 py-2 text-[12px] text-[var(--p-danger)]">
                    Kart iadesi başarısız: {iadeHatalari[t.id]}
                  </p>
                )}

                <div className="mt-2 flex flex-wrap gap-2">
                  {t.durum === 'pending' && (
                    <>
                      <PButton variant="ghost" disabled={isleniyor} onClick={() => talepAc(t, 'approve')}>
                        {t.tip === 'return' ? 'Onayla ve iade kodu gönder' : 'Onayla'}
                      </PButton>
                      <PButton variant="danger" disabled={isleniyor} onClick={() => talepAc(t, 'reject')}>
                        Reddet
                      </PButton>
                    </>
                  )}
                  {t.durum === 'cargo_sent' && (
                    <PButton variant="ghost" disabled={isleniyor} onClick={() => talepAc(t, 'received')}>
                      Ürün teslim alındı
                    </PButton>
                  )}
                  {t.durum === 'inspecting' &&
                    (t.havale ? (
                      <>
                        <p className="w-full text-[12px] leading-relaxed text-[var(--p-warning)]">
                          Havaleyle ödendi: {formatPrice(t.tutar)} tutarını müşterinin para gönderdiği hesaba
                          bankadan gönderin, sonra işaretleyin.
                        </p>
                        <PButton variant="primary" disabled={isleniyor} onClick={() => talepAc(t, 'refund_manual')}>
                          Para elle iade edildi
                        </PButton>
                      </>
                    ) : (
                      <>
                        <PButton variant="primary" disabled={isleniyor} onClick={() => talepAc(t, 'refund')}>
                          Parayı iade et
                        </PButton>
                        <PButton variant="ghost" disabled={isleniyor} onClick={() => talepAc(t, 'refund_manual')}>
                          Para elle iade edildi
                        </PButton>
                      </>
                    ))}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Talep onay/red onayı */}
      <PDialog
        open={talepIslem !== null}
        onClose={() => setTalepIslem(null)}
        title={
          talepIslem?.action === 'approve'
            ? talepIslem.talep.tip === 'return'
              ? 'İade kodu gönderilecek'
              : 'Talep onaylanacak'
            : talepIslem?.action === 'received'
              ? 'Ürün teslim alındı işaretlenecek'
              : talepIslem?.action === 'refund'
                ? 'Para iade edilecek'
                : talepIslem?.action === 'refund_manual'
                  ? 'Elle yapılan iade kaydedilecek'
                  : 'Talep reddedilecek'
        }
        footer={
          <>
            <PButton variant="ghost" onClick={() => setTalepIslem(null)}>Vazgeç</PButton>
            <PButton
              variant={talepIslem?.action === 'approve' || talepIslem?.action === 'refund_manual' ? 'primary' : 'danger'}
              onClick={talepUygula}
              disabled={isleniyor}
            >
              {isleniyor ? 'Uygulanıyor…' : 'Evet, uygula'}
            </PButton>
          </>
        }
      >
        <p>
          {talepIslem?.talep.siparisNo} — {TALEP_TIP[talepIslem?.talep.tip ?? ''] ?? talepIslem?.talep.tip}.{' '}
          {talepIslem?.action === 'approve' && talepIslem?.talep.tip === 'cancel'
            ? `Onay siparişi iptal eder, stoku geri yükler; müşteriye iptal e-postası gider. ${
                talepIslem.talep.havale
                  ? 'Havaleyle ödendiği için para otomatik dönmez: tutarı müşterinin hesabına bankadan gönderin, sonra siparişin içinde "Para geri gönderildi"ye basın.'
                  : 'Kartla ödendiyse para karta otomatik geri verilir.'
              }`
            : talepIslem?.action === 'approve'
              ? 'Müşteriye iade kodu ve kargo talimatı e-postayla gönderilir. PARA ŞİMDİ İADE EDİLMEZ — ürün elimize ulaşınca ayrıca iade edeceksiniz.'
              : talepIslem?.action === 'received'
                ? 'Ürünün elinize ulaştığını onaylıyorsunuz. Bu işaret konmadan para iadesi yapılamaz.'
                : talepIslem?.action === 'refund'
                  ? 'Kartla ödendiyse tutar ödeme kuruluşu üzerinden karta tam iade edilir ve müşteriye "iadeniz tamamlandı" e-postası gider. Parayı zaten elle iade ettiyseniz bunu değil "Para elle iade edildi"yi kullanın.'
                  : talepIslem?.action === 'refund_manual'
                    ? talepIslem.talep.havale
                      ? `${formatPrice(talepIslem.talep.tutar)} tutarını müşterinin para gönderdiği hesaba bankadan gönderdiğinizi onaylıyorsunuz. Müşteriye "İadeniz gönderildi" e-postası gider ve talep kapanır.`
                      : 'Parayı ödeme kuruluşunun panelinden zaten iade ettiyseniz kullanın. Karta yeni iade isteği gitmez, müşteriye e-posta gitmez; talep "Para iade edildi" olarak kapanır.'
                    : 'Talep reddedilmiş olarak işaretlenir. Müşteriye kendiliğinden e-posta GİTMEZ: sebebini kendisine yazın ya da arayın.'}
        </p>

        {(talepIslem?.action === 'refund' || talepIslem?.action === 'refund_manual') && (
          <label className="mt-4 flex items-start gap-1.5 rounded-[4px] border border-[var(--p-line)] p-3 text-[12px]">
            <input
              type="checkbox"
              className="mt-0.5"
              checked={stokIade}
              onChange={(e) => setStokIade(e.target.checked)}
            />
            <span>
              İade gelen ürünleri stoka geri ekle
              <span className="block text-[11px] text-[var(--p-muted)]">
                Ürünler satılabilir durumdaysa ve stoka elle eklemediyseniz{' '}
                {talepIslem.action === 'refund_manual' && !talepIslem.talep.havale ? 'işaretleyin' : 'işaretli kalsın'}.
                Küpe ve piercing hiçbir zaman eklenmez: takılmış olabileceği için yeniden satılmaz.
              </span>
            </span>
          </label>
        )}

        {talepIslem?.action === 'approve' && talepIslem.talep.tip === 'return' && (
          <div className="mt-4 space-y-3">
            <div>
              <label className="mb-1 block text-[12px] text-[var(--p-ink-soft)]">
                Kargo firması
                {talepIslem.talep.gidisFirmasi && !talepIslem.talep.kargoFirmasi && (
                  <span className="ml-2 text-[var(--p-muted)]">
                    (gidiş gönderisi: {talepIslem.talep.gidisFirmasi})
                  </span>
                )}
              </label>
              <PSelect value={kargoFirmasi} onChange={(e) => setKargoFirmasi(e.target.value)}>
                <option value="">Seçin…</option>
                {kargoFirmalari.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </PSelect>
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-[var(--p-ink-soft)]">
                İade kodu <span className="text-[var(--p-muted)]">(varsa)</span>
              </label>
              <PInput
                value={iadeKodu}
                onChange={(e) => setIadeKodu(e.target.value)}
                placeholder="Anlaşmalı iade kodunuz — yoksa boş bırakın"
              />
            </div>
            <p className="text-[11px] leading-relaxed text-[var(--p-muted)]">
              Firma, siparişin gidiş gönderisinde kullanılan taşıyıcıdan önerilir; gerekirse
              değiştirin. <strong>Kod zorunlu değil:</strong> boş bırakırsanız müşteriye
              &quot;karşı ödemeli gönderin&quot; talimatı ve iade adresi gider, ücret yine
              bize ait olur. Anlaşmalı iade kodunuz varsa yazın — müşteri şubede yalnız kodu
              söyler. Kod kargo firmasıyla yapılan anlaşmadan gelir; Kargonomi API&apos;sinde
              iade gönderisi ucu yoktur.
            </p>
          </div>
        )}
      </PDialog>

      {/* ── Yarım kalan ödemeler ── */}
      {tab === 'yarim' && (
        <div className="space-y-2">
          {yarimKalan.length === 0 && (
            <p className="rounded-[6px] border border-[var(--p-line)] bg-[var(--p-surface)] px-4 py-10 text-center text-[13px] text-[var(--p-muted)]">
              Yarım kalan ödeme yok — 3DS&apos;te bırakılan siparişler burada görünür.
            </p>
          )}
          {yarimKalan.map((s) => (
            <Link prefetch={false} href={`/panel/siparisler/${s.id}`} key={s.id} className={cn('flex flex-wrap items-center gap-2 rounded-[6px] border border-[var(--p-line)] bg-[var(--p-surface)] p-3 hover:border-[var(--p-ink)]')}>
              <span className="text-[13px] font-medium">{s.no}</span>
              <span className="text-[12px] text-[var(--p-ink-soft)]">{s.musteri}</span>
              <span className="text-[12px] text-[var(--p-ink-soft)]">{s.email ?? '—'}</span>
              <span className="tabular-nums text-[13px]">{formatPrice(s.tutar)}</span>
              <PBadge tone="warning">ödeme tamamlanmadı</PBadge>
              <span className="ml-auto text-[12px] text-[var(--p-muted)]">{tarihStr(s.tarih)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
