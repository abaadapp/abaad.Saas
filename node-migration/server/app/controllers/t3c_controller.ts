import { realMessages } from '../shared/validation_messages.js'
import * as invoiceRules from '../core/validation/generated/admin_customer_invoice_controller.js'
import type { HttpContext } from '@adonisjs/core/http'
import { db, K, laravelBase } from '../t4/env.js'
import { flash } from '../t4/session_write.js'
import { guard, localeFor } from './t4_controller.js'
import { may } from '../t4/permissions.js'
import { normalizeNumbers } from '../t2/expense.js'
import { float14, round3 } from '../t3/money.js'
import { NotPorted, Refused } from '../t3/sale.js'
import { T } from '../t3c/consts.js'
import { FieldError, fingerprintOf, LooksRepeated, Rejected, resultOf, writePayment, written, type CollectInput } from '../t3c/collect.js'
import { cancelSale } from '../t3c/cancel.js'
import { setLocale } from '../t3d/period.js'

const STAMP = `date_trunc('second', now() at time zone '${K.APP_TZ}')`
const isNum = (v: any) => (typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' && /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(v))
const isInt = (v: any) => (typeof v === 'number' && Number.isInteger(v)) || (typeof v === 'string' && /^-?\d+$/.test(v))
const isBool = (v: any) => [true, false, 0, 1, '0', '1'].includes(v)
const truthy = (v: any) => v === true || v === 1 || v === '1'
const norm = (v: any): any => (typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : Array.isArray(v) ? v.map(norm) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, norm(x)])) : v)
const len = (v: string) => [...v].length
/** قاعدة `date` لتاريخٍ بصيغة YYYY-MM-DD وحدها؛ غيرها يُردّ 501 */
function dateOf(v: any, key: string, bad: Record<string, string[]>): string | null {
  if (v === null || v === undefined) return null
  const m = typeof v === 'string' ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) : null
  if (!m) throw new NotPorted(`${key} in a format other than YYYY-MM-DD`)
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  if (d.getUTCFullYear() !== Number(m[1]) || d.getUTCMonth() !== Number(m[2]) - 1 || d.getUTCDate() !== Number(m[3])) { bad[key] = ['date']; return null }
  return v
}

