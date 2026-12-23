/** C8 — لوحةُ التجهيز: Admin\PreparationController (اللوحة، وقائمةُ الفحص، والخطُّ الزمنيّ، ومهامُّ الفواتير وورقتُها) */
import type { LaravelRequest } from '../core/validation/index.js'
import * as rules from '../core/validation/generated/admin_preparation_controller.js'
import { iso8601 } from '../reports/php.js'
import { sql } from '../reports/sql.js'
import { NotPorted } from '../t3/sale.js'
import { db } from '../t4/env.js'
import { logActivity, NOW } from '../settings/activity.js'
import { featureAllowed } from '../settings/business.js'
import { Abort, back, type Ctx, type Reply } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { all, exists, first, idParam, rowCount, scalar, transaction } from '../settings/rows.js'
import { C } from './constants.js'
import { customOccasions } from './order_detail.js'
import * as B from './support/board.js'
import { options as collectOptions } from './support/collect_offer.js'
import { queryOf, reading, row, text } from './support/ctx.js'
import { numberOf } from './support/order.js'
import { payStates } from './support/payment_state.js'
import { phpBool } from './support/php.js'
import * as Jobs from './support/print_jobs.js'
import { branchesOf, choose, limits, scopeOf, worksAt, type Scope } from './support/scope.js'
import { phpInt } from '../t5/php.js'

type Row = Record<string, any>
const SUBJECT = 'customer_invoice_preparation'
const [STEP, MOST] = [200, 1000]
const danger = (c: Ctx, msg: string): Reply => back({ msg: c.t(msg), type: 'danger' })
export const invoicesOn = (c: Ctx): boolean => Boolean(c.shop.business.customer_invoice_preparation_enabled)

export async function index(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const r = reading(c)
  const q = queryOf(request)
  const when = typeof q.when === 'string' ? q.when : null
  const type = ['pickup', 'delivery'].includes(text(q, 'type')) ? text(q, 'type') : null
  const own = await scopeOf(c)
  const mine = await branchesOf(c, own)
  const scope = choose(own, mine, q.branch)
  const limit = Math.max(STEP, Math.min(MOST, phpInt(text(q, 'show'))))
  const invoices = invoicesOn(c)
  const source = B.board(r, scope, invoices)
  const where = sql`${B.ofType(type)}${B.inWindow(r, when)}`
  const total = (await row(r, sql`select count(*) as n from ${source} where true${where}`))!.n as number
  const asked = Math.max(0, phpInt(text(q, 'from')))
  const from =
    Math.min(Math.trunc(asked / limit), Math.trunc(Math.max(0, total - 1) / limit)) * limit
  const keys = await B.pageKeys(r, source, where, from, limit)
  const ids = (kind: string) => keys.filter((k) => k.kind === kind).map((k) => Number(k.id))
  const orderIds = ids('o')
  const mayEdit = P.may(c.user, 'customerInvoice.preparation.edit')
  const opt = {
    mayCancel: P.may(c.user, 'preparation.cancel'),
    thermal: Boolean(c.shop.business.thermal_delivery_note_enabled),
  }
  const cards = new Map<string, Row>()
  for (const x of await B.orderCards(r, orderIds, await payStates(r, orderIds), opt))
    cards.set('o' + x.id, x.card)
  for (const x of await B.taskCards(r, ids('t'), mayEdit)) cards.set('t' + x.id, x.card)
  const shown = keys.flatMap((k) => cards.get(k.kind + k.id) ?? [])
  const lonely =
    scope.allowed === null && scope.chosen === null && mine.length > 1
      ? (await row(r, sql`select count(*) as n from ${source} where branch_id is null`))!.n
      : 0
  return {
    page: 'Admin/Preparation/Index',
    props: {
      orders: shown,
      collectOptions: shown.some((x) => x.collect_on_delivery) ? await collectOptions(r) : null,
      filters: {
        when,
        type,
        branch: scope.chosen,
        show: limit > STEP ? limit : null,
        from: from > 0 ? from : null,
      },
      branches: mine.length > 1 ? mine : [],
      limited: await limits(c, own, mine),
      unassigned: lonely,
      counts: await B.windowCounts(r, source, type),
      typeCounts: await B.typeCounts(r, source, when),
      columnCounts: await B.columnCounts(r, source, when, type),
      columns: C.BOARD.COLUMNS,
      truncated:
        total > shown.length
          ? {
              shown: shown.length,
              total,
              from,
              more: from === 0 && limit < MOST ? Math.min(MOST, limit + STEP) : null,
              next: (from > 0 || limit >= MOST) && from + limit < total ? from + limit : null,
              prev: from > 0 ? Math.max(0, from - limit) : null,
            }
          : null,
      fetchedAt: iso8601(r.now),
      invoiceDetails: invoices && mayEdit ? { options: await taskOptions(c) } : null,
    },
  }
}
/** CustomerInvoicePreparations::options لفروعٍ يعمل فيها السائل */
async function taskOptions(c: Ctx) {
  const branches = []
  for (const b of await branchesOf(c, { allowed: null, chosen: null }))
    if (await worksAt(c, b.id)) branches.push(b)
  return {
    branches,
    occasions: [
      ...Object.entries(C.OCCASIONS).map(([value, label]) => ({ value, label: c.t(label) })),
      ...(await customOccasions(c.bid)).map((x) => ({ value: x, label: x })),
    ],
  }
}

