'use client'

import { useState } from 'react'
import { PButton, PCard, PTextarea } from '../_components/ui'
import { useToast } from '../_components/overlays'

/**
 * Panel · Kartla ödeme notu (1 Ocak 2027).
 *
 * Ödeme ekranında "Kartla öde" seçili iken görünür. Bir bankanın kartlarında
 * ödeme geçmiyorsa müşteri bunu denemeden önce öğrenir; sorun bitince boşaltılır.
 */
export default function KartNotuKarti({ not, sinir }: { not: string; sinir: number }) {
  const { push: toast } = useToast()
  const [metin, setMetin] = useState(not)
  const [kaydediliyor, setKaydediliyor] = useState(false)

  const kaydet = async () => {
    setKaydediliyor(true)
    try {
      const res = await fetch('/api/panel/odeme-ayarlari', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kartNotu: metin }),
      })
      const d: { error?: string; kartNotu?: string } = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(d.error || 'Kaydedilemedi')
      setMetin(d.kartNotu ?? '')
      toast(d.kartNotu ? 'Not kaydedildi, ödeme ekranında görünüyor' : 'Not kaldırıldı', 'success')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Kaydedilemedi', 'danger')
    }
    setKaydediliyor(false)
  }

  return (
    <PCard title="Kartla ödeme notu">
      <p className="mb-3 text-[13px] text-[var(--p-ink-soft)]">
        Müşteri ödeme adımında &quot;Kartla öde&quot;yi seçtiğinde bu cümleyi görür. Bazı kartlarda ödeme
        geçmiyorsa buraya yazın; sorun bitince kutuyu boşaltıp kaydedin, not kaybolur.
      </p>
      <label className="text-[12px] text-[var(--p-muted)]">
        Not (en çok {sinir} karakter)
        <PTextarea value={metin} onChange={(e) => setMetin(e.target.value)} maxLength={sinir} rows={3} />
      </label>
      <div className="mt-3 flex justify-end">
        <PButton onClick={kaydet} disabled={kaydediliyor}>
          {kaydediliyor ? 'Kaydediliyor…' : 'Kaydet'}
        </PButton>
      </div>
    </PCard>
  )
}
