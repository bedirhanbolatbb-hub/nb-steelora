/**
 * Okuma düşerse bir kez daha dener (22 Ara 2026). Arada yarım saniye beklenir:
 * hemen yapılan ikinci deneme aynı kesintiye denk geliyordu (50 ms). Yine
 * düşerse hata yukarı gider ki sayfa eksik hâliyle önbelleğe yazılmasın.
 */
export async function birDahaDene<T>(oku: () => Promise<T>, beklemeMs = 500): Promise<T> {
  try {
    return await oku()
  } catch {
    await new Promise((r) => setTimeout(r, beklemeMs))
    return oku()
  }
}
