import { CAYMA_SURESI_GUN, GERI_ODEME_GUN } from './sozlesme'
import { RENK_GARANTISI_AY, RENK_GARANTISI_SATIRI } from './renkGarantisi'
import { saticiPuaniCumlesi, type SaticiPuani } from '@/lib/metin/saticiPuani'
import { FREE_SHIPPING_LABEL, GONDERIM_BOLGESI, TESLIM_CUMLESI } from '@/lib/shipping'
import { CELIK_KAPLAMA_METNI, CELIK_SU_METNI, materialNote } from '@/lib/catalog/material'

/**
 * Sık sorulan sorular (Faz 11A).
 *
 * KURAL: cevaplar YALNIZ zaten yayında olan metinlerden türer —
 *  · bakım cümleleri  → lib/catalog/material.ts (materialCare; çelik + su cevabı
 *    CELIK_SU_METNI — 22 Ara 2026'dan beri sitede tek cevap budur)
 *  · iade süreleri    → lib/legal/sozlesme.ts (tek kaynak)
 *  · kargo ifadesi    → lib/shipping.ts
 *  · renk garantisi   → lib/legal/renkGarantisi.ts (27 Ara 2026)
 * YENİ VAAT YAZILMAZ. Sitede karşılığı olmayan bir söz (başka garanti süresi,
 * hediye paketi, hijyen mührü) buraya GİRMEZ.
 *
 * HİJYEN MÜHRÜ ÖZELLİKLE YOK: mühür kullanmama kararı verildi, dolayısıyla
 * "mühürle gönderilir" demek yalan olurdu. 25 Kas 2026: hukuk sayfaları,
 * sipariş e-postası ve piercing kategori cümlesi de bu karara uyduruldu —
 * küpe ve piercing diğer ürünler gibi iade edilir; tek istisna kişiye özel
 * hazırlanan ürünlerdir (lib/legal/__testler__/iadeMetni.test.mts).
 * Aynı gün iade cevabındaki geri ödeme süresi de sözleşmeyle eşitlendi:
 * süre "ürün bize ulaştıktan sonra" değil, ürünün iade kargosuna teslim
 * edildiği günden işler (MSY m.12/1; sözleşme ve /kargo-ve-iade böyle yazar).
 *
 * Aynı liste üç yerde kullanılır: /sss sayfası, FAQPage şeması ve ürün
 * sayfasındaki akordeon — üçü ayrışmasın diye tek kaynak.
 */

export type SssSorusu = { soru: string; cevap: string }

const SSS_PARFUM_SORUSU = 'Parfüm ve kozmetik ürünlerle birlikte kullanabilir miyim?'
const SSS_SU_SORUSU = 'Duşta, denizde ya da havuzda takabilir miyim?'
const SSS_NIKEL_SORUSU = 'Metale duyarlı ciltte takılır mı?'
const SSS_KARARMA_SORUSU = 'Çelik takı kararır mı?'
const SSS_GARANTI_SORUSU = 'Renk için garanti veriyor musunuz?'
const CELIK_NIKEL_METNI = '316L çelik nikel içerir; nikel hassasiyetiniz varsa bunu göz önünde bulundurun.'
const PARFUM_ORTAK =
  'Parfümü ve kozmetiği takınızı takmadan önce uygulayın, kuruduktan sonra takınızı takın.'