// ───── الطلب على اللوحة ─────
const scoped = (scope: Scope) => [scope.allowed, scope.chosen]
const IN_SCOPE = '($3::bigint[] is null or branch_id = any($3)) and ($4::bigint is null or branch_id = $4)'
/** ‎scope()->orders()->toPrepare()‎ */
export async function preparable(c: Ctx, waiting = false): Promise<Row> {
  const o = await first(
    `select * from orders where business_id = $1 and number = $2 and ${IN_SCOPE} and is_held = false
      and (scheduled_for is not null or fulfillment_type is not null) and not (status = any($5)) limit 1`,
    [c.bid, numberOf(c), ...scoped(await scopeOf(c)), waiting ? C.STATUS.CLOSED : []]
  )
  if (!o) throw new Abort(404, 'No query results for model [App\\Models\\Order].')
  return o
}
const waitingOrder = (c: Ctx): Promise<Row> => preparable(c, true)
/** PrepChecklist: التغليفُ والتعليماتُ وكلُّ بندٍ وإضافةٍ في الطلب نفسه */
async function checkable(o: Row, key: string): Promise<boolean> {
  if (key === 'task:packaging' || key === 'task:instructions') return true
  const [, kind, id] = /^(item|addon):([1-9]\d{0,17})$/.exec(key) ?? []
  if (!kind) return false
  return exists(
    kind === 'item'
      ? 'select 1 from order_items where order_id = $1 and id = $2'
      : 'select 1 from order_item_addons a join order_items i on i.id = a.order_item_id where i.order_id = $1 and a.id = $2',
    [o.id, id]
  )
}
export async function check(c: Ctx, request: LaravelRequest): Promise<Reply> {
  const data = await request.validateSet(rules.check())
  const o = await waitingOrder(c)
  if (!(await checkable(o, data.key))) {
    const msg = c.t('هذا البند ليس من هذا الطلب.')
    return { back: true, toast: { msg, type: 'danger' }, errors: { key: msg }, input: false }
  }
  const on = [o.id, data.key]
  if (!phpBool(data.checked)) {
    c.wrote = true
    await db.query('delete from order_prep_checks where order_id = $1 and key = $2', on)
  } else if (!(await exists('select 1 from order_prep_checks where order_id = $1 and key = $2', on))) {
    c.wrote = true
    // نقرتان معًا: الفهرسُ الفريد يُبقي الأولى
    await rowCount(
      `insert into order_prep_checks (order_id, key, business_id, user_id, user_name, created_at, updated_at)
        values ($1, $2, $3, $4, $5, ${NOW}, ${NOW}) on conflict do nothing`,
      [...on, o.business_id, c.user.id, c.user.name]
    )
  }
  return back()
}
async function events(c: Ctx, type: string, id: unknown, actions: string[]): Promise<Reply> {
  const found = await all(
    `select description as text, user_name as by, to_char(created_at, 'YYYY-MM-DD HH24:MI') as at from activity_logs
      where business_id = $1 and subject_type = $2 and subject_id = $3 and action = any($4) order by created_at, id limit 50`,
    [c.bid, type, id, actions]
  )
  return { json: { events: found } }
}
export async function timeline(c: Ctx): Promise<Reply> {
  const o = await waitingOrder(c)
  return events(c, 'order', o.id, ['status'])
}

