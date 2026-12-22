'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { formatPrice } from '@/lib/utils'
import { borcToplami, type HavaleIadeBorcu } from '@/lib/orders/havaleTakibi'
import { PBadge, PButton, PCard } from '../../_components/ui'
import { PDialog, useToast } from '../../_components/overlays'

export type HavaleBilgisi = {
  durum: string
  tutar: number
  banka: string
  alici: string
  iban: string
  /** Müşteriye söylenen son ödeme günü ("24 Aralık Perşembe"); ödeme beklenmiyorsa null. */
  sonGun: string | null
  /** O günün üzerinden geçen gün (0 = süre sürüyor). */
  gecikmeGunu: number
  /** Müşterinin hesabına bankadan geri gönderilecek tutarlar (iptal, çıkarılan ürün). */
  iadeBorclari: HavaleIadeBorcu[]
  onaylandi: string | null
  indirim: { oran: number; tutar: number } | null
}

const ts = (t: string | null) =>
  t ? new Date(t).toLocaleString('tr-TR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul' }) : '—'

/**
 * Panel · havale/EFT siparişi (7 Kas 2026).
 *
 * Para hesaba geçince BB "Ödeme geldi, onayla"ya basar: sipariş ödendi olur,
 * stok düşer, Trendyol stoğu yazılır, müşteriye onay maili gider (kart
 * ödemesiyle aynı zincir). Ödenmiş havale siparişinde para iadesi otomatik
 * DEĞİLDİR — müşterinin ödeme yaptığı hesaba bankadan geri gönderilir. Sipariş
 * iptal edildiyse ya da ürün çıkarıldıysa geri gidecek tutar burada durur;
 * gönderilince "Para geri gönderildi" ile kapanır (22 Ara 2026).
 */
