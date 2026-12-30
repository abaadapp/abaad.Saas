/**
 * صفحة الروابط — مفتاحُ الإطلاق. مؤقّتٌ وليس قيدَ باقة: الصفحةُ مجانيّةٌ لكلّ المتاجر، فلا مفتاحَ لها في PlanFeatures ولا في CheckPlanFeature.
 *   BIO_OPEN        ‏‎true‎ يفتحها لكلّ المتاجر. وغيابُه إغلاق
 *   BIO_BUSINESSES  معرّفاتُ متاجر التجربة مفصولةً بفاصلة
 * ولا يُفتح لمتجرٍ قبل أن تدخل جداولُها في النسخ الليليّ (deploy/bio/README.md).
 */
import { env, envOn } from '../console/ctx.js'

export const BIO = 'bio'
export const CONFIGURE = 'bio.configure'
export const bioOpenToAll = (): boolean => envOn('BIO_OPEN')
export function bioOpen(businessId: unknown): boolean {
  if (bioOpenToAll()) return true
  const id = Number(businessId ?? 0)
  return id > 0 && (env('BIO_BUSINESSES') ?? '').split(',').some((v) => /^\s*\d+\s*$/.test(v) && Number(v) === id)
}
/** ألمتجرٍ ما؟ وبلا أحدٍ لا تُسأل جداولُها أصلًا: قد لا تكون رُكّبت */
export const bioOpenToAny = (): boolean => bioOpenToAll() || (env('BIO_BUSINESSES') ?? '').split(',').some((v) => /^\s*[1-9]\d*\s*$/.test(v))
/** أمُغلقٌ هذا المفتاحُ (قسمًا أو فعلًا) لأنّ الصفحة لم تُطلق لهذا المتجر؟ */
export const shutByLaunch = (closed: string[], key: string): boolean => (key === BIO || key === CONFIGURE) && closed.includes(BIO)
