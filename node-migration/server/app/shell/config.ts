/** C10 — ما يُقرأ من ملفّ ‎.env‎ لنسخة Laravel؛ والمتغيّرُ المضبوط في العمليّة يغلبه كما في Dotenv */
export { env } from '../console/ctx.js'
import { env } from '../console/ctx.js'
import { scalar } from '../settings/rows.js'
import { S } from './constants.js'

/** ProductionGuard::reason */
export const production = (): boolean =>
  env('APP_ENV', 'production') === 'production' ||
  (S.PRODUCTION_DATABASES as string[]).includes(env('DB_DATABASE') ?? '')
export const seconds = (key: string, fallback: number): number =>
  Number.parseInt(env(key) ?? '', 10) || fallback
/** Tenancy::platform */
export async function platform(key: string, fallback: string | null = null): Promise<string | null> {
  const value = await scalar(
    'select value from settings where business_id is null and key = $1 limit 1',
    [key]
  )
  return value === null || value === '' ? fallback : value
}
