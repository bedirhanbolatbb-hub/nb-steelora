import { gorselBoyutu } from '@/lib/images'
import { icerikKutusu, kadrajHesapla, urunKutusu } from './odak'
import { EN_COK_OLCEK, type Odak } from './vitrinOdagi'

/** Kart kutusu 4:5; takının çevresinde 1,6 kat pay, en çok ~2 kat yakınlık (Faz 35 kuralı). */
const ORAN = 4 / 5
const PAY = 1.6
const EN_KUCUK = 0.48
const ANALIZ_EN = 240

/** Ham piksellerden kart odağı. Takı bulunamazsa ortadan kırpım. */
export function odakPikselden(piksel: Uint8Array, en: number, boy: number, kanal: number): Odak {
  const k = kadrajHesapla(
    urunKutusu(piksel, en, boy, kanal),
    en,
    boy,
    ORAN,
    PAY,
    EN_KUCUK,
    icerikKutusu(piksel, en, boy, kanal)
  )
  const genislik = k.width / en
  const yukseklik = k.height / boy
  const yuzde = (n: number) => Math.round(Math.max(0, Math.min(1, n)) * 100)
  // CSS karşılığı: dikey konum object-position'dan, yakınlık transform'dan gelir.
  return [
    Math.min(EN_COK_OLCEK, Math.max(1, Math.round(100 / genislik) / 100)),
    yukseklik >= 0.999 ? 50 : yuzde(k.top / boy / (1 - yukseklik)),
    genislik >= 0.999 ? 50 : yuzde(k.left / en / (1 - genislik)),
  ]
}

/** Yalnız tarayıcıda (panel): fotoğrafın küçük hâlini indirir ve odağını bulur. */
export async function odakHesapla(url: string): Promise<Odak> {
  const gorsel = new Image()
  gorsel.crossOrigin = 'anonymous'
  gorsel.src = gorselBoyutu(url, ANALIZ_EN)
  await gorsel.decode().catch(() => {
    throw new Error('Fotoğraf okunamadı; daha sonra yeniden deneyin.')
  })
  const en = Math.min(ANALIZ_EN, gorsel.naturalWidth)
  const boy = Math.round((gorsel.naturalHeight * en) / gorsel.naturalWidth)
  const tuval = document.createElement('canvas')
  tuval.width = en
  tuval.height = boy
  const cizim = tuval.getContext('2d', { willReadFrequently: true })!
  cizim.drawImage(gorsel, 0, 0, en, boy)
  const { data } = cizim.getImageData(0, 0, en, boy)
  return odakPikselden(new Uint8Array(data.buffer), en, boy, 4)
}
