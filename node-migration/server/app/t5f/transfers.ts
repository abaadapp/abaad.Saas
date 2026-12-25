/**
 * T5F — نقل المخزون بين الفروع: Admin\Inventory\BranchTransferController + App\Support\BranchTransfers.
 * القراءات: index وproducts (JSON) وshow. والكتابات: store وapprove وreject وprepare وdispatch وreceive وresolve وcancel.
 *
 * ترتيب الأقفال كما في Laravel: رفوف الأصناف (إن كان سيُخرجها التنفيذ المباشر) ← صفّ المتجر (ترقيم السند) ← صفّ السند ← أصنافه بترتيب المعرّف.
 * وكلُّ انتقالٍ: قفل السند، قراءة حالته بعد القفل، سؤال الفاعل عن فعله وفرعه، ثمّ الكتابة وسطر السجلّ في معاملةٍ واحدة.
 * يعتمد على خدمات C4 المشتركة (merchant/handle/rows/permissions/business) وC1 (التحقّق المولَّد) وt5/stock (رفوف الفروع) وt5b/kit (StockLosses).
 */
import type { PoolClient } from 'pg'
import type { LaravelRequest } from '../core/validation/index.js'
import * as rules from '../core/validation/generated/admin_inventory_branch_transfer_controller.js'
import { str, toJs, trim } from '../core/validation/php.js'
import { featureAllowed, featureRefusal, loadShop, type Queryable } from '../settings/business.js'
import { Abort, back, modelNotFound, routeUrl, type Ctx, type Reply } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { all, first, idParam, insertRow, saveRow, scalar, transaction } from '../settings/rows.js'
import { C as SC } from '../settings/constants.js'
import { db } from '../t4/env.js'
import { paginateMeta, resolvePage } from '../t5/php.js'
import * as T5 from '../t5/stock.js'
import { setLocale } from '../t3d/period.js'
import { ClosedPeriod, Refused } from '../t3/sale.js'
import { recordLoss } from '../t5b/kit.js'

type Row = Record<string, any>
export class TransferRefused extends Error {}

export const S = {
  PENDING: 'pending', APPROVED: 'approved', PREPARING: 'preparing', IN_TRANSIT: 'in_transit',
  DISCREPANCY: 'discrepancy', RECEIVED: 'received', REJECTED: 'rejected', CANCELLED: 'cancelled',
} as const
const MOVING: string[] = [S.IN_TRANSIT, S.DISCREPANCY]
const MOVE_OUT = 'نقل — إرسال'
const MOVE_IN = 'نقل — استلام'
const MOVE_RETURN = 'نقل — إرجاع إلى المصدر'
const MOVE_LATE = 'نقل — استلام متأخر'
const LOSS_TYPE = 'فقد أثناء النقل'
const RESOLUTIONS = ['lost', 'returned', 'late']
const FEATURE = 'enterprise_transfers'
const A = {
  VIEW_ALL: 'transfer.viewAll', CREATE: 'transfer.create', APPROVE: 'transfer.approve', DISPATCH: 'transfer.dispatch',
  RECEIVE: 'transfer.receive', RESOLVE: 'transfer.resolve',
}
const TRANSFER_ACTIONS = SC.PERMISSIONS.TRANSFER_ACTIONS as string[]
const TRANSFER_MORPH = 'App\\Models\\BranchTransfer'

const NOW_SQL = `date_trunc('second', now() at time zone '${SC.APP_TZ}')`
const HM = (col: string) => `to_char(${col}, 'YYYY-MM-DD HH24:MI')`

/** ما يلزم الخدمة: سياقُ الطلب واتّصالُ المعاملة (كلُّ كتابةٍ عليه تُعلِّم الطلبَ بأنّه كتب — LiveStamp) */
type X = { c: Ctx; q: PoolClient }
function tracked(c: Ctx, tx: PoolClient): PoolClient {
  return new Proxy(tx, {
    get(target, prop, recv) {
      if (prop !== 'query') return Reflect.get(target, prop, recv)
      return (...args: any[]) => {
        const sql = String(typeof args[0] === 'string' ? args[0] : args[0]?.text ?? '')
        if (/^\s*(insert|update|delete)\b/i.test(sql)) c.wrote = true
        return (target.query as any)(...args)
      }
    },
  }) as PoolClient
}
/** معاملةٌ يعلَّم الطلب بكتابتها؛ وتُضبط لغةُ رسائل الدفتر */
async function inTx<T>(c: Ctx, work: (x: X) => Promise<T>): Promise<T> {
  return transaction(async (tx) => {
    setLocale(tx as any, c.locale)
    return work({ c, q: tracked(c, tx) })
  })
}
const nowText = async (q: Queryable): Promise<string> =>
  String(
    (
      await q.query(
        `select to_char(${NOW_SQL}, 'YYYY-MM-DD HH24:MI:SS') as t`
      )
    ).rows[0].t
  )
const ints = (raw: Record<string, any> | null | undefined): Record<number, number> => {
  const out: Record<number, number> = {}
  for (const [k, v] of Object.entries(raw ?? {})) out[phpInt(k)] = phpInt(v)
  return out
}
const phpInt = (v: unknown): number => {
  const m = /^[ \t\n\r\v\f]*([+-]?\d+)/.exec(String(v ?? ''))
  return m ? Number(m[1]) : 0
}
const text = (v: unknown): string | null => {
  const s = trim(str(v as any))
  return s === '' ? null : [...s].slice(0, 1000).join('')
}
const clientKey = (v: unknown): string | null => {
  const s = trim(str(v as any))
  return s === '' ? null : [...s].slice(0, 64).join('')
}

// ═══ من يفعل ماذا ═══

