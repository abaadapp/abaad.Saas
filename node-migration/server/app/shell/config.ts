/** C10 — ما يُقرأ من ملفّ ‎.env‎ لنسخة Laravel؛ والمتغيّرُ المضبوط في العمليّة يغلبه كما في Dotenv */
export { env } from '../console/ctx.js'
import { env } from '../console/ctx.js'
import { scalar } from '../settings/rows.js'
import { S } from './constants.js'

/**
 * من ينهي جلسةَ من أُوقف (أو زال متجرُه، أو بطلت جلسةُ دعمه)؟ مالكُ الجلسة أثناء النقل Laravel (T4C)، فالأصلُ أن يُحوَّل إليه
 * ‏(/session/resume) فيُخرجه برسالته. و‎C10_NODE_ENDS_SESSIONS=1‎ ينهيها Node بنفسه — لِما بعد إزالة PHP (docs/SESSION-OWNERSHIP-CUTOVER.md).
 */
export const NODE_ENDS_SESSIONS = process.env.C10_NODE_ENDS_SESSIONS === '1'

/** ProductionGuard::reason */
export const production = (): boolean =>
  env('APP_ENV', 'production') === 'production' ||
  (S.PRODUCTION_DATABASES as string[]).includes(env('DB_DATABASE') ?? '')
export const seconds = (key: string, fallback: number): number =>
  Number.parseInt(env(key) ?? '', 10) || fallback
/** Tenancy::platform */
/** on: داخل معاملةٍ تُسأل وصلتُها، فلا يُطلب من الحوض وصلةٌ ثانيةٌ وهو يُنتظر */
export async function platform(key: string, fallback: string | null = null, on?: Parameters<typeof scalar>[2]): Promise<string | null> {
  const value = await scalar(
    'select value from settings where business_id is null and key = $1 limit 1',
    [key],
    on
  )
  return value === null || value === '' ? fallback : value
}