/** Ürün sayfası akordeonunda da gösterilecek kısa küme. */
export const SSS_URUN: SssSorusu[] = [
  {
    soru: SSS_KARARMA_SORUSU,
    cevap: `316L paslanmaz çelik gövde gündelik su ve ter temasına dayanıklıdır. ${CELIK_KAPLAMA_METNI} Kaplama pirinç ürünlerde kaplama yüzeyini korumak için parfüm, deniz ve havuz suyuyla temastan kaçının ve ürünü kuru bir bezle silin. Her ürünün malzemesi ve bakım bilgisi kendi sayfasında yazar.`,
  },
  {
    soru: SSS_SU_SORUSU,
    cevap: `${CELIK_SU_METNI} Kaplama pirinç ürünleri ve boncuk/doğal taş içeren parçaları deniz ve havuz suyundan uzak tutmanızı öneririz; boncuklu yüzeyler suyla uzun temasta matlaşabilir.`,
  },
  {
    soru: SSS_PARFUM_SORUSU,
    cevap: `${PARFUM_ORTAK} Doğrudan temastan kaçınmak kaplamanın ömrünü uzatır.`,
  },
  // 22 Ara 2026: hassas ciltli müşterinin sorusu sitede yanıtsızdı. "Nikelsiz"
  // ya da "alerji yapmaz" YAZILMAZ: 316L nikel içerir, elimizde test belgesi yok.
  {
    soru: SSS_NIKEL_SORUSU,
    cevap: `${CELIK_NIKEL_METNI} Kaplama pirinç ürünlerde kaplama aşınınca alttaki metal tene değer; metal alerjiniz varsa kullanmadan önce dermatoloğunuza danışmanızı öneririz.`,
  },
  {
    soru: 'Hediye paketi var mı?',
    cevap:
      'Her sipariş ücretsiz hediye kutusunda özenle paketlenir; ayrıca ücret ya da seçim gerekmez. Ödeme adımındaki "Hediye Notu" alanına 300 karaktere kadar not bırakabilirsiniz, notunuz paketin içine konur.',
  },
  {
    soru: 'İade ve değişim nasıl işliyor?',
    cevap:
      `Teslim aldığınız günden itibaren ${CAYMA_SURESI_GUN} gün içinde hiçbir gerekçe göstermeden cayma hakkınızı kullanabilirsiniz. Talebinizi üye olmadan Kargo Takip sayfasından (sipariş numaranız ve e-posta adresinizle), üyeyseniz Hesabım → Siparişlerim ekranından oluşturursunuz; kullanacağınız kargo firmasını ve iade kodunu e-posta ile bildiririz. İade kargo ücreti bize aittir; hiçbir hâlde sizden talep etmeyiz. Ürünü iade kargosuna teslim ettiğiniz tarihten itibaren en geç ${GERI_ODEME_GUN} gün içinde ödemeniz iade edilir. Kusurlu, hasarlı ya da yanlış ürün gelirse ücretsiz değiştiririz ya da bedelini iade ederiz; seçim sizindir.`,
  },
]

const SSS_HEDIYE = SSS_URUN[4]
const SSS_IADE = SSS_URUN[5]

/**
 * Ürün sayfasının soruları — ÜRÜNÜN KENDİ MALZEMESİNE göre (24 Kas 2026
 * tasarım denetimi).
 *
 * KUSUR: kaplama pirinç bir ürünün sayfasında ilk soru "Çelik takı kararır
 * mı?" idi ve cevap çelikle başlıyordu; müşteri elindeki ürünün cevabını
 * ikinci cümlede arıyordu, bir kısmı da ürünü çelik sanıyordu.
 *
 * Cevaplar yine yalnız yayındaki bakım cümlelerinden (materialCare ve yukarıdaki
 * genel küme) türer; kaplamalı ürün için tek ek, rengin zamanla değişebileceğini
 * açıkça söylemektir — bu bir vaat değil, beklentiyi doğru kuran bir uyarıdır.
 * Malzemesi bilinmeyen üründe genel küme aynen kalır.
 *
 * Son soru ödeme: ürün sayfasında "nasıl ödeyeceğim?" yanıtsızdı.
 */
