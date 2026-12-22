import * as Sentry from '@sentry/nextjs'
import { SENTRY_ORTAK } from './sentryOrtak'

/**
 * Sunucu tarafı Sentry — yalnız HATA OLUNCA yüklenir (22 Ara 2026).
 *
 * Bu dosya statik içe aktarılmaz: SDK (1,7 MB) her işlev örneğinin soğuk
 * açılışında, tek bir hata yokken bile yükleniyor ve açılış süresinin yarısını
 * yiyordu. Çağıranlar `await import(...)` kullanır: src/instrumentation.ts
 * (onRequestError) ve lib/izleme/uyari.ts.
 */
let basladi = false

export function sentrySunucu(): typeof Sentry {
  if (!basladi) {
    basladi = true
    Sentry.init(SENTRY_ORTAK)
  }
  return Sentry
}
