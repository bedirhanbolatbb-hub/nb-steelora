'use client'

import type { CSSProperties } from 'react'
import HataEkrani from '@/components/store/HataEkrani'

/**
 * Mağaza kabuğu (menü, sepet paneli), panel ya da kök yerleşim çizilemediğinde
 * gelen son ekran (22 Ara 2026). Ayrı bir app/error.tsx yok: aynı ekranı bir kez
 * daha her sayfaya indirtirdi.
 *
 * Kendi belgesini kurar. Sitenin biçem dosyası belgede kalır ama yazı tipi
 * değişkenleri kök yerleşimle gider, burada yeniden verilir; biçem hiç inmemişse
 * de okunaklı kalsın diye gövdenin temel biçemi satır içindedir.
 */
export default function KokHatasi({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="tr" style={{ '--font-display': 'Playfair Display', '--font-sans': 'Inter' } as CSSProperties}>
      <head>
        <title>Sayfa yüklenemedi | NB Steelora</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body style={{ margin: 0, background: '#FAF8F4', color: '#1C1A17', fontFamily: 'system-ui, sans-serif', textAlign: 'center' }}>
        <p className="pt-12 font-heading text-[22px] tracking-[0.2em]">NB STEELORA</p>
        <HataEkrani error={error} />
      </body>
    </html>
  )
}
