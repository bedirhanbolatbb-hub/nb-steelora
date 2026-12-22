'use client'

import Link from 'next/link'
import { Printer, Mail } from 'lucide-react'
import { dugmeSinifi } from '@/components/ui/Button'

/**
 * Cayma formu için üç kısa yol: sitede talep aç, e-posta ile gönder, yazdır.
 * Form doldurmak ZORUNLU DEĞİL (MSY m.11/2) — bu düğmeler yalnız kolaylık.
 * Sitede talep en kısa yoldur ve üyelik istemez (22 Ara 2026'da eklendi).
 */
export default function CaymaFormuAraclar({ eposta }: { eposta: string }) {
  const konu = encodeURIComponent('Cayma hakkı bildirimi')
  const govde = encodeURIComponent(
    [
      'Bu formla aşağıdaki ürünün satışına ilişkin sözleşmeden cayma hakkımı kullandığımı beyan ederim.',
      '',
      'Sipariş numarası:',
      'Sipariş tarihi veya teslim tarihi:',
      'Cayma hakkına konu ürün:',
      'Ürün bedeli:',
      'Adım ve soyadım:',
      'Adresim:',
      'Tarih:',
    ].join('\n')
  )

  // `!`: hukuk sayfası düzeni içindeki her bağlantıyı altın ve altı çizili yapar;
  // koyu düğmede yazı okunmuyordu. Düğme olan bağlantı kendi rengini korur.
  return (
    <div className="not-prose my-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
      <Link
        prefetch={false}
        href="/kargo-takip"
        className={dugmeSinifi('primary', 'md', 'text-white! no-underline!')}
      >
        Sitede iade talebi aç
      </Link>
      <a
        href={`mailto:${eposta}?subject=${konu}&body=${govde}`}
        className={dugmeSinifi('outline', 'md', 'gap-2 text-ink! no-underline! hover:text-bg!')}
      >
        <Mail size={14} /> E-posta ile gönder
      </a>
      <button
        type="button"
        onClick={() => window.print()}
        className={dugmeSinifi('outline', 'md', 'gap-2')}
      >
        <Printer size={14} /> Yazdır
      </button>
    </div>
  )
}