export function sssUrun(
  malzeme: string | null | undefined,
  kartAcik: boolean,
  /** lib/catalog/urunBilgisi `urunKunyesi` — ürünün kendi metninden okunan iki bilgi. */
  urun: { altinRengi?: boolean; gumusCivi?: boolean; renkGarantisi?: boolean } = {},
  puan: SaticiPuani | null = null
): SssSorusu[] {
  // Mağazaya dair iki soru, ürünün sorularından sonra.
  const magaza: SssSorusu[] = [
    { soru: 'Nasıl ödeme yapabilirim?', cevap: odemeCevabi(kartAcik) },
    { soru: SSS_GUVEN_SORUSU, cevap: guvenCevabi(kartAcik, puan) },
  ]
  const civi = urun.gumusCivi ? ' Küpenin çivisi 925 ayar gümüştür.' : ''

  if (malzeme === 'stainless_steel') {
    return [
      {
        soru: 'Bu ürün kararır mı?',
        cevap: urun.altinRengi
          ? `Gövdesi 316L paslanmaz çeliktir; gündelik su ve ter temasına dayanıklıdır. ${CELIK_KAPLAMA_METNI}`
          : 'Gövdesi 316L paslanmaz çeliktir; gündelik su ve ter temasına dayanıklıdır. Rengini korumak için parfüm, krem ve temizlik ürünleriyle temas ettirmeyin; kullandıktan sonra yumuşak, kuru bir bezle silin.' +
            (urun.renkGarantisi
              ? ` Teslimden itibaren ${RENK_GARANTISI_AY} ay içinde kararırsa aynısını ücretsiz göndeririz; koşullar Kargo, İade ve Değişim sayfasındadır.`
              : ''),
      },
      { soru: SSS_SU_SORUSU, cevap: CELIK_SU_METNI },
      { soru: SSS_PARFUM_SORUSU, cevap: PARFUM_ORTAK },
      {
        soru: SSS_NIKEL_SORUSU,
        cevap: `${CELIK_NIKEL_METNI}${civi}`,
      },
      SSS_HEDIYE,
      SSS_IADE,
      ...magaza,
    ]
  }

  if (malzeme === 'plated_brass') {
    return [
      {
        soru: 'Bu ürünün rengi zamanla değişir mi?',
        cevap: `Bu ürün kaplama pirinçtir. ${materialNote(malzeme, urun.gumusCivi)} Kaplamalı takılarda renk; ter, su, parfüm ve kimyasallarla temas ettikçe zamanla değişebilir. Parfüm, deniz ve havuz suyundan uzak tutup kuru bir bezle sildiğinizde kaplama daha uzun korunur.`,
      },
      {
        soru: SSS_SU_SORUSU,
        cevap:
          'Önermiyoruz. Kaplamalı ürünleri deniz ve havuz suyundan uzak tutun; duştan önce çıkarmanız kaplamanın ömrünü uzatır.',
      },
      {
        soru: SSS_PARFUM_SORUSU,
        cevap: `${PARFUM_ORTAK} Kaplamalı ürünlerde doğrudan temastan kaçınmak kaplamanın ömrünü uzatır.`,
      },
      {
        soru: SSS_NIKEL_SORUSU,
        cevap: `Metale karşı hassasiyetiniz varsa kullanmadan önce bunu göz önünde bulundurun; bu ürünün gövdesi kaplama pirinçtir.${civi}`,
      },
      SSS_HEDIYE,
      SSS_IADE,
      ...magaza,
    ]
  }

  if (malzeme === 'beaded') {
    return [
      {
        soru: 'Bu ürün suyla temas edebilir mi?',
        cevap:
          'Boncuk ve doğal taş yüzeyler suyla uzun temasta matlaşabilir. Deniz ve havuz suyundan uzak tutun, kuru bir bezle silin.',
      },
      {
        soru: SSS_PARFUM_SORUSU,
        cevap: `${PARFUM_ORTAK} Boncuk ve doğal taş yüzeyleri parfümle doğrudan temastan koruyun.`,
      },
      SSS_HEDIYE,
      SSS_IADE,
      ...magaza,
    ]
  }

  return [...SSS_URUN, ...magaza]
}

const SSS_GUVEN_SORUSU = 'Bu mağazaya nasıl güvenebilirim?'

/**
 * Markanın adıyla sorulan hâli (25 Ara 2026): asistanlara ve Google'a "NB
 * Steelora güvenilir mi" diye soruluyor. Yalnız /sss ve /llms.txt'te; ürün
 * sayfasında müşteri zaten mağazanın içindedir. Tescil cümlesi /hakkimizda ile aynı.
 */
export const SSS_MARKA_SORUSU = 'NB Steelora güvenilir mi?'
export const markaCevabi = (kartAcik: boolean, puan: SaticiPuani | null) =>
  `NB Steelora, Mersin'den satış yapan tescilli bir takı markasıdır (TÜRKPATENT tescil no 2025 163503). ${guvenCevabi(kartAcik, puan)}`

/**
 * Tanınmayan mağazanın ilk sorusu (22 Ara 2026). Yeni iddia yok: hepsi sitede
 * zaten yazan, müşterinin kendisinin doğrulayabileceği bilgiler. Puan panelden
 * gelir (lib/metin/saticiPuani); boş, düşük ya da eskiyse cümle hiç yazılmaz.
 */
