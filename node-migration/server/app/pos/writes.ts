/** C5 — كتاباتُ الصندوق غيرُ البيع: مَن على الصندوق، الجهاز، العملاء، المناسبات، الكوبون (معاينة)، المعلَّقات، الدرج، ورقُ الطباعة، اللغةُ والعملة */
import { failed as databaseFailed, isDatabase } from '../invoices/kit.js'
import { expectsJson, type LaravelRequest } from '../core/validation/index.js'
import { fromJs, str } from '../core/validation/php.js'
import * as cashierRules from '../core/validation/generated/pos_cashier_controller.js'
import * as deviceRules from '../core/validation/generated/pos_device_controller.js'
import * as movementRules from '../core/validation/generated/pos_movement_controller.js'
import * as posRules from '../core/validation/generated/pos_pos_controller.js'
import * as printRules from '../core/validation/generated/pos_print_job_controller.js'
import { displayMoney } from '../reports/money.js'
import { appNow, type Ctx as ReportCtx } from '../reports/context.js'
import { fl } from '../reports/php.js'
import { LedgerRefused } from '../console/support/ledger.js'
import * as P from '../settings/permissions.js'
import { language as settingsLanguage } from '../settings/profile.js'
import { column, conn, exists } from './support/conn.js'
import { amendSession } from '../settings/session.js'
import { C as SC } from '../settings/constants.js'
import { Abort, back, backErrors, routeUrl, type Ctx, type Reply } from './http.js'
import { C } from './constants.js'
import { terminal } from './reads.js'
import * as Activation from './support/activation.js'
import * as Cashier from './support/cashier.js'
import * as Coupons from './support/coupons.js'
import * as Flower from './support/flower.js'
import * as Movements from './support/movements.js'
import { ackFrom, OverlapRefused } from '../purchases/support/overlap.js'
import * as Jobs from './support/print_jobs.js'
import * as Ticket from './support/ticket.js'
import { working, type Row, type Work } from './support/work.js'

export const reportCtx = (c: Ctx): ReportCtx => ({ db: conn, bid: c.bid, locale: c.locale, user: c.user as any, now: appNow(), cap: null })
export const money = (c: Ctx) => displayMoney(reportCtx(c), c.session.display_currency ?? null)
const blank = (v: any): any => v ?? null

export async function selectCashier(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const { employee_id: id } = await request.validateSet(cashierRules.select())
  const ok = await exists(
    `select 1 from users where business_id = $1 and id = $2 and role not in ('super_admin', 'admin') and status = 'نشط' and deleted_at is null`,
    [c.bid, String(id)]
  )
  if (!ok) return back({ msg: c.t('هذا الموظف غير متاح.'), type: 'danger' })
  await Ticket.revokeSession(c, 'cashier_switch')
  await amendSession(c.sid, { put: { [C.CASHIER_KEY]: Number(id) } })
  return { to: routeUrl('pos.index') }
}
export async function leaveCashier(c: Ctx): Promise<Reply> {
  await Ticket.revokeSession(c, 'cashier_switch')
  await amendSession(c.sid, { forget: [C.CASHIER_KEY] })
  return { to: routeUrl('pos.cashier') }
}

export async function switchCurrency(c: Ctx): Promise<Reply> {
  const code = String(c.http.params.code)
  if (code === 'base') await amendSession(c.sid, { forget: ['display_currency'] })
  else await amendSession(c.sid, { put: { display_currency: code.replace(/[a-z]/g, (ch) => ch.toUpperCase()) } })
  return back()
}
/** `pos.language.update` هو المتحكّمُ نفسُه الذي في لوحة المتجر */
export const language = (c: Ctx, request: LaravelRequest): Promise<Reply> => settingsLanguage(c as any, request) as Promise<Reply>

