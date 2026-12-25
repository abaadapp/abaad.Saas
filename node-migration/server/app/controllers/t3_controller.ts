import { realMessages } from '../shared/validation_messages.js'
import * as posRules from '../core/validation/generated/pos_pos_controller.js'
import type { HttpContext } from '@adonisjs/core/http'
import { stampLive } from '../settings/activity.js'
import { db, K } from '../t4/env.js'
import { guard, localeFor } from './t4_controller.js'
import { ClosedPeriod, completeSale, Invalid, NotPorted, PhpFloat, phpJson, readInput, S, type Done } from '../t3/sale.js'
import { amount3 } from '../t3/money.js'
import { setLocale } from '../t3d/period.js'

const STAMP = `date_trunc('second', now() at time zone '${K.APP_TZ}')`

export default class T3Controller {
  /** POST /pos/checkout — المسار المنقول من PosController::checkout */
  async checkout(ctx: HttpContext) {
    const g = await guard(ctx, 'pos.checkout', true, false)
    if ('stop' in g) return g.stop
    const { user, session } = g
    const json = (status: number, body: any) => ctx.response.status(status).header('Content-Type', 'application/json').send(phpJson(body))
    const notPorted = (why: string) => ctx.response.status(501).send('T3: not ported — ' + why)
    // ما لا تنقله التجربة من حال الجلسة والجهاز: دعمٌ بانتحال، كاشير مختار، جهاز صندوق مسجّل
    if (Object.hasOwn(session, 'impersonator_id')) return notPorted('support session')
    if (session[S.CASHIER_KEY]) return notPorted('chosen cashier')
    if ((ctx.request.header('cookie') ?? '').includes(S.DEVICE_COOKIE + '=')) return notPorted('registered till device')
    const locale = await localeFor(user, session)
    const invalid = async (e: Invalid) => {
      let errors = e.errors
      let message: string | null = null
      // الرفض العامّ: نصُّ Laravel الحقيقيّ من محرّك C1 لا اسمُ القاعدة العاري
      if (e.generic && e.data) { const real = await realMessages(posRules.checkout(), e.data, locale, e.errors); errors = real.errors; message = real.message }
      if (message === null) {
        const all = Object.values(errors).flat()
        const more = all.length - 1
        message = all[0] + (more > 0 ? ` (and ${more} more error${more === 1 ? '' : 's'})` : '')
      }
      return json(422, { message, errors, ...e.extra })
    }

    let input
    try { input = readInput(ctx.request.all() as Record<string, any>) } catch (e) {
      if (e instanceof NotPorted) return notPorted(e.message)
      if (e instanceof Invalid) return await invalid(e)
      throw e
    }

    const twin = async () => input.client_uuid ? (await db.query('select number from orders where business_id = $1 and client_uuid = $2 limit 1', [user.business_id, input.client_uuid])).rows[0] : null
    const before = await twin()
    if (before) return json(200, { ok: true, invoice: before.number, duplicate: true })

    const client = await db.connect()
    setLocale(client, locale)
    let done: Done
    try {
      await client.query('begin')
      try {
        done = await completeSale(client, user, session, input, locale, ctx.request.ip())
        await client.query('commit')
      } catch (e) {
        await client.query('rollback')
        throw e
      }
    } catch (e: any) {
      if (e instanceof NotPorted) return notPorted(e.message)
      if (e instanceof Invalid) return await invalid(e)
      // ClosedPeriod::render لطلب JSON: 422 بمفتاح period
      if (e instanceof ClosedPeriod) return json(422, { message: e.message, errors: { period: [e.message] } })
      // QueryException: إن سبق طلبٌ بالمفتاح نفسه فهو تكرار لا خطأ
      const after = e?.code ? await twin() : null
      if (after) return json(200, { ok: true, invoice: after.number, duplicate: true })
      throw e
    } finally {
      client.release()
    }
    if (done.duplicate) return json(200, { ok: true, invoice: done.invoice, duplicate: true })

    const log = (action: string, subjectType: string | null, description: string, icon: string, color: string) => db.query(
      `insert into activity_logs (business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip, created_at, updated_at)
       values ($1,$2,$3,null,null,$4,$5,$6,$7,$8,$9,$10,${STAMP},${STAMP})`,
      [user.business_id, user.id, user.name, action, subjectType, done.duplicate ? null : done.orderId, [...description].slice(0, 255).join(''), icon, color, ctx.request.ip()]
    )
    await log('checkout', null, 'أتمّ بيعًا ' + done.invoice + ' بقيمة ' + amount3(done.total) + ' ' + (S.MESSAGES[locale] ?? S.MESSAGES.ar).symbol, 'shopping-cart', 'success')
    await stampLive(db, user.business_id as number) // LiveStamp::flush
    return json(200, { ok: true, invoice: done.invoice, total: new PhpFloat(done.total), points_earned: done.loyalty.earned, points_redeemed: done.loyalty.redeemed, points_balance: done.loyalty.balance })
  }
}