/** User::worksAt — فارغُ الإسناد (بما فيه المحذوف) = كلّ الفروع */
async function worksAt(q: Queryable, user: P.User, branchId: number | null): Promise<boolean> {
  if (!branchId) return false
  if (!(await first('select 1 from branches where id = $1 and business_id = $2 and deleted_at is null', [branchId, user.business_id], q as any))) return false
  const allowed = await all(
    'select b.id from branch_user bu join branches b on b.id = bu.branch_id and b.deleted_at is null where bu.user_id = $1',
    [user.id],
    q as any
  )
  if (allowed.some((r) => Number(r.id) === branchId)) return true
  return Number(await scalar('select count(*) from branch_user where user_id = $1', [user.id], q as any)) === 0
}
async function covers(q: Queryable, user: P.User, ...ids: Array<number | null>): Promise<boolean> {
  if (P.isOwner(user)) return true
  for (const id of ids) if (id && (await worksAt(q, user, id))) return true
  return false
}
const participates = (user: P.User) => TRANSFER_ACTIONS.some((a) => P.may(user, a))
const sees = (user: P.User) => P.isOwner(user) || P.may(user, A.VIEW_ALL)

async function licensed(q: Queryable, bid: number): Promise<boolean> {
  return featureAllowed(await loadShop(bid, q), FEATURE)
}
async function licenceRefusal(c: Ctx, q: Queryable, bid: number): Promise<string> {
  return featureRefusal(c.locale, await loadShop(bid, q), FEATURE)
}

async function canView(x: { c: Ctx; q: Queryable }, t: Row): Promise<boolean> {
  const user = x.c.user
  if (Number(t.business_id) !== Number(user.business_id)) return false
  if (sees(user)) return true
  return participates(user) && (await covers(x.q, user, t.from_branch_id === null ? null : Number(t.from_branch_id), t.to_branch_id === null ? null : Number(t.to_branch_id)))
}

/** سببُ الرفض — أو null إن جاز */
async function refusal(x: X, user: P.User, step: string, t: Row): Promise<string | null> {
  const { c, q } = x
  const tt = c.t
  if (Number(t.business_id) !== Number(user.business_id)) return tt('هذا السند ليس من نشاطك.')
  const from = t.from_branch_id === null ? null : Number(t.from_branch_id)
  const to = t.to_branch_id === null ? null : Number(t.to_branch_id)
  const status = t.status
  if (['approve', 'prepare', 'dispatch'].includes(step) && !(await licensed(q, Number(t.business_id)))) return await licenceRefusal(c, q, Number(t.business_id))
  const isRequester = Number(t.requested_by) === Number(user.id)
  switch (step) {
    case 'approve':
    case 'reject':
      if (status !== S.PENDING) return tt('السند ليس بانتظار الموافقة.')
      if (!P.may(user, A.APPROVE)) return tt('ليست لديك صلاحية الموافقة على النقل.')
      if (!(await covers(q, user, from))) return tt('لست مُسنَدًا إلى الفرع المصدر.')
      if (step === 'approve' && isRequester && !P.isOwner(user)) return tt('لا يعتمد صاحبُ الطلب طلبَه — يعتمده غيرُه.')
      return null
    case 'prepare':
      if (status !== S.APPROVED) return tt('السند ليس معتمدًا بانتظار التحضير.')
      if (!P.may(user, A.DISPATCH)) return tt('ليست لديك صلاحية تجهيز البضاعة.')
      if (!(await covers(q, user, from))) return tt('لست مُسنَدًا إلى الفرع المصدر.')
      return null
    case 'dispatch':
      if (status !== S.PREPARING) return tt('السند ليس قيد التحضير — جهّزه قبل الإرسال.')
      if (!P.may(user, A.DISPATCH)) return tt('ليست لديك صلاحية تأكيد الإرسال.')
      if (!(await covers(q, user, from))) return tt('لست مُسنَدًا إلى الفرع المصدر.')
      return null
    case 'receive':
      if (status !== S.IN_TRANSIT) return tt('السند ليس بانتظار الاستلام.')
      if (!P.may(user, A.RECEIVE)) return tt('ليست لديك صلاحية تأكيد الاستلام.')
      if (!(await covers(q, user, to))) return tt('لست مُسنَدًا إلى الفرع المستلم.')
      return null
    case 'resolve':
      if (status !== S.DISCREPANCY) return tt('لا فرقَ معلّقًا في هذا السند.')
      if (!P.may(user, A.RESOLVE)) return tt('ليست لديك صلاحية معالجة فرق الاستلام.')
      if (!(await covers(q, user, from, to))) return tt('لست مُسنَدًا إلى أحد فرعي السند.')
      return null
    case 'cancel':
      if (MOVING.includes(status)) return tt('أُرسلت البضاعة — يُغلق السند بالاستلام، وما لم يصل يُسوّى «أُعيد إلى المصدر».')
      if (![S.PENDING, S.APPROVED, S.PREPARING].includes(status)) return tt('السند منتهٍ ولا يُلغى.')
      if (status === S.PENDING && isRequester) return null
      if (!P.may(user, A.APPROVE)) return tt('ليست لديك صلاحية إلغاء سندٍ معتمد.')
      if (!(await covers(q, user, from))) return tt('لست مُسنَدًا إلى الفرع المصدر.')
      return null
    default:
      return tt('إجراءٌ غير معروف.')
  }
}

// ═══ ما تحت المراحل ═══
const outstanding = (l: Row) => Math.max(0, Number(l.sent_qty ?? 0) - Number(l.received_qty ?? 0) - Number(l.lost_qty) - Number(l.returned_qty) - Number(l.late_qty))
const plannedQty = (l: Row) => Number(l.approved_qty ?? l.requested_qty)