export async function activate(c: Ctx, request: LaravelRequest): Promise<Reply> {
  return working(c, async (x): Promise<Reply> => {
    if (!(await Activation.mayActivate(x, c.user, c.bid))) throw new Abort(403, c.t('تفعيل الجهاز يحتاج صلاحية الإعدادات.'))
    const data = await request.validateSet(deviceRules.activate())
    const branch = await x.one('select id, name from branches where business_id = $1 and id = $2 and deleted_at is null', [c.bid, String(data.branch_id)])
    if (!branch) return { back: true, errors: { branch_id: c.t('هذا الفرع غير متاح.') } }
    const { device, replaced } = await Activation.run(x, c, branch as Activation.Branch, data.name, {
      mode: blank(data.mode), replaces: blank(data.replaces), version: blank(data.version), confirm_active: request.boolean('confirm_active'),
    })
    await x.log('created', (replaced !== null ? `فعّل جهازًا مكان صندوق «${replaced}» بملحقاته: ` : 'فعّل جهاز نقطة بيع: ') + device.name + ' — فرع ' + branch.name, { subjectId: device.id })
    return {
      to: routeUrl('pos.index'),
      toast: {
        msg: replaced !== null ? c.t('يعمل هذا الجهاز الآن صندوقًا مكان «:name» بطابعته وإعداداتها', { name: replaced }) : c.t('تم تفعيل الجهاز على فرع :branch', { branch: branch.name }),
        type: 'success',
      },
    }
  })
}

/** ‎$request->wantsJson()‎: أوّلُ ما يقبله JSON */
const wantsJson = (c: Ctx) => expectsJson((n) => (n === 'x-requested-with' ? undefined : c.http.request.header(n)))
export async function storeCustomer(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const data = await request.validateSet(posRules.storeCustomer({ bid: c.bid }))
  const row = await working(c, async (x) => {
    const made = await x.insert('customers', { ...data, name: data.name.replace(/^[ \n\r\t\v\0]+|[ \n\r\t\v\0]+$/g, ''), business_id: c.bid })
    await conn.query('delete from cache where key = $1', [`${SC.CACHE_PREFIX}customer-phone-review-ids:${c.bid}`])
    await x.log('created', 'أضاف عميلًا من نقطة البيع: ' + made.name)
    return made
  })
  if (wantsJson(c)) return { json: { ok: true, customer: { id: Number(row.id), name: row.name, label: row.name, phone: row.phone ?? '', language: row.language } } }
  return back({ msg: c.t('تم إضافة العميل'), type: 'success' })
}
export async function storeOccasion(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const { label } = await request.validateSet(posRules.storeOccasion())
  return working(c, async (x): Promise<Reply> => {
    let added
    try { added = await Flower.addOccasion(x, c, label) } catch (e) {
      if (e instanceof Movements.Refused) return { json: { ok: false, message: e.message }, status: 422 }
      if (isDatabase(e)) return { json: { ok: false, message: databaseFailed(e, (k) => c.t(k)) }, status: 422 }
      throw e
    }
    await x.log('created', 'أضاف مناسبة: ' + added.value)
    return { json: { ok: true, ...added } }
  })
}

/** معاينةُ الكوبون عند السلّة — لا تحتسب استعمالًا */
export async function applyCoupon(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const data = await request.validateSet(posRules.applyCoupon())
  const subtotal = fl(data.subtotal)
  const say = await money(c)
  return working(c, async (x): Promise<Reply> => {
    const coupon = await Coupons.find(x, c, data.code)
    const customer = await Coupons.customerFor(x, c, blank(data.customer), data.customer_id ? Number(data.customer_id) : null, blank(data.customer_phone))
    const error =
      Coupons.refusal(c, coupon, subtotal, say) ??
      (await Coupons.limitRefusal(x, c, coupon!, Coupons.identity(customer, blank(data.customer_phone)), customer ? Number(customer.id) : null))
    if (error) return { json: { ok: false, error }, status: 422 }
    return {
      json: {
        ok: true, code: coupon!.code, type: coupon!.type, value: fl(coupon!.value), min_order: fl(coupon!.min_order), discount: Coupons.discountFor(coupon!, subtotal),
        message: c.t('تم تطبيق الكوبون: :code', { code: coupon!.code }),
      },
    }
  })
}

