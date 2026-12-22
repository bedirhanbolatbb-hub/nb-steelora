import { ImageResponse } from 'next/og'

// 32 pikseldi; arama sonuçlarında ve keskin ekranlarda bulanık kalıyordu (22 Ara
// 2026). Tarayıcı sekmesinin küçük boyları favicon.ico'dadır, iPhone ana ekran
// simgesi public/apple-touch-icon.png'dedir: üçü de aynı işaret.
export const size = { width: 96, height: 96 }
export const contentType = 'image/png'

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: 96,
          height: 96,
          background: '#2A1E1E',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 12,
        }}
      >
        <div
          style={{
            color: '#C89080',
            fontSize: 42,
            fontWeight: 700,
            letterSpacing: -3,
            fontFamily: 'serif',
          }}
        >
          NB
        </div>
      </div>
    ),
    { ...size }
  )
}