async function log(x: X, t: Row, user: P.User | null, action: string, from: string | null, to: string | null, note: string | null = null, data: unknown = null) {
  await x.q.query(
    `insert into branch_operation_events (business_id, subject_type, subject_id, action, from_status, to_status, user_id, user_name, note, data, created_at)
     values ($1,'transfer',$2,$3,$4,$5,$6,$7,$8,$9,${NOW_SQL})`,
    [t.business_id, t.id, action, from, to, user?.id ?? null, user?.name ?? null, note, data === null ? null : JSON.stringify(data)]
  )
}
async function lockProducts(x: X, t: Row, lines: Row[]): Promise<Map<number, Row>> {
  const ids = [...new Set(lines.map((l) => (l.product_id === null ? null : Number(l.product_id))).filter((v): v is number => v !== null))].sort((a, b) => a - b)
  const rows = ids.length
    ? (await x.q.query('select * from products where business_id = $1 and id = any($2) and deleted_at is null order by id for update', [t.business_id, ids])).rows
    : []
  return new Map(rows.map((p: Row) => [Number(p.id), p]))
}
async function movement(x: X, t: Row, branchId: number, p: Row, delta: number, type: string, user: P.User) {
  await x.q.query(
    `insert into inventory_movements (business_id, branch_id, product_id, product_name, sku, type, reference, quantity, employee_name, note, updated_at, created_at)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,${NOW_SQL},${NOW_SQL})`,
    [t.business_id, branchId, p.id, p.name, p.sku, type, t.number, (delta > 0 ? '+' : '') + delta, user.name, t.from_branch_name + ' ← ' + t.to_branch_name]
  )
}
/** يُدخل كميّةً رفَّ فرعٍ والإجماليَّ معًا، ويُقيّد الحركة */
async function shelve(x: X, t: Row, branchId: number, p: Row, qty: number, type: string, user: P.User) {
  await T5.ensureAllocated(x.q, t.business_id, p.id, p.quantity)
  await T5.adjust(x.q, t.business_id, branchId, p.id, qty)
  await x.q.query(`update products set quantity = quantity + $2, updated_at = ${NOW_SQL} where id = $1`, [p.id, qty])
  p.quantity = Number(p.quantity) + qty
  await movement(x, t, branchId, p, qty, type, user)
}
const reasonOf = (x: X, v: string): string => {
  const r = trim(v)
  if ([...r].length < 3) throw new TransferRefused(x.c.t('اكتب السبب — ثلاثة أحرف على الأقل.'))
  return [...r].slice(0, 500).join('')
}

type Apply = (t: Row, lines: Row[]) => Promise<string | null>
/** انتقالٌ واحد: قفلٌ، فحصٌ بعد القفل، كتابة، ثمّ سطرُ سجلّ */
async function transition(x: X, id: number, step: string, apply: Apply, actionOf?: (t: Row) => string, dataOf?: () => unknown) {
  const user = x.c.user
  const locked = (await x.q.query('select * from branch_transfers where id = $1 and business_id = $2 for update', [id, user.business_id])).rows[0]
  if (!locked) throw new TransferRefused(x.c.t('هذا السند ليس من نشاطك.'))
  const why = await refusal(x, user, step, locked)
  if (why !== null) throw new TransferRefused(why)
  const lines = (await x.q.query('select * from branch_transfer_lines where branch_transfer_id = $1 order by id', [id])).rows
  const before = locked.status
  const note = await apply(locked, lines)
  const t = (await x.q.query('select * from branch_transfers where id = $1', [id])).rows[0]
  const names: Record<string, string> = { approve: 'approved', reject: 'rejected', prepare: 'preparing', dispatch: 'dispatched', resolve: 'resolved', cancel: 'cancelled' }
  await log(x, t, user, actionOf ? actionOf(t) : (names[step] ?? step), before, t.status, note, dataOf ? dataOf() : null)
}
const upd = async (x: X, table: string, row: Row, changes: Row) => saveRow(x.q, table, row, changes)