// ───── مهامُّ الفواتير ─────
const TASK = `select * from customer_invoice_preparations where business_id = $1 and id = $2 and ${IN_SCOPE}
  and activated_at is not null and not (status = any($5))`
const taskArgs = async (c: Ctx) => [
  c.bid,
  idParam(c.http.params.id),
  ...scoped(await scopeOf(c)),
  C.BOARD.TASK_CLOSED,
]
async function task(c: Ctx): Promise<Row> {
  if (!invoicesOn(c)) throw new Abort(404)
  const p = await first(TASK, await taskArgs(c))
  if (!p) throw new Abort(404, 'No query results for model [App\\Models\\CustomerInvoicePreparation].')
  return p
}
export async function invoiceTimeline(c: Ctx): Promise<Reply> {
  const p = await task(c)
  return events(c, SUBJECT, p.id, ['status', 'created', 'updated'])
}
export async function invoiceRequeue(c: Ctx): Promise<Reply> {
  const p = await task(c)
  const job = await Jobs.jobFor(c, Number(p.id))
  c.wrote ||= job !== null
  if (!job || !(await Jobs.requeue(c, job)))
    return danger(c, 'الورقة تُطبع الآن أو خرجت أو لم تُكتب بعد — لا تُعاد.')
  return back({ msg: c.t('أُعيدت الورقة إلى طابور الصندوق'), type: 'success' })
}
export async function invoicePrintConfirm(c: Ctx): Promise<Reply> {
  const p = await task(c)
  const job = await Jobs.jobFor(c, Number(p.id))
  c.wrote ||= job !== null
  if (!job || !(await Jobs.confirmPrinted(c, job)))
    return danger(c, 'الورقة تُطبع الآن أو خرجت أو لم تُكتب بعد.')
  return back({ msg: c.t('سُجّل خروج الورقة — لن تُطبع على الصندوق'), type: 'success' })
}
/** إشعارُ الزبون بحال مهمّته (WhatsAppAutomation::handlePreparation) لمتجرٍ يسمّيه الإعداد: صفُّه في الطابور لمسار T11 */
function refuseNotice(c: Ctx, from: string, to: string): void {
  if (from === to || !(C.BOARD.NOTICES as number[]).includes(c.bid)) return
  const telling =
    ['مؤكّد', 'جاهز', 'خرج للتوصيل'].includes(to) || (from === 'جديد' && to === 'قيد التجهيز')
  if (telling && c.shop.business.whatsapp_enabled && featureAllowed(c.shop, 'whatsapp'))
    throw new NotPorted('WhatsAppAutomation::handlePreparation (T11)')
}
export async function invoiceMove(c: Ctx, request: LaravelRequest): Promise<Reply> {
  if (!invoicesOn(c)) throw new Abort(404)
  const { status: to } = await request.validateSet(rules.invoiceMove())
  const args = await taskArgs(c)
  let from = ''
  const error = await transaction(async (tx) => {
    const p = await first(`${TASK} for update`, args, tx)
    if (!p) return c.t('المهمّة غير موجودة في لوحة التجهيز.')
    from = p.status
    if (!B.nextTask(p).includes(to))
      return c.t('لا يمكن نقل المهمّة من «:from» إلى «:to».', { from, to })
    refuseNotice(c, from, to)
    await tx.query(
      `update customer_invoice_preparations set status = $2, status_changed_at = ${NOW}, updated_at = ${NOW} where id = $1`,
      [p.id, to]
    )
    return null
  })
  if (error)
    return {
      back: true,
      toast: { msg: error, type: 'danger' },
      errors: { status: error },
      input: false,
    }
  const number = await scalar(
    'select i.number from customer_invoice_preparations p join customer_invoices i on i.id = p.customer_invoice_id where p.id = $1',
    [args[1]]
  )
  await logActivity(
    db,
    c,
    'status',
    `التجهيز: نقل مهمّة الفاتورة ${number ?? ''} من «${from}» إلى «${to}»`,
    { subjectId: Number(args[1]), subjectType: SUBJECT }
  )
  return back({ msg: c.t('حالة المهمّة: :status', { status: to }), type: 'success' })
}
