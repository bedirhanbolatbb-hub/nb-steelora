import { NextResponse } from 'next/server'
import { isAdminRequest } from '@/lib/admin/requireAdmin'
import { createServiceClient } from '@/lib/supabase/service'
import { toslaKimligi, toslaZamani } from '@/lib/tosla/client'
import { KART_SIPARIS_DESENI, type KartIzi } from '@/lib/tosla/kartOdemesi'
import { type BankaTanimi, bankaTanimi, kartTanisi } from '@/lib/tosla/tani'

/**
 * Kart tanısı (1 Ocak 2027) — yalnız panel oturumu, yalnız okuma.
 *
 *   ?siparis=NBS-…        o denemenin Tosla'daki sonucu, adımları ve kartın bankası
 *   ?bin=404308,521807    bu ilk altı hanelerin bankası ve bize tanımlı oranlar
 *
 * Ne döner, ne dönmez: lib/tosla/tani.ts. Kart bilgisi istemez ve göstermez.
 */
export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** Sırayla sorulur ve az tutulur: Tosla art arda gelen istekleri geri çeviriyor (HTTP
 * 429), müşterinin o andaki ödemesi bu sınıra takılmamalı. */
const AZAMI_BIN = 5

export async function GET(request: Request) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  const kimlik = toslaKimligi()
  if (!kimlik) return NextResponse.json({ error: 'Tosla bilgileri tanımlı değil.' }, { status: 400 })

  const q = new URL(request.url).searchParams
  const binler = (q.get('bin') ?? '').split(',').map((s) => s.trim()).filter((s) => /^\d{6}$/.test(s))
  if (binler.length > 0) {
    const bankalar: BankaTanimi[] = []
    for (const b of [...new Set(binler)].slice(0, AZAMI_BIN)) bankalar.push(await bankaTanimi(kimlik, b))
    return NextResponse.json({ ortam: kimlik.ortam, bankalar })
  }

  const siparisNo = (q.get('siparis') ?? '').trim()
  if (!KART_SIPARIS_DESENI.test(siparisNo)) {
    return NextResponse.json({ error: 'Sipariş numarası ya da ilk altı hane gerekli.' }, { status: 400 })
  }
  const { data: s, error } = await createServiceClient()
    .from('orders')
    .select('created_at, metadata')
    .eq('order_number', siparisNo)
    .maybeSingle()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  const kart = (s?.metadata as { kart?: KartIzi } | null)?.kart
  if (!s || kart?.saglayici !== 'tosla') {
    return NextResponse.json({ error: 'Bu numarayla kart siparişi yok.' }, { status: 404 })
  }
  if (kart.ortam !== kimlik.ortam) {
    return NextResponse.json({ error: `Sipariş ${kart.ortam} ortamında açılmış.` }, { status: 409 })
  }
  const tani = await kartTanisi(kimlik, {
    siparisNo,
    gun: toslaZamani(new Date(kart.oturum_at || s.created_at)).slice(0, 8),
  })
  return NextResponse.json({ ortam: kimlik.ortam, siparis: siparisNo, ...tani })
}