// ═══ المراحل ═══
export async function approve(x: X, id: number, approved: Record<number, number>, selfApprove: boolean) {
  await transition(x, id, 'approve', async (t, lines) => {
    const user = x.c.user
    const self = Number(t.requested_by) === Number(user.id)
    if (self && !selfApprove) throw new TransferRefused(x.c.t('أنت من طلب هذا النقل — اعتمادُه بنفسك يحتاج تأكيدًا صريحًا.'))
    let total = 0
    for (const line of lines) {
      const qty = Object.hasOwn(approved, Number(line.id)) ? approved[Number(line.id)] : Number(line.requested_qty)
      if (qty < 0 || qty > Number(line.requested_qty)) throw new TransferRefused(x.c.t('الكمية المعتمدة من «:name» بين صفر و:max.', { name: line.product_name, max: line.requested_qty }))
      await upd(x, 'branch_transfer_lines', line, { approved_qty: qty })
      total += qty
    }
    if (total < 1) throw new TransferRefused(x.c.t('لا كميةَ معتمدة في السند — ارفضه بدل اعتماده فارغًا.'))
    await upd(x, 'branch_transfers', t, { status: S.APPROVED, approved_by: user.id, approved_by_name: user.name, approved_at: await nowText(x.q), self_approved: self })
    return self ? x.c.t('اعتمده صاحب النشاط بنفسه بقرارٍ صريح') : null
  })
}
export async function reject(x: X, id: number, reasonRaw: string) {
  const reason = reasonOf(x, reasonRaw)
  await transition(x, id, 'reject', async (t) => {
    const now = await nowText(x.q)
    await upd(x, 'branch_transfers', t, { status: S.REJECTED, decision_reason: reason, closed_at: now })
    return reason
  })
}
export async function prepare(x: X, id: number) {
  await transition(x, id, 'prepare', async (t) => {
    const user = x.c.user
    await upd(x, 'branch_transfers', t, { status: S.PREPARING, prepared_by: user.id, prepared_by_name: user.name, prepared_at: await nowText(x.q) })
    return null
  })
}
export async function dispatch(x: X, id: number, sent: Record<number, number>) {
  await transition(x, id, 'dispatch', async (t, lines) => {
    const user = x.c.user
    const plan: Record<number, number> = {}
    for (const line of lines) {
      const max = plannedQty(line)
      const qty = Object.hasOwn(sent, Number(line.id)) ? sent[Number(line.id)] : max
      if (qty < 0 || qty > max) throw new TransferRefused(x.c.t('الكمية المرسلة من «:name» بين صفر و:max.', { name: line.product_name, max }))
      plan[Number(line.id)] = qty
    }
    if (Object.values(plan).reduce((s, v) => s + v, 0) < 1) throw new TransferRefused(x.c.t('لا شيءَ يُرسَل — ألغِ السند إن لم تكن البضاعة متوفّرة.'))
    const products = await lockProducts(x, t, lines)
    for (const line of lines) {
      const qty = plan[Number(line.id)]
      const product = products.get(Number(line.product_id)) ?? null
      if (qty > 0 && !product) throw new TransferRefused(x.c.t('«:name» حُذف من المنتجات — لا يُرسل.', { name: line.product_name }))
      if (qty > 0 && product) {
        await T5.ensureAllocated(x.q, t.business_id, product.id, product.quantity)
        if (!(await T5.draw(x.q, t.from_branch_id, product.id, qty))) {
          const book = Number((await T5.books(x.q, t.business_id))[Number(product.id)]?.[Number(t.from_branch_id)] ?? 0)
          throw new TransferRefused(x.c.t('رصيد :branch من «:name» :n فقط — لا يُرسل أكثر منه.', { branch: t.from_branch_name, name: line.product_name, n: book }))
        }
        await x.q.query(`update products set quantity = quantity - $2, updated_at = ${NOW_SQL} where id = $1`, [product.id, qty])
        await movement(x, t, Number(t.from_branch_id), product, -qty, MOVE_OUT, user)
      }
      await upd(x, 'branch_transfer_lines', line, { sent_qty: qty, unit_cost: product ? Math.round(Number(product.cost) * 1000) / 1000 : null })
    }
    await upd(x, 'branch_transfers', t, { status: S.IN_TRANSIT, dispatched_by: user.id, dispatched_by_name: user.name, dispatched_at: await nowText(x.q) })
    return null
  })
}
export async function receive(x: X, id: number, received: Record<number, number>, noteRaw: unknown) {
  const note = text(noteRaw)
  await transition(
    x, id, 'receive',
    async (t, lines) => {
      const user = x.c.user
      const products = await lockProducts(x, t, lines)
      let short = false
      for (const line of lines) {
        const sent = Number(line.sent_qty ?? 0)
        if (!Object.hasOwn(received, Number(line.id))) throw new TransferRefused(x.c.t('اكتب الكمية التي وصلت من «:name» — ولو صفرًا.', { name: line.product_name }))
        const qty = received[Number(line.id)]
        if (qty < 0 || qty > sent) throw new TransferRefused(x.c.t('الكمية المستلمة من «:name» بين صفر و:max.', { name: line.product_name, max: sent }))
        const product = products.get(Number(line.product_id))
        if (qty > 0 && product) await shelve(x, t, Number(t.to_branch_id), product, qty, MOVE_IN, user)
        await upd(x, 'branch_transfer_lines', line, { received_qty: qty })
        short = short || qty < sent
      }
      const now = await nowText(x.q)
      await upd(x, 'branch_transfers', t, { status: short ? S.DISCREPANCY : S.RECEIVED, received_by: user.id, received_by_name: user.name, received_at: now, closed_at: short ? null : now })
      return note
    },
    (t) => (t.status === S.DISCREPANCY ? 'discrepancy' : 'received')
  )
}
export async function resolve(x: X, id: number, lineId: number, kind: string, qty: number, reasonRaw: string) {
  const reason = reasonOf(x, reasonRaw)
  if (!RESOLUTIONS.includes(kind)) throw new TransferRefused(x.c.t('اختر كيف يُسوّى الفرق.'))
  await transition(
    x, id, 'resolve',
    async (t, lines) => {
      const user = x.c.user
      const line = lines.find((l) => Number(l.id) === lineId)
      if (!line) throw new TransferRefused(x.c.t('السطر ليس في هذا السند.'))
      if (qty < 1 || qty > outstanding(line)) throw new TransferRefused(x.c.t('المعلّق من «:name» :n — لا يُسوّى أكثر منه.', { name: line.product_name, n: outstanding(line) }))
      const product = (await lockProducts(x, t, lines)).get(Number(line.product_id)) ?? null
      const bump = (col: string) => x.q.query(`update branch_transfer_lines set ${col} = ${col} + $2, updated_at = ${NOW_SQL} where id = $1`, [line.id, qty])
      if (kind === 'lost') {
        await bump('lost_qty')
        const value = Math.round(Number(line.unit_cost ?? 0) * qty * 1000) / 1000
        // وأمانةُ البوتيك ليست مالَ المحلّ — لا خسارةَ له فيها
        if (product && product.boutique_id === null) {
          await recordLoss(x.q, {
            bid: Number(t.business_id), value, loss: true,
            description: x.c.t('فقد أثناء النقل :number — :name: :reason', { number: t.number, name: line.product_name, reason }),
            at: await nowText(x.q), branchId: Number(t.from_branch_id), userId: Number(user.id), employee: user.name, expenseType: LOSS_TYPE,
            sourceable: { type: TRANSFER_MORPH, id: Number(t.id) },
          })
        }
      } else if (kind === 'returned') {
        await bump('returned_qty')
        if (product) await shelve(x, t, Number(t.from_branch_id), product, qty, MOVE_RETURN, user)
      } else {
        await bump('late_qty')
        if (product) await shelve(x, t, Number(t.to_branch_id), product, qty, MOVE_LATE, user)
      }
      const fresh = (await x.q.query('select * from branch_transfer_lines where branch_transfer_id = $1', [t.id])).rows
      if (fresh.reduce((s: number, l: Row) => s + outstanding(l), 0) === 0) await upd(x, 'branch_transfers', t, { status: S.RECEIVED, closed_at: await nowText(x.q) })
      return reason
    },
    undefined,
    () => ({ line_id: lineId, kind, quantity: qty })
  )
}
export async function cancel(x: X, id: number, reasonRaw: string) {
  const reason = reasonOf(x, reasonRaw)
  await transition(x, id, 'cancel', async (t) => {
    await upd(x, 'branch_transfers', t, { status: S.CANCELLED, decision_reason: reason, closed_at: await nowText(x.q) })
    return reason
  })
}

