import type { HttpContext } from '@adonisjs/core/http'
import { db, K, laravelBase } from '../t4/env.js'
import { stampLive } from '../settings/activity.js'
import { flash } from '../t4/session_write.js'
import { guard, localeFor } from './t4_controller.js'
import { assertNoOverlap, E, KeyReused, NotPorted, readInput, Refused, storeExpense, written } from '../t2/expense.js'

const STAMP = `date_trunc('second', now() at time zone '${K.APP_TZ}')`

export default class T2Controller {
  /** POST /admin/expenses — المسار المنقول من ExpenseController::store */
  async expenseStore(ctx: HttpContext) {
    const r: any = await this.run(ctx)
    // الإعادة (#464): الوميض يُكتب بعد تحرير اتصال المعاملة — وإلا استنفد ستّة طلباتٍ متزامنة بالمفتاح نفسه حوض الاتصالات (4) فتعلّق كلّها
    if (r && r.__replay) {
      if (r.sid) await flash(r.sid, { toast: { msg: (r.__replay.deleted ? r.M.replayed_deleted : r.M.replayed).replace(':n', r.__replay.reference), type: 'info' } })
      return ctx.response.redirect().toPath(laravelBase + '/admin/expenses')
    }
    return r
  }

  private async run(ctx: HttpContext) {
    const g = await guard(ctx, 'admin.expenses.store', true)
    if ('stop' in g) return g.stop
    const { user, session, sid } = g
    const locale = await localeFor(user, session)
    const M = E.MESSAGES[locale] ?? E.MESSAGES.ar
    const body = ctx.request.all() as Record<string, any>
    // back(): الترويسة Referer ثمّ `_previous.url` من الجلسة ثمّ الجذر — كما في Laravel
    const back = ctx.request.header('referer') ?? session._previous?.url ?? laravelBase + '/'
    const imp = session.impersonator_id ? (await db.query('select id, name from users where id = $1 and deleted_at is null', [session.impersonator_id])).rows[0] : null
    const log = (action: string, subject: string | null, description: string, icon: string, color: string) => db.query(
      `insert into activity_logs (business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip, created_at, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,null,$8,$9,$10,$11,${STAMP},${STAMP})`,
      [user.business_id, user.id, user.name, imp?.id ?? null, imp?.name ?? null, action, subject, description, icon, color, ctx.request.ip()]
    )
    const fail = async (messages: Record<string, string[]>) => {
      if (sid) await flash(sid, { errors: { default: { format: ':message', messages } }, _old_input: body })
      ctx.response.header('X-T2-Invalid', Object.keys(messages).join(','))
      return ctx.response.redirect().toPath(back)
    }

    const client = await db.connect()
    let done
    try {
      const input = await readInput(client, user, body, locale)
      if ('invalid' in input) return await fail(input.invalid)
      const replay = async (r: { reference: string; deleted: boolean }) => ({ __replay: r, sid, M })
      // #464: مفتاحٌ سُجّل من قبل يُعاد سجلّه قبل أيّ تنبيه تداخل أو كتابة
      if (input.request_key !== null) {
        const earlier = await written(client, user.business_id as number, input.request_key, input.fingerprint)
        if (earlier) return await replay(earlier)
      }
      await assertNoOverlap(client, user.business_id as number, input)
      await client.query('begin')
      try {
        const out = await storeExpense(client, user, input)
        await client.query('commit')
        if (out.replayed) return await replay(out.replayed)
        done = out
      } catch (e) {
        await client.query('rollback')
        throw e
      }
    } catch (e) {
      if (e instanceof KeyReused) return await fail({ amount: [M.key_reused] })
      if (e instanceof NotPorted) return ctx.response.status(501).send('T2: not ported — ' + e.message)
      // postingFailed: السبب يُقيَّد في سجلّ النشاط خارج المعاملة الساقطة، والرسالة تعود على حقل المبلغ
      await log('updated', 'expense', 'تعذّر ترحيل قيد مصروف: ' + String((e as any)?.message ?? e), 'pencil', 'info')
      await stampLive(db, user.business_id as number) // كتابةُ activity_logs تحرّك ختم المتجر في Laravel (LiveStamp::flush عند الانتهاء)
      if (e instanceof Refused) return await fail({ amount: [e.message] })
      ctx.response.header('X-T2-Error', String((e as any)?.code ?? 'error'))
      return await fail({ amount: [M.failed] })
    } finally {
      client.release()
    }

    // Activity::log بعد المعاملة — كما في Laravel
    await log('created', null, [...('سجّل مصروف ' + done.type + ' بقيمة ' + done.amount)].slice(0, 255).join(''), 'plus-circle', 'success')
    await stampLive(db, user.business_id as number) // LiveStamp::flush
    if (sid) await flash(sid, { toast: { msg: M.saved, type: 'success' } })
    return ctx.response.redirect().toPath(laravelBase + '/admin/expenses')
  }
}