/** السلّةُ المعلّقة في فرع الشاشة */
export async function heldOrder(x: Work, c: Ctx, id: string, lock = false): Promise<Row | null> {
  return x.one(
    `select * from orders where business_id = $1 and is_held = true and ($2::bigint is null or branch_id = $2) and id = $3${lock ? ' for update' : ''}`,
    [c.bid, c.branchId, id]
  )
}
/** `(int) $id` من المسار */
export const routeInt = (v: unknown): string => { const m = /^\s*([+-]?\d{1,18})/.exec(String(v)); return m ? String(Number(m[1])) : '0' }
export async function discard(c: Ctx): Promise<Reply> {
  const id = routeInt(c.http.params.id)
  return working(c, async (x): Promise<Reply> => {
    const order = await heldOrder(x, c, id)
    if (!order) throw new Abort(404, `No query results for model [App\\Models\\Order] ${id}`)
    await x.q('delete from order_items where order_id = $1', [order.id])
    await x.q('delete from orders where id = $1', [order.id])
    return back({ msg: c.t('تم حذف الطلب :number', { number: order.number }), type: 'warning' })
  })
}

export async function storeMovement(c: Ctx, request: LaravelRequest): Promise<Reply> {
  if (!P.may(c.user, C.POS_MOVEMENT)) throw new Abort(403)
  const expenseTypes = await column('select name from expense_types where business_id = $1 order by name', [c.bid])
  const data = await request.validateSet(movementRules.store({ expenseTypes }))
  const ack = await ackFrom(request)
  return working(c, async (x): Promise<Reply> => {
    let done
    try {
      done = await Movements.record(
        x, c,
        { kind: data.kind, amount: data.amount, description: blank(data.description), expense_type: blank(data.expense_type), client_uuid: blank(data.client_uuid), branch_id: c.activeBranchId },
        await Cashier.idOf(c), await Cashier.nameOf(c), ack
      )
    } catch (e) {
      if (e instanceof OverlapRefused) return backErrors({ overlap: e.message })
      if (e instanceof Movements.Refused || e instanceof LedgerRefused) return backErrors({ amount: e.message })
      if (isDatabase(e)) return backErrors({ amount: databaseFailed(e, (k) => c.t(k)) })
      throw e
    }
    if (done.replayed) return back({ msg: c.t('هذه الحركة سُجّلت من قبل (:n) — ولم تُكتب ثانيةً.', { n: done.row.reference }), type: 'info' })
    await x.log('created', `سجّل من نقطة البيع حركة ${Movements.label(c, data.kind)} بقيمة ${str(fromJs(data.amount))}`, { subjectId: Number(done.row.id) })
    return back({ msg: c.t('سُجّل القيد ورُحّل إلى الدفتر'), type: 'success' })
  })
}

// ── طابورُ الطباعة من جهة الصندوق ──
export async function claimJob(c: Ctx): Promise<Reply> {
  const device = terminal(c)
  if (!device) return { json: { job: null } }
  return working(c, async (x) => {
    const job = await Jobs.claim(x, c, device)
    return { json: { job: job && { id: Number(job.id), kind: job.kind, number: await Jobs.numberOf(x, job), url: routeUrl('pos.printJobs.pdf', { id: job.id }) } } }
  })
}
async function jobOf(x: Work, bid: number, id: string): Promise<Row> {
  const job = /^\d{1,18}$/.test(id) ? await x.one('select * from print_jobs where business_id = $1 and id = $2', [bid, id]) : null
  if (!job) throw new Abort(404, `No query results for model [App\\Models\\PrintJob] ${id}`)
  return job
}
const told = async (x: Work, id: number, recorded: boolean): Promise<Reply> => ({ json: { recorded, status: (await x.one('select status from print_jobs where id = $1', [id]))!.status } })
export async function ackJob(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const device = terminal(c)
  if (!device) throw new Abort(404)
  await request.validateSet(printRules.ack())
  return working(c, async (x) => {
    const job = await jobOf(x, device.business_id, String(c.http.params.id))
    const text = (k: string) => { const v = request.input(k); return v === null ? null : str(v) }
    return told(x, job.id, await Jobs.acknowledge(x, c, job.id, device, request.boolean('ok'), text('via'), text('error'), request.boolean('may_have_printed')))
  })
}
export async function confirmJob(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const device = terminal(c)
  return working(c, async (x) => {
    if (!device || !(await Jobs.preparationsOn(x, device.business_id))) throw new Abort(404)
    await request.validateSet(printRules.confirm())
    const job = await jobOf(x, device.business_id, String(c.http.params.id))
    return told(x, job.id, request.boolean('printed') ? await Jobs.confirmPrinted(x, job, c.user.id, device) : await Jobs.notPrinted(x, c, job, device))
  })
}