// ═══ الإنشاء ═══
const tail = (n: string | null) => (n ? phpInt(n.slice(4)) : 0)
export async function nextNumber(q: Queryable, bid: number): Promise<string> {
  const a = (await q.query('select number from branch_transfers where business_id = $1 order by id desc limit 1', [bid])).rows[0]?.number ?? null
  const b = (await q.query('select number from stock_transfers where business_id = $1 order by id desc limit 1', [bid])).rows[0]?.number ?? null
  return 'TRF-' + String(Math.max(tail(a), tail(b)) + 1).padStart(6, '0')
}
async function branchesOf(x: X, bid: number, fromId: number, toId: number): Promise<[Row, Row]> {
  if (fromId === toId) throw new TransferRefused(x.c.t('الفرع المصدر والفرع المستلم واحد — اختر فرعين مختلفين.'))
  const rows = (await x.q.query('select * from branches where business_id = $1 and id = any($2) and deleted_at is null', [bid, [fromId, toId]])).rows
  const by = new Map(rows.map((r: Row) => [Number(r.id), r]))
  if (!by.has(fromId) || !by.has(toId)) throw new TransferRefused(x.c.t('أحد الفرعين ليس من نشاطك.'))
  return [by.get(fromId)!, by.get(toId)!]
}
export async function linesOf(x: X, bid: number, raw: Array<Record<string, any>>): Promise<Array<{ product: Row; quantity: number }>> {
  const wanted = new Map<number, number>()
  for (const row of raw) {
    const pid = phpInt(row?.product_id ?? 0)
    const qty = phpInt(row?.quantity ?? 0)
    if (pid < 1 || qty < 1) throw new TransferRefused(x.c.t('لكلّ سطرٍ صنفٌ وكميةٌ موجبة.'))
    wanted.set(pid, (wanted.get(pid) ?? 0) + qty)
  }
  if (!wanted.size) throw new TransferRefused(x.c.t('أضف صنفًا واحدًا على الأقل.'))
  const products = new Map<number, Row>(
    (
      await x.q.query(
        `select p.*, (select count(*) from recipe_items r where r.product_id = p.id)::int as recipe_items_count
           from products p where p.business_id = $1 and p.id = any($2) and p.deleted_at is null`,
        [bid, [...wanted.keys()]]
      )
    ).rows.map((p: Row) => [Number(p.id), p])
  )
  const out: Array<{ product: Row; quantity: number }> = []
  for (const [pid, quantity] of wanted) {
    const product = products.get(pid)
    if (!product) throw new TransferRefused(x.c.t('أحد الأصناف ليس من نشاطك.'))
    if (!(product.tracks_stock ?? true)) throw new TransferRefused(x.c.t('«:name» غير مرتبط بالمخزون — لا رفَّ له ليُنقل.', { name: product.name }))
    if (product.recipe_items_count > 0) throw new TransferRefused(x.c.t('«:name» يُصنع من وصفة — انقل مكوّناته.', { name: product.name }))
    out.push({ product, quantity })
  }
  return out
}
async function responsibleOf(x: X, bid: number, id: unknown): Promise<Row | null> {
  const n = phpInt(id)
  if (!id || !n) return null
  const u = (await x.q.query('select id, name from users where business_id = $1 and id = $2 and deleted_at is null', [bid, n])).rows[0]
  if (!u) throw new TransferRefused(x.c.t('الموظف المسؤول ليس من نشاطك.'))
  return u
}
export type CreateData = {
  from_branch_id: number; to_branch_id: number; lines: Array<Record<string, any>>; notes?: unknown; responsible_user_id?: unknown
  client_key?: unknown; execute?: boolean; self_approve?: boolean
}
/** BranchTransfers::create — يردّ السند، و`created` = false إن أُعيد ما كُتب بالمفتاح نفسه */
export async function create(x: X, data: CreateData, supplyRequestId: number | null = null, requester: P.User | null = null, preApproved = false): Promise<Row> {
  const user = x.c.user
  const bid = Number(user.business_id)
  if (!(await licensed(x.q, bid))) throw new TransferRefused(await licenceRefusal(x.c, x.q, bid))
  const [from, to] = await branchesOf(x, bid, Number(data.from_branch_id), Number(data.to_branch_id))
  if (!preApproved) {
    if (!P.may(user, A.CREATE)) throw new TransferRefused(x.c.t('ليست لديك صلاحية إنشاء طلب نقل.'))
    if (!(await covers(x.q, user, Number(from.id), Number(to.id)))) throw new TransferRefused(x.c.t('لست مُسنَدًا إلى أحد الفرعين.'))
  }
  const lines = await linesOf(x, bid, data.lines ?? [])
  const responsible = await responsibleOf(x, bid, data.responsible_user_id ?? null)
  const key = clientKey(data.client_key ?? null)
  const asker = requester ?? user
  // ورفوفُ أصنافه قبل المتجر — إن كان سيُخرجها الآن
  if (data.execute) await T5.lockShelves(x.q, bid, lines.map((l) => Number(l.product.id)))
  // رقمٌ واحد لكلّ سند — يُحسب تحت قفل النشاط فلا يتكرّر بين ضغطتين
  await x.q.query('select id from businesses where id = $1 for update', [bid])
  if (key !== null) {
    const existing = (await x.q.query('select * from branch_transfers where business_id = $1 and client_key = $2 limit 1', [bid, key])).rows[0]
    if (existing) return existing
  }
  const number = await nextNumber(x.q, bid)
  const now = await nowText(x.q)
  const id = await insertRow(x.q, 'branch_transfers', {
    business_id: bid, number, status: preApproved ? S.APPROVED : S.PENDING, from_branch_id: from.id, to_branch_id: to.id,
    from_branch_name: from.name, to_branch_name: to.name, branch_supply_request_id: supplyRequestId, notes: text(data.notes ?? null),
    responsible_user_id: responsible?.id ?? null, requested_by: asker.id, requested_by_name: asker.name,
    approved_by: preApproved ? user.id : null, approved_by_name: preApproved ? user.name : null, approved_at: preApproved ? now : null, client_key: key,
  })
  for (const line of lines)
    await insertRow(x.q, 'branch_transfer_lines', {
      business_id: bid, branch_transfer_id: id, product_id: line.product.id, product_name: line.product.name, sku: line.product.sku,
      requested_qty: line.quantity, approved_qty: preApproved ? line.quantity : null,
    })
  let t = (await x.q.query('select * from branch_transfers where id = $1', [id])).rows[0]
  await log(x, t, asker, 'requested', null, S.PENDING, supplyRequestId ? x.c.t('من طلب تزويد') : null)
  if (preApproved) await log(x, t, user, 'approved', S.PENDING, S.APPROVED, x.c.t('اعتُمد مع طلب التزويد'))
  if (data.execute && t.status === S.PENDING) {
    await approve(x, id, {}, Boolean(data.self_approve))
    await prepare(x, id)
    await dispatch(x, id, {})
  }
  t = (await x.q.query('select * from branch_transfers where id = $1', [id])).rows[0]
  return t
}

