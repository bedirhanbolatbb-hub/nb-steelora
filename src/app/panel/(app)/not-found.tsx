import { PCard } from './_components/ui'

/** Silinmiş sipariş, ürün ya da üye kaydının eski bağlantısı (Next'in kendi 404'ü İngilizce). */
export default function PanelKayitYok() {
  return (
    <div className="mx-auto max-w-xl">
      <PCard title="Kayıt bulunamadı">
        <p className="text-[13px] leading-relaxed text-[var(--p-ink-soft)]">
          Bu kayıt silinmiş ya da adresi değişmiş olabilir. Menüden listeye dönebilirsiniz.
        </p>
      </PCard>
    </div>
  )
}