export default class T3cController {
  /** POST /admin/customer-payments — CustomerInvoiceController::pay */
  async pay(ctx: HttpContext) {
    const g = await guard(ctx, 'admin.customerPayments.store', true)
    if ('stop' in g) return g.stop
    const { user, session, sid } = g
    const notPorted = (why: string) => ctx.response.status(501).send('T3C: not ported — ' + why)
    if (Object.hasOwn(session, 'impersonator_id')) return notPorted('support session')
    if (!may(user, 'customerPayment.create')) return ctx.response.status(403).send('This action is unauthorized.')
    const locale = await localeFor(user, session)
    const M = T.MESSAGES[locale] ?? T.MESSAGES.ar
    const raw = ctx.request.all() as Record<string, any>
    const back = ctx.request.header('referer') ?? session._previous?.url ?? laravelBase + '/'
    const bid = Number(user.business_id)
    const fail = async (messages: Record<string, string[]>, generic = false) => {
      if (sid) await flash(sid, { errors: { default: { format: ':message', messages } }, _old_input: raw })
      if (generic) ctx.response.header('X-T3-Generic', '1')
      return ctx.response.redirect().toPath(back)
    }

    let input: CollectInput
    try {
      const b = normalizeNumbers(norm(raw)) as Record<string, any>
      const bad: Record<string, string[]> = {}
      const need = (k: string) => b[k] === null || b[k] === undefined
      if (need('customer_id')) bad.customer_id = ['required']; else if (!isInt(b.customer_id)) bad.customer_id = ['integer']
      if (need('amount')) bad.amount = ['required']; else if (!isNum(b.amount)) bad.amount = ['numeric']; else if (!(Number(b.amount) > 0)) bad.amount = ['gt']
      if (need('method')) bad.method = ['required']; else if (typeof b.method !== 'string') bad.method = ['string']; else if (!(['نقدي', 'بطاقة', 'تحويل', 'شيك'].includes(b.method))) bad.method = ['in']
      if (!need('bank_account_id')) {
        if (!isInt(b.bank_account_id)) bad.bank_account_id = ['integer']
        else if (!(await db.query('select 1 from bank_accounts where business_id = $1 and id = $2', [bid, Number(b.bank_account_id)])).rowCount) bad.bank_account_id = ['exists']
        else throw new NotPorted('bank accounts present')
      }
      const occurredAt = dateOf(b.occurred_at, 'occurred_at', bad); const chequeDue = dateOf(b.cheque_due_at, 'cheque_due_at', bad)
      for (const [k, max] of [['external_reference', 80], ['notes', 500]] as const) {
        if (need(k)) continue
        if (typeof b[k] !== 'string') bad[k] = ['string']; else if (len(b[k]) > max) bad[k] = ['max']
      }
      if (!need('customer_invoice_id') && !isInt(b.customer_invoice_id)) bad.customer_invoice_id = ['integer']
      if (need('request_key')) bad.request_key = [M.request_key]; else if (typeof b.request_key !== 'string') bad.request_key = ['string']; else if (len(b.request_key) > 64) bad.request_key = ['max']
      for (const k of ['leave_excess', 'confirm_new']) if (!need(k) && !isBool(b[k])) bad[k] = ['boolean']
      if (Object.keys(bad).length) return await fail((await realMessages(invoiceRules.pay({ bid }), b, locale, bad)).errors, true)
      if (b.method === 'شيك') throw new NotPorted('cheque collection')
      input = {
        customer_id: Number(b.customer_id), amount: Number.parseFloat(String(b.amount)), method: b.method, bank_account_id: null, occurred_at: occurredAt, cheque_due_at: chequeDue,
        external_reference: b.external_reference ?? null, notes: b.notes ?? null, customer_invoice_id: need('customer_invoice_id') ? null : Number(b.customer_invoice_id),
        request_key: b.request_key, leave_excess: truthy(b.leave_excess), confirm_new: truthy(b.confirm_new),
      }
    } catch (e) {
      if (e instanceof NotPorted) return notPorted(e.message)
      throw e
    }

    const customer = (await db.query('select * from customers where business_id = $1 and id = $2 and deleted_at is null', [bid, input.customer_id])).rows[0]
    if (!customer) return await fail({ customer_id: [M.customer] })
    if (input.customer_invoice_id !== null) {
      const branchId = (await db.query('select branch_id from customer_invoices where business_id = $1 and id = $2', [bid, input.customer_invoice_id])).rows[0]?.branch_id ?? null
      if (branchId !== null) {
        const assigned = (await db.query('select branch_id from branch_user where user_id = $1', [user.id])).rows.map((r: any) => Number(r.branch_id))
        const exists = (await db.query('select 1 from branches where id = $1 and business_id = $2 and deleted_at is null', [branchId, bid])).rowCount
        // User::worksAt: لا يعمل في فرعٍ إن كان مقيَّدًا (حتى بفروعٍ محذوفة) ولم يُسنَد إليه
        if (assigned.length > 0 && !(exists && assigned.includes(Number(branchId)))) return await fail({ amount: [M.branch] })
      }
    }

    // CustomerPayments::record — قبل أيّ معاملة
    if (round3(input.amount) <= 0) return await fail({ amount: [M.amount0] })

    const log = (client: any) => (subjectType: string, subjectId: number, description: string, action = 'updated', icon = 'pencil', color = 'info') => client.query(
      `insert into activity_logs (business_id, user_id, user_name, impersonator_id, impersonator_name, action, subject_type, subject_id, description, icon, color, ip, created_at, updated_at)
       values ($1,$2,$3,null,null,$8,$4,$5,$6,$9,$10,$7,${STAMP},${STAMP})`,
      [bid, user.id, user.name, subjectType, subjectId, [...description].slice(0, 255).join(''), ctx.request.ip(), action, icon, color])
    const client = await db.connect()
    setLocale(client, locale)
    let result
    try {
      // البصمة تُحسب داخل writePayment؛ والسابقة تُفحص هنا بالبصمة نفسها
      const fp = fingerprintOf(bid, customer, input, Number(user.id))
      try {
        const prior = await written(client, bid, input.request_key.slice(0, 64), fp, Number(user.id), M)
        if (prior) result = await resultOf(client, Number(prior.id), prior.number, true)
      } catch (e) {
        if (e instanceof Rejected) return await fail({ amount: [e.message] })
        throw e
      }
      if (!result) {
        try {
          await client.query('begin')
          try {
            result = await writePayment(client, user, customer, input, M, locale, log(client))
            await client.query('commit')
          } catch (e) { await client.query('rollback'); throw e }
        } catch (e: any) {
          if (e instanceof NotPorted) return notPorted(e.message)
          if (e instanceof LooksRepeated) return await fail({ duplicate: [e.message] })
          if (e instanceof Rejected) return await fail({ amount: [e.message] })
          if (e instanceof Refused) return await fail({ amount: [e.message] })
          if (e instanceof FieldError) return await fail({ [e.key]: [e.message] })
          if (e?.code === '23505') {
            // UniqueConstraintViolationException: المفتاح نفسه كُتب في أثناء ذلك — يُردّ بما كُتب، وإلّا «أعد المحاولة»
            const again = await written(client, bid, input.request_key.slice(0, 64), fp, Number(user.id), M).catch(() => null)
            if (!again) return await fail({ amount: [M.retry] })
            result = await resultOf(client, Number(again.id), again.number, true)
          } else throw e
        }
      }
    } finally { client.release() }

    if (sid) {
      if (result.replayed) await flash(sid, { toast: { msg: M.replay.replace(':n', result.number), type: 'info' } })
      else await flash(sid, { toast: { msg: M.saved.replace(':n', result.number) + (result.spread !== '' ? ' — ' + result.spread : '') + (result.left > 0 ? ' — ' + M.left.replace(':n', float14(result.left)) : ''), type: 'success' } })
    }
    return ctx.response.redirect().toPath(back)
  }

  /** DELETE /admin/orders/:number — OrderController::destroy */
  async destroyOrder(ctx: HttpContext) { return cancelSale(ctx) }
}