export default function HavaleBlogu({
  siparisId,
  siparisNo,
  h,
  stokEksik = [],
}: {
  siparisId: string
  siparisNo: string
  h: HavaleBilgisi
  /** Stoğu yetmeyen ürünlerin adları; onay penceresinde uyarılır. */
  stokEksik?: string[]
}) {
  const router = useRouter()
  const { push: toast } = useToast()
  const [acik, setAcik] = useState<'onay' | 'iade' | null>(null)
  const [isleniyor, setIsleniyor] = useState(false)
  const bekliyor = h.durum === 'pending'
  const geriGidecek = borcToplami(h.iadeBorclari)

  const uygula = async () => {
    if (!acik) return
    setIsleniyor(true)
    try {
      const res = await fetch(`/api/panel/orders/${siparisId}/havale-${acik}`, { method: 'POST' })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(d.error || 'İşlem yapılamadı')
      toast(
        acik === 'onay'
          ? 'Ödeme onaylandı — stok düştü, müşteriye onay maili gidiyor'
          : `${formatPrice(d.tutar)} geri gönderildi olarak işaretlendi${d.mailGonderildi ? ' · müşteriye bildirildi' : ' · müşteriye e-posta GİTMEDİ'}`,
        'success'
      )
      setAcik(null)
      router.refresh()
    } catch (e) {
      toast(e instanceof Error ? e.message : 'İşlem yapılamadı', 'danger')
    }
    setIsleniyor(false)
  }

  return (
    <PCard title="Havale / EFT">
      <div className="mb-2 flex items-center gap-2">
        {bekliyor ? (
          <PBadge tone={h.gecikmeGunu > 0 ? 'danger' : 'warning'}>
            {h.gecikmeGunu > 0 ? `Ödeme süresi geçti · ${h.gecikmeGunu} gün` : 'Ödeme bekleniyor'}
          </PBadge>
        ) : h.onaylandi ? (
          <PBadge tone="success">Ödeme onaylandı · {ts(h.onaylandi)}</PBadge>
        ) : (
          <PBadge tone="neutral">Ödeme gelmeden iptal edildi</PBadge>
        )}
      </div>
      <dl className="space-y-1 text-[13px]">
        <div className="flex justify-between gap-3"><dt className="text-[var(--p-muted)]">{bekliyor || h.onaylandi ? 'Beklenen tutar' : 'Sipariş tutarı'}</dt><dd className="font-semibold tabular-nums">{formatPrice(h.tutar)}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-[var(--p-muted)]">Açıklama</dt><dd className="font-medium">{siparisNo}</dd></div>
        <div className="flex justify-between gap-3"><dt className="text-[var(--p-muted)]">Hesap</dt><dd className="text-right">{h.alici} · {h.banka}</dd></div>
        {h.indirim && (
          <div className="flex justify-between gap-3"><dt className="text-[var(--p-muted)]">Havale indirimi</dt><dd className="tabular-nums">%{h.indirim.oran} · −{formatPrice(h.indirim.tutar)}</dd></div>
        )}
        {h.sonGun && (
          <div className="flex justify-between gap-3"><dt className="text-[var(--p-muted)]">Son ödeme günü</dt><dd>{h.sonGun}</dd></div>
        )}
      </dl>
      {bekliyor ? (
        <>
          <p className="mt-3 text-[12px] text-[var(--p-muted)]">
            Hesabınızda bu tutarı ve açıklamayı görünce onaylayın. Ödeme gelmezse durum akışından siparişi iptal edin.
          </p>
          <div className="mt-3 flex justify-end">
            <PButton onClick={() => setAcik('onay')}>Ödeme geldi, onayla</PButton>
          </div>
        </>
      ) : geriGidecek > 0 ? (
        <div className="mt-3 rounded-[4px] bg-[var(--p-warning-bg)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--p-ink)]">
          <p className="font-semibold text-[var(--p-warning)]">Geri gönderilecek: {formatPrice(geriGidecek)}</p>
          <ul className="mt-1">
            {h.iadeBorclari.map((b, i) => (
              <li key={i}>
                {formatPrice(b.tutar)} · {b.neden === 'iptal' ? 'sipariş iptal edildi' : `çıkarılan ürün${b.ad ? `: ${b.ad}` : ''}`}
              </li>
            ))}
          </ul>
          <p className="mt-1">
            Tutarı müşterinin para gönderdiği hesaba bankadan gönderin, sonra işaretleyin; müşteriye e-posta gider.
          </p>
          <div className="mt-2 flex justify-end">
            <PButton onClick={() => setAcik('iade')}>Para geri gönderildi</PButton>
          </div>
        </div>
      ) : (
        h.onaylandi && (
          <p className="mt-3 rounded-[4px] bg-[var(--p-bg)] px-3 py-2 text-[12px] text-[var(--p-muted)]">
            İade gerekirse para otomatik dönmez: ödemeyi müşterinin para gönderdiği hesaba bankadan geri gönderin.
          </p>
        )
      )}

      <PDialog
        open={acik !== null}
        onClose={() => setAcik(null)}
        title={acik === 'iade' ? 'Para geri gönderildi mi?' : 'Havale ödemesini onayla'}
        footer={
          <div className="flex justify-end gap-2">
            <PButton variant="ghost" onClick={() => setAcik(null)} disabled={isleniyor}>Vazgeç</PButton>
            <PButton onClick={uygula} disabled={isleniyor}>
              {isleniyor ? 'Kaydediliyor…' : acik === 'iade' ? 'Evet, parayı gönderdim' : 'Evet, ödeme geldi'}
            </PButton>
          </div>
        }
      >
        <p className="text-[13px] text-[var(--p-ink-soft)]">
          {acik === 'iade'
            ? `${formatPrice(geriGidecek)} tutarını müşterinin para gönderdiği hesaba bankadan gönderdiğinizi onaylıyorsunuz (${siparisNo}). Bu düğme para göndermez, yalnız kaydeder; müşteriye "İadeniz gönderildi" e-postası gider. Bu adım geri alınamaz.`
            : `${formatPrice(h.tutar)} tutarındaki ödemenin (${siparisNo}) hesabınıza geçtiğini onaylıyorsunuz. Sipariş ödendi olur, stok düşer ve müşteriye onay maili gider. Bu adım geri alınamaz.`}
        </p>
        {acik === 'onay' && stokEksik.length > 0 && (
          <p className="mt-2 text-[13px] font-medium text-[var(--p-danger)]">
            Stoğu yetmiyor: {stokEksik.join(', ')}. Ürün elinizde yoksa onaylamayın.
          </p>
        )}
      </PDialog>
    </PCard>
  )
}