// ═══ المتحكّم ═══
/** يدخل الشاشةَ من له فعلٌ في التحويلات — في نشاطٍ تفتحه باقتُه، أو له سجلٌّ فيها */
async function enter(c: Ctx): Promise<void> {
  const user = c.user
  if (!(P.isOwner(user) || participates(user))) throw new Abort(403, c.t('ليست لديك صلاحية على تحويلات المخزون.'))
  const bid = Number(user.business_id)
  if (!(await licensed(db, bid)) && !(await first('select 1 from branch_transfers where business_id = $1 limit 1', [bid])))
    throw new Abort(403, await licenceRefusal(c, db, bid))
}
const fmt = (v: unknown): string | null => (v === null || v === undefined ? null : String(v))

function rowOf(t: Row): Row {
  return {
    id: Number(t.id), number: t.number, status: t.status, from: t.from_branch_name, to: t.to_branch_name,
    from_id: t.from_branch_id === null ? null : Number(t.from_branch_id), to_id: t.to_branch_id === null ? null : Number(t.to_branch_id),
    lines_count: Number(t.lines_count ?? 0), quantity: Number(t.lines_qty ?? 0),
    requested_by: t.requested_by_name, approved_by: t.approved_by_name, dispatched_by: t.dispatched_by_name, received_by: t.received_by_name,
    created_at: fmt(t.created_hm), dispatched_at: fmt(t.dispatched_hm), received_at: fmt(t.received_hm),
  }
}
const ROW_SELECT = `t.*, ${HM('t.created_at')} as created_hm, ${HM('t.dispatched_at')} as dispatched_hm, ${HM('t.received_at')} as received_hm,
  (select count(*) from branch_transfer_lines l where l.branch_transfer_id = t.id)::int as lines_count,
  (select coalesce(sum(l.requested_qty), 0) from branch_transfer_lines l where l.branch_transfer_id = t.id)::int as lines_qty`

/** BranchTransfers::visibleTo — شرطُ ما يُعرض للمستخدم */
async function visibleWhere(c: Ctx, params: unknown[]): Promise<string> {
  const user = c.user
  const bind = (v: unknown) => `$${params.push(v)}`
  let where = `t.business_id = ${bind(user.business_id)}`
  if (sees(user)) return where
  if (!participates(user)) return where + ' and 1 = 0'
  // CostsAndLosses::allowedBranches: إسنادٌ ولو لفرعٍ محذوف يقيّد؛ لا إسنادَ = بلا قيد
  const any = Number(await scalar('select count(*) from branch_user where user_id = $1', [user.id])) > 0
  if (!any) return where
  const ids = (await all('select b.id from branch_user bu join branches b on b.id = bu.branch_id where bu.user_id = $1 and b.business_id = $2', [user.id, user.business_id])).map((r) => Number(r.id))
  const list = bind(ids)
  return where + ` and (t.from_branch_id = any(${list}) or t.to_branch_id = any(${list}))`
}

/** BranchTransfers::inTransit — ما قيدَ النقل: كميّتُه وقيمتُه */
export async function inTransit(q: Queryable, bid: number) {
  const rows = (
    await q.query(
      `select l.product_id, l.branch_transfer_id, l.unit_cost, l.sent_qty, l.received_qty, l.lost_qty, l.returned_qty, l.late_qty, p.boutique_id
         from branch_transfer_lines l join branch_transfers t on t.id = l.branch_transfer_id
         left join products p on p.id = l.product_id and p.deleted_at is null
        where l.business_id = $1 and t.status = any($2) order by l.id`,
      [bid, MOVING]
    )
  ).rows.filter((l: Row) => outstanding(l) > 0)
  // صنفٌ حُذف نهائيًّا وهو في الطريق: مفتاحُه فارغٌ كما يجمعه Laravel (groupBy على null)
  const by: Record<string, number> = {}, key = (l: Row) => String(l.product_id ?? '')
  for (const l of rows) by[key(l)] = (by[key(l)] ?? 0) + outstanding(l)
  return {
    quantity: rows.reduce((s: number, l: Row) => s + outstanding(l), 0),
    value: Math.round(rows.reduce((s: number, l: Row) => s + (l.boutique_id !== null ? 0 : Number(l.unit_cost ?? 0) * outstanding(l)), 0) * 1000) / 1000,
    transfers: new Set(rows.map((l: Row) => Number(l.branch_transfer_id))).size,
    products: Object.keys(by).length ? by : [],
  }
}

const validDate = (v: unknown): string | null => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null)

