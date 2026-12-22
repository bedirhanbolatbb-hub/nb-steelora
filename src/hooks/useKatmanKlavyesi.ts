'use client'

import { useEffect, useRef, type RefObject } from 'react'

/**
 * Açık katmanların (mobil menü, arama, sepet paneli) klavye sözleşmesi
 * (Faz 11B eksik-arama denetimi).
 *
 * ÖLÇÜLEN KUSURLAR (390px + 1440px, canlı):
 *  · Escape HİÇBİR katmanı kapatmıyordu — arama katmanında klavye
 *    kullanıcısının kapanış yolu yoktu (perde tıklamaları yutuyor, Tab
 *    perdenin arkasındaki sayfaya kaçıyordu). KRİTİK.
 *  · Odak katmana taşınmıyordu: menü açıkken ilk üç Tab arkadaki başlığa
 *    gidiyor, arka sayfa klavyeyle kayıyordu (scrollY 0→851).
 *  · Kapanınca odak açan düğmeye dönmüyordu.
 *
 * Bu kanca üçünü tek yerden çözer:
 *  1) Escape → kapat.
 *  2) Tab, katmanın İÇİNDE döner (odak tuzağı); odak dışarıdaysa içeri alınır.
 *  3) Açılışta odak katmandaki ilk odaklanabilir ögeye (ya da
 *     [data-katman-odak] işaretli ögeye) taşınır; kapanışta açan ögeye döner.
 *
 *  4) Telefonun GERİ tuşu katmanı kapatır (22 Ara 2026). Sepet telefonda
 *     ekranın tamamını kapladığı için müşteri onu ayrı sayfa sanıp geri
 *     basıyordu: ilk basışta hiçbir şey değişmiyor (arkadaki sayfa geri
 *     gidiyordu), ikincide siteden çıkıyordu. Açılışta geçmişe aynı adresli
 *     bir kayıt eklenir; geri tuşu yalnız onu tüketir. Düğmeyle kapanınca
 *     kayıt geri alınır. Katman içindeki bağlantı KatmanBaglantisi ile verilir
 *     (kaydın yerine geçer); düz bağlantıya basıldıysa kayda dokunulmaz —
 *     o sırada geri gitmek başlayan geçişi iptal ederdi.
 *
 * Dinleyici yalnız katman AÇIKKEN takılıdır; katmanlar bu sitede aynı anda
 * tek açık olduğu için (menü tam ekran, arama/sepet birbirini dışlar)
 * yarışma olmaz.
 */

let kayitSirasi = 0

/**
 * Katmanı açan öge. Safari (Mac ve iPhone) dokunulan düğmeye odak VERMEZ;
 * `document.activeElement` gövde kalır, kapanışta odak hiçbir yere dönmezdi.
 * Bu yüzden son basılan öge de hatırlanır (22 Ara 2026).
 */
let sonBasilan: HTMLElement | null = null
if (typeof document !== 'undefined') {
  document.addEventListener(
    'click',
    (e) => {
      sonBasilan =
        e.target instanceof Element ? e.target.closest<HTMLElement>('button, a[href], [tabindex="0"]') : null
    },
    true
  )
}

export function useKatmanKlavyesi(
  acik: boolean,
  kapat: () => void,
  kapRef: RefObject<HTMLElement | null>,
  secenekler?: { ilkOdak?: boolean; gecmis?: boolean }
): void {
  const ilkOdak = secenekler?.ilkOdak ?? true
  // Katman bir önceki sayfadan açık geldiyse kaydı zaten eklenmiştir; ikinci kez
  // eklenirse geri tuşu iki kez basılmak zorunda kalır (süzgeç penceresi).
  const gecmis = secenekler?.gecmis ?? true

  // Çağıranlar `kapat`ı her çizimde yeni işlev olarak veriyor; bağımlılık
  // yapılsaydı her çizimde odak yeniden "Kapat" düğmesine atlardı (sepette "+"
  // basınca klavye ve ekran okuyucu kullanan müşteri yerini kaybediyordu).
  const kapatRef = useRef(kapat)
  const gecmisRef = useRef(gecmis)
  useEffect(() => {
    kapatRef.current = kapat
    gecmisRef.current = gecmis
  })

  useEffect(() => {
    if (!acik) return
    const kimlik = `katman-${++kayitSirasi}`
    const kap = kapRef.current
    let geriyle = false
    let baglantiyla = false
    try {
      if (gecmisRef.current) window.history.pushState({ ...window.history.state, nbKatman: kimlik }, '')
    } catch {
      return
    }
    const geri = () => {
      if (window.history.state?.nbKatman === kimlik) return
      geriyle = true
      kapatRef.current()
    }
    const tikla = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest('a[href]') : null
      if (a && a.getAttribute('target') !== '_blank') baglantiyla = true
    }
    window.addEventListener('popstate', geri)
    kap?.addEventListener('click', tikla, true)
    return () => {
      window.removeEventListener('popstate', geri)
      kap?.removeEventListener('click', tikla, true)
      if (!geriyle && !baglantiyla && window.history.state?.nbKatman === kimlik) window.history.back()
    }
  }, [acik, kapRef])

  useEffect(() => {
    if (!acik) return
    const acilisKabi = kapRef.current
    const aktifOge = document.activeElement
    const acan = aktifOge instanceof HTMLElement && aktifOge !== document.body ? aktifOge : sonBasilan

    const odaklanabilirler = (): HTMLElement[] => {
      const kap = kapRef.current
      if (!kap) return []
      return [
        ...kap.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])'
        ),
      ].filter((el) => {
        const s = getComputedStyle(el)
        return s.display !== 'none' && s.visibility !== 'hidden'
      })
    }

    if (ilkOdak) {
      const kap = kapRef.current
      const hedef =
        kap?.querySelector<HTMLElement>('[data-katman-odak]') ?? odaklanabilirler()[0]
      hedef?.focus()
    }

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        kapatRef.current()
        return
      }
      if (e.key !== 'Tab') return
      const liste = odaklanabilirler()
      if (!liste.length) return
      const kap = kapRef.current
      const aktif = document.activeElement
      const disarida = !kap || !(aktif instanceof Node) || !kap.contains(aktif)
      const ilk = liste[0]
      const son = liste[liste.length - 1]
      if (disarida) {
        e.preventDefault()
        ;(e.shiftKey ? son : ilk).focus()
      } else if (!e.shiftKey && aktif === son) {
        e.preventDefault()
        ilk.focus()
      } else if (e.shiftKey && aktif === ilk) {
        e.preventDefault()
        son.focus()
      }
    }

    // capture: sayfadaki başka dinleyiciler (ör. hero'nun ok tuşları) katman
    // açıkken tuşları görmesin.
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      // Bir sonraki karede: açan düğme o an hâlâ gizli olabilir (telefondaki
      // satın alma çubuğu katman açıkken basılmaz). Odak bu arada başka bir
      // yere verildiyse (yeni sayfa) dokunulmaz.
      requestAnimationFrame(() => {
        const su = document.activeElement
        if (su && su !== document.body && !acilisKabi?.contains(su)) return
        if (acan?.isConnected) acan.focus({ preventScroll: true })
      })
    }
  }, [acik, kapRef, ilkOdak])
}
