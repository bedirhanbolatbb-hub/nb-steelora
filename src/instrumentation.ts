import type { Instrumentation } from 'next'

/** Sunucu bileşeni / uç / ara katman içinde patlayan istekleri Sentry'ye taşır. */
export const onRequestError: Instrumentation.onRequestError = async (hata, istek, baglam) => {
  const { sentrySunucu } = await import('@/lib/izleme/sentrySunucu')
  const Sentry = sentrySunucu()
  Sentry.captureRequestError(hata, istek, baglam)
  await Sentry.flush(2000)
}