export async function index(c: Ctx, request: LaravelRequest): Promise<Reply> {
  await enter(c)
  const user = c.user
  const bid = Number(user.business_id)
  const params: unknown[] = []
  const bind = (v: unknown) => `$${params.push(v)}`
  let where = await visibleWhere(c, params)
  const visibleParams = [...params]
  const visibleWhereSql = where
  const status = request.input('status')
  if (status && typeof status === 'string') where += ` and t.status = ${bind(status)}`
  const branch = phpInt(request.input('branch'))
  if (branch > 0) {
    const b = bind(branch)
    where += ` and (t.from_branch_id = ${b} or t.to_branch_id = ${b})`
  }
  const from = validDate(request.input('from'))
  if (from) where += ` and t.created_at::date >= ${bind(from)}`
  const to = validDate(request.input('to'))
  if (to) where += ` and t.created_at::date <= ${bind(to)}`
  const s = trim(str(request.input('q')).replaceAll('%', ''))
  if (s !== '' && s !== '0') {
    const like = bind(`%${s}%`)
    where += ` and (t.number ilike ${like} or exists (select 1 from branch_transfer_lines l where l.branch_transfer_id = t.id and (l.product_name ilike ${like} or l.sku ilike ${like})))`
  }
  let perPage = 20
  const rawPer = request.input('per_page')
  if (rawPer !== null && rawPer !== '' && /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)/.test(str(rawPer))) {
    const asked = phpInt(rawPer)
    if (asked >= 1) perPage = Math.min(100, asked)
  }
  const page = resolvePage(request.input('page') === null ? undefined : str(request.input('page')))
  const total = Number(await scalar(`select count(*) from branch_transfers t where ${where}`, params))
  const rows = await all(`select ${ROW_SELECT} from branch_transfers t where ${where} order by t.id desc limit ${perPage} offset ${(page - 1) * perPage}`, params)
  const count = async (statuses: string[]) => Number(await scalar(`select count(*) from branch_transfers t where ${visibleWhereSql} and t.status = any($${visibleParams.length + 1})`, [...visibleParams, statuses]))
  const owner = P.isOwner(user)
  const isLicensed = await licensed(db, bid)
  const query = [...request.all.entries()].map(([k, v]) => [String(k), v === null ? null : str(v)] as [string, string | null])
  const only = Object.fromEntries(['q', 'status', 'branch', 'from', 'to'].filter((k) => request.all.has(k)).map((k) => [k, toJs(request.input(k))]))
  const branches = await all('select id, name from branches where business_id = $1 and deleted_at is null order by id', [bid])
  const url = `${c.http.request.protocol()}://${c.http.request.host()}${c.http.request.url()}`
  return {
    page: 'Admin/Inventory/Transfers/Index',
    props: {
      transfers: rows.map(rowOf),
      pagination: paginateMeta(total, perPage, page, rows.length, url, query),
      filters: Object.keys(only).length ? only : [],
      counts: {
        pending: await count([S.PENDING]),
        approved: await count([S.APPROVED, S.PREPARING]),
        in_transit: await count([S.IN_TRANSIT]),
        discrepancy: await count([S.DISCREPANCY]),
      },
      inTransit: await inTransit(db, bid),
      branches: await Promise.all(branches.map(async (b) => ({ id: Number(b.id), name: b.name, mine: await covers(db, user, Number(b.id)) }))),
      employees: (await all("select id, name from users where business_id = $1 and status = 'نشط' and deleted_at is null order by name", [bid])).map((u) => ({ id: Number(u.id), name: u.name })),
      licensed: isLicensed,
      can: { create: isLicensed && P.may(user, A.CREATE), execute: isLicensed && owner },
    },
  }
}

/** أصنافٌ تُنقل — بحثٌ برصيدها في الفرع المصدر وفي كلّ فرع */
export async function products(c: Ctx, request: LaravelRequest): Promise<Reply> {
  await enter(c)
  const bid = Number(c.user.business_id)
  const branch = phpInt(request.input('branch'))
  const params: unknown[] = [bid]
  const bind = (v: unknown) => `$${params.push(v)}`
  let where = `p.business_id = $1 and p.deleted_at is null and p.tracks_stock = true and not exists (select 1 from recipe_items r where r.product_id = p.id)`
  const ids = [...new Set(str(request.input('ids') ?? '').split(',').map((v) => phpInt(v)).filter((v) => v > 0))].slice(0, 200)
  const s = trim(str(request.input('q')).replaceAll('%', ''))
  if (ids.length) where += ` and p.id = any(${bind(ids)})`
  else if (s !== '' && s !== '0') {
    const like = bind(`%${s}%`)
    where += ` and (p.name ilike ${like} or p.name_en ilike ${like} or p.sku ilike ${like} or p.barcode ilike ${like})`
  }
  const list = await all(`select p.id, p.name, p.sku, p.quantity from products p where ${where} order by p.name limit ${ids.length ? 200 : 20}`, params)
  const books = await T5.books(db as any, bid)
  return {
    json: {
      products: list.map((p) => {
        const b = books[Number(p.id)] ?? {}
        return { id: Number(p.id), name: p.name, sku: p.sku, available: branch > 0 ? Number(b[branch] ?? 0) : null, total: Number(p.quantity), branches: Object.keys(b).length ? b : [] }
      }),
    },
  }
}

export async function store(c: Ctx, request: LaravelRequest): Promise<Reply> {
  await enter(c)
  const data = await request.validateSet(rules.store())
  let transfer: Row
  try {
    transfer = await inTx(c, (x) =>
      create(x, {
        from_branch_id: Number(data.from_branch_id), to_branch_id: Number(data.to_branch_id), lines: Object.values(data.items ?? {}) as Array<Record<string, any>>,
        notes: data.notes ?? null, responsible_user_id: data.responsible_user_id ?? null, client_key: data.client_key ?? null,
        execute: Boolean(data.execute ?? false), self_approve: Boolean(data.self_approve ?? false),
      })
    )
  } catch (e) {
    if (e instanceof ClosedPeriod) return closedPeriod(request, e.message)
    if (e instanceof TransferRefused) return refused(request, e.message, true)
    if (e instanceof Refused) return refused(request, e.message, true)
    throw e
  }
  return { to: routeUrl('admin.inventory.transfers.show', { id: transfer.id }), toast: { msg: c.t('سُجّل السند :number', { number: transfer.number }), type: 'success' } }
}
/** ClosedPeriod::render: JSON ← 422 {message, errors.period}؛ وإلّا back + errors.period + toast خطر (ليس استثناءَ TransferRefused فلا يلتقطه step) */
function closedPeriod(request: LaravelRequest, message: string): Reply {
  if (request.expectsJson()) return { json: { message, errors: { period: [message] } }, status: 422 }
  return { back: true, errors: { period: message }, toast: { msg: message, type: 'danger' }, input: false }
}
/** back()->withErrors(['transfer' => …]) — ومعه withInput في الإنشاء. وعميلُ JSON يتلقّى تحويلًا (الرفضُ ليس استثناءَ تحقّق) */
function refused(request: LaravelRequest, message: string, withInput: boolean): Reply {
  if (withInput && !request.expectsJson()) return { back: true, errors: { transfer: message } }
  return { back: true, errors: { transfer: message }, input: false }
}