export function guvenCevabi(kartAcik: boolean, puan: SaticiPuani | null): string {
  return [
    'Satıcının unvanı, adresi, telefonu ve ETBİS kaydı her sayfanın altında yazar.',
    puan && `NB STEELORA adıyla Trendyol'da da satış yapıyoruz. ${saticiPuaniCumlesi(puan)}`,
    kartAcik && "Kart bilgilerinizi bu sitede değil, Tosla'nın ödeme sayfasında girer, ödemeyi 3D Secure ile onaylarsınız.",
    `Ürünü teslim aldıktan sonra ${CAYMA_SURESI_GUN} gün içinde gerekçe göstermeden iade edebilirsiniz; iade kargo ücreti bize aittir.`,
  ]
    .filter(Boolean)
    .join(' ')
}

/** Panelde garanti kapsamına alınmış ürün yoksa eski, garantisiz cevap verilir. */
const garantiCevabi = (garantiVar: boolean): string =>
  (garantiVar
    ? `Sayfasında "${RENK_GARANTISI_SATIRI}" yazan gümüş renkli 316L çelik ürünlerde evet: teslimden itibaren ${RENK_GARANTISI_AY} ay içinde kararırsa aynısını ücretsiz göndeririz, stokta yoksa bedelini iade ederiz; eski ürünü geri istemeyiz. Garanti yalnız bu siteden verilen siparişlerde geçerlidir. Altın renkli çelikte, kaplama pirinçte ve sayfasında bu satır bulunmayan ürünlerde renk için süre garantisi vermiyoruz.`
    : 'Hayır, renk için süre garantisi vermiyoruz. Altın renkli çelikte ve kaplama pirinçte renk kaplamadan gelir ve zamanla incelebilir.') +
  ` Ürünü teslim aldığınız günden itibaren ${CAYMA_SURESI_GUN} gün içinde iade edebilirsiniz; ayıplı ürüne ilişkin yasal haklarınız saklıdır.`

/** Ödeme dışındaki sorular — ödeme cevabı aşağıdaki `sssTamami` ile eklenir. */
const SSS_TAMAMI_SABIT: SssSorusu[] = [
  ...SSS_URUN,
  // 25 Kas 2026: takı alışverişinde en sık sorulan iade sorusu. Cevap
  // /kargo-ve-iade sayfasındaki cümlenin aynısıdır — yeni vaat değil.
  {
    soru: 'Küpe ve piercing iade edilebilir mi?',
    cevap: `Evet. Küpe ve piercing dâhil tüm ürünlerde, teslim aldığınız günden itibaren ${CAYMA_SURESI_GUN} gün içinde cayma hakkınızı kullanabilirsiniz; ambalajı açmanız bu hakkı etkilemez. Cayma hakkı yalnızca kişiye özel hazırlanan ürünlerde kullanılamaz.`,
  },
  {
    soru: 'Harfli takılar iade edilebilir mi?',
    cevap: `Evet. Harfler siparişe göre hazırlanmaz, hazır seçeneklerdir; ürünü teslim aldığınız günden itibaren ${CAYMA_SURESI_GUN} gün içinde iade edebilirsiniz.`,
  },
  {
    soru: 'Kargo ücreti var mı?',
    cevap: `${FREE_SHIPPING_LABEL}. Sipariş tutarına bakılmaksızın kargo bizden.`,
  },
  {
    soru: 'Siparişimi nasıl takip ederim?',
    cevap:
      'Siparişiniz kargoya verildiğinde takip numarasını e-posta ile gönderiyoruz. Kargo Takip sayfasından sipariş numaranız ve e-posta adresinizle ya da doğrudan takip kodunuzla durumu görebilirsiniz.',
  },
  {
    soru: 'Ürünlerin malzemesi ne?',
    cevap:
      'Katalogdaki malzemeler 316L paslanmaz çelik, kaplama pirinç ve boncuk & doğal taştır. Kaplama pirinç ürünler bijuteridir; altın ya da gümüş değildir. Her ürünün malzemesi kendi sayfasında yazılıdır.',
  },
]

