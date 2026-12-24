/** C10 — HealthController: القاعدةُ والتخزينُ والكاش. ‏200 أو 503 */
import { randomBytes } from 'node:crypto'
import { access, constants, rm, writeFile } from 'node:fs/promises'
import app from '@adonisjs/core/services/app'
import { db } from '../t4/env.js'
import { cacheGet, cachePut } from './rate_limiter.js'
import type { Handler } from './web.js'

const safe = (check: () => Promise<boolean>): Promise<boolean> => check().catch(() => false)
export const health: Handler = async () => {
  const checks = {
    db: await safe(async () => (await db.query('select 1')).rowCount === 1),
    storage: await safe(async () => {
      const probe = app.tmpPath(`.health-${randomBytes(4).toString('hex')}`)
      await writeFile(probe, String(Date.now()))
      await access(probe, constants.R_OK)
      await rm(probe, { force: true })
      return true
    }),
    cache: await safe(async () => {
      await cachePut('health', 'i:1;', 10)
      return (await cacheGet('health')) === 'i:1;'
    }),
  }
  const ok = Object.values(checks).every(Boolean)
  return { json: { ok, ...checks }, status: ok ? 200 : 503 }
}