export async function show(c: Ctx): Promise<Reply> {
  await enter(c)
  const user = c.user
  const bid = Number(user.business_id)
  const t = await first(
    `select t.*, ${HM('t.created_at')} as created_hm, ${HM('t.dispatched_at')} as dispatched_hm, ${HM('t.received_at')} as received_hm,
            ${HM('t.approved_at')} as approved_hm, ${HM('t.prepared_at')} as prepared_hm,
            (select count(*) from branch_transfer_lines l where l.branch_transfer_id = t.id)::int as lines_count,
            (select coalesce(sum(l.requested_qty), 0) from branch_transfer_lines l where l.branch_transfer_id = t.id)::int as lines_qty,
            (select name from users u where u.id = t.responsible_user_id and u.deleted_at is null) as responsible_name,
            (select number from branch_supply_requests r where r.id = t.branch_supply_request_id) as supply_number
       from branch_transfers t where t.business_id = $1 and t.id = $2`,
    [bid, idParam(c.http.params.id)]
  )
  if (!t) throw modelNotFound('BranchTransfer', c.http.params.id)
  if (!(await canView({ c, q: db }, t))) throw new Abort(403, c.t('هذا السند لا يخصّ فرعًا مسندًا إليك.'))
  const lines = await all('select * from branch_transfer_lines where branch_transfer_id = $1 order by id', [t.id])
  const events = await all(`select *, ${HM('created_at')} as at from branch_operation_events where subject_id = $1 and subject_type = 'transfer' order by id`, [t.id])
  const books = await T5.books(db as any, bid)
  const supply = t.branch_supply_request_id ? await first('select id, number from branch_supply_requests where id = $1', [t.branch_supply_request_id]) : null
  const x = { c, q: db as unknown as PoolClient }
  const abilities: Record<string, boolean> = {}
  for (const step of ['approve', 'reject', 'prepare', 'dispatch', 'receive', 'resolve', 'cancel']) abilities[step] = (await refusal(x, user, step, t)) === null
  return {
    page: 'Admin/Inventory/Transfers/Show',
    props: {
      transfer: {
        ...rowOf(t), notes: t.notes, decision_reason: t.decision_reason, self_approved: Boolean(t.self_approved), responsible: t.responsible_name ?? null,
        supply: supply ? { id: Number(supply.id), number: supply.number } : null,
        stages: {
          requested: { by: t.requested_by_name, at: fmt(t.created_hm) },
          approved: { by: t.approved_by_name, at: fmt(t.approved_hm) },
          prepared: { by: t.prepared_by_name, at: fmt(t.prepared_hm) },
          dispatched: { by: t.dispatched_by_name, at: fmt(t.dispatched_hm) },
          received: { by: t.received_by_name, at: fmt(t.received_hm) },
        },
        lines: lines.map((l) => ({
          id: Number(l.id), product_id: l.product_id === null ? null : Number(l.product_id), name: l.product_name, sku: l.sku,
          requested: l.requested_qty, approved: l.approved_qty, sent: l.sent_qty, received: l.received_qty, lost: l.lost_qty, returned: l.returned_qty, late: l.late_qty,
          outstanding: outstanding(l), unit_cost: l.unit_cost === null ? null : Number(l.unit_cost),
          available: l.product_id ? Number(books[Number(l.product_id)]?.[Number(t.from_branch_id)] ?? 0) : 0,
        })),
        events: events.map((e) => ({ id: Number(e.id), action: e.action, from: e.from_status, to: e.to_status, by: e.user_name, note: e.note, data: e.data, at: fmt(e.at) })),
      },
      can: abilities,
      isOwner: P.isOwner(user),
      isRequester: Number(t.requested_by) === Number(user.id),
    },
  }
}

/** مرحلةٌ واحدة — السندُ من نشاطه، والرفضُ رسالةٌ لا صفحةُ خطأ */
async function step(c: Ctx, id: number, done: string, run: (x: X) => Promise<void>, request: LaravelRequest): Promise<Reply> {
  const t = await first('select id from branch_transfers where business_id = $1 and id = $2', [c.user.business_id, id])
  if (!t) throw modelNotFound('BranchTransfer', id)
  try {
    await inTx(c, run)
  } catch (e) {
    if (e instanceof ClosedPeriod) return closedPeriod(request, e.message)
    if (e instanceof TransferRefused || e instanceof Refused) return { back: true, errors: { transfer: e.message }, input: false }
    throw e
  }
  return back({ msg: done, type: 'success' })
}
const idOf = (c: Ctx) => Number(idParam(c.http.params.id))
export const approveStep = async (c: Ctx, request: LaravelRequest) => {
  const data = await request.validateSet(rules.approve())
  return step(c, idOf(c), c.t('اعتُمد السند'), (x) => approve(x, idOf(c), ints(data.quantities), Boolean(data.self_approve ?? false)), request)
}
export const rejectStep = async (c: Ctx, request: LaravelRequest) => {
  const data = await request.validateSet(rules.reject())
  return step(c, idOf(c), c.t('رُفض الطلب'), (x) => reject(x, idOf(c), data.reason), request)
}
export const prepareStep = (c: Ctx, request: LaravelRequest) => step(c, idOf(c), c.t('السند قيد التحضير'), (x) => prepare(x, idOf(c)), request)
export const sendStep = async (c: Ctx, request: LaravelRequest) => {
  const data = await request.validateSet(rules.send())
  return step(c, idOf(c), c.t('أُرسلت البضاعة — بانتظار الاستلام'), (x) => dispatch(x, idOf(c), ints(data.quantities)), request)
}
export const receiveStep = async (c: Ctx, request: LaravelRequest) => {
  const data = await request.validateSet(rules.receive())
  return step(c, idOf(c), c.t('سُجّل الاستلام'), (x) => receive(x, idOf(c), ints(data.quantities), data.note ?? null), request)
}
export const resolveStep = async (c: Ctx, request: LaravelRequest) => {
  const data = await request.validateSet(rules.resolve())
  return step(c, idOf(c), c.t('سُوّي الفرق'), (x) => resolve(x, idOf(c), phpInt(data.line_id), data.kind, phpInt(data.quantity), data.reason), request)
}
export const cancelStep = async (c: Ctx, request: LaravelRequest) => {
  const data = await request.validateSet(rules.cancel())
  return step(c, idOf(c), c.t('أُلغي السند'), (x) => cancel(x, idOf(c), data.reason), request)
}
