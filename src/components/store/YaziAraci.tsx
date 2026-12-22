'use client'

import dynamic from 'next/dynamic'

/**
 * Rehber yazısının içindeki araçlar (lib/blog/kategori aracaBol). Aracın kodu
 * yalnız onu kullanan yazıda iner: sunucu bileşeninden doğrudan çağrılınca Next
 * parçalamıyor, bütün rehber sayfalarına ekliyordu.
 */
const ARACLAR: Record<string, React.ComponentType> = {
  'yuzuk-olcer': dynamic(() => import('./YuzukOlcer')),
}

export default function YaziAraci({ ad }: { ad: string }) {
  const Arac = ARACLAR[ad]
  return Arac ? <Arac /> : null
}
