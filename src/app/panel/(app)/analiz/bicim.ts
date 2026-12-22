export const sayi = (n: number) => n.toLocaleString('tr-TR')

/** "24 Kas 14.20" — panel saatleri İstanbul'a göre. */
export const gunSaat = (iso: string | null) =>
  iso
    ? new Date(iso)
        .toLocaleString('tr-TR', {
          timeZone: 'Europe/Istanbul',
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
        .replace(':', '.')
    : '—'