/**
 * "Nasıl ödeme yapabilirim?" cevabı (12 Kas 2026). Kart (Tosla) açık mı
 * sorusunu çağıran sunucudan verir (lib/tosla/client `kartOdemesiAcikMi`);
 * bu dosya ortam değişkeni okumaz, yalnız iki doğru metinden birini seçer.
 */
export function odemeCevabi(kartAcik: boolean): string {
  if (kartAcik) {
    return 'Kartla ya da havale/EFT ile ödeyebilirsiniz. Kartla ödemede kart bilgilerinizi Tosla\'nın güvenli ödeme sayfasında girersiniz; ödeme 3D Secure ile tek çekim alınır, kart numaranızın tamamı ve güvenlik kodunuz bize ulaşmaz ve ödemeniz onaylanınca siparişiniz hazırlanmaya başlar. Havale/EFT\'yi seçerseniz siparişi onayladığınızda alıcı, banka, IBAN ve tutar ekranda ve e-postanızda yer alır; açıklamaya sipariş numaranızı yazmanız yeterli. Hesap sahibi, sitedeki satıcı bilgisiyle aynı kişidir. Taksit ve kapıda ödeme seçeneğimiz bulunmuyor.'
  }
  return 'Şu an ödemeler havale/EFT ile alınıyor. Siparişi onayladığınızda alıcı, banka, IBAN ve tutar ekranda ve e-postanızda yer alır; açıklamaya sipariş numaranızı yazmanız yeterli. Ödemeniz hesabımıza geçince siparişiniz onaylanır ve hazırlanır. Hesap sahibi, sitedeki satıcı bilgisiyle aynı kişidir; kart bilgisi istenmez. Kartla ödemek isterseniz ürünlerimiz Trendyol mağazamızda (NB STEELORA) da satışta. Kapıda ödeme seçeneğimiz bulunmuyor.'
}

/**
 * /sss sayfasında gösterilen tam liste.
 *
 * 24 Kas 2026 tasarım denetimi: müşteri panelinde yanıtsız kalan üç soru
 * eklendi (teslim süresi, üyesiz sipariş, taksit/kapıda ödeme). Hepsi yayındaki
 * metinlerin kısa hâli: süre lib/shipping'den, üyesiz sipariş ve takip
 * kargo-ve-iade sayfasından, ödeme `odemeCevabi` ile aynı gerçeklerden.
 */
export function sssTamami(kartAcik: boolean, puan: SaticiPuani | null = null, garantiVar = false): SssSorusu[] {
  return [
    ...SSS_TAMAMI_SABIT,
    { soru: SSS_GARANTI_SORUSU, cevap: garantiCevabi(garantiVar) },
    {
      soru: 'Siparişim ne zaman gelir?',
      cevap: `${TESLIM_CUMLESI} Tahmini teslim tarihini ürün sayfasında ve sepetinizde görürsünüz. ${GONDERIM_BOLGESI}.`,
    },
    {
      soru: 'Üye olmadan sipariş verebilir miyim?',
      cevap:
        'Evet. Ödeme sayfasında bilgilerinizi yazmanız yeterlidir. Siparişinizi de üye olmadan, Kargo Takip sayfasından sipariş numaranız ve e-posta adresinizle izleyebilirsiniz.',
    },
    { soru: 'Nasıl ödeme yapabilirim?', cevap: odemeCevabi(kartAcik) },
    {
      soru: 'Taksit ya da kapıda ödeme var mı?',
      cevap: kartAcik
        ? 'Şu an yok. Kartla tek çekim ya da havale/EFT ile ödeyebilirsiniz.'
        : 'Şu an yok. Ödemeler havale/EFT ile alınıyor.',
    },
    { soru: SSS_MARKA_SORUSU, cevap: markaCevabi(kartAcik, puan) },
  ]
}

/** /llms.txt'e düz metin giren sorular: asistanlara en çok sorulanlar, cevaplar /sss ile aynı. */
export function asistanSorulari(kartAcik: boolean, puan: SaticiPuani | null, garantiVar = false): SssSorusu[] {
  const hepsi = sssTamami(kartAcik, puan, garantiVar)
  return [SSS_MARKA_SORUSU, SSS_KARARMA_SORUSU, SSS_GARANTI_SORUSU, SSS_SU_SORUSU, SSS_NIKEL_SORUSU].flatMap((soru) =>
    hepsi.filter((s) => s.soru === soru)
  )
}
