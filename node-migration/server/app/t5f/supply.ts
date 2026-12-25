/**
 * T5F — طلبات تزويد الفروع: Admin\Inventory\SupplyRequestController + App\Support\BranchSupply.
 * القراءات: index وshow. والكتابات: store وapprove وreject وcancel.
 *
 * الطلبُ ورقة: لا يحرّك رفًّا. والاعتمادُ يكتب سنداتِ نقلٍ معتمدة عبر BranchTransfers::create (transfers.ts) — فيشارك أقفالَها.
 * ترتيب الأقفال في الاعتماد: صفّ الطلب ← (داخل create) صفّ المتجر ← سطورُ الأصناف الخ. ولا رفوفَ هنا (الاعتماد لا يُخرج بضاعة).
 */
import type { LaravelRequest } from '../core/validation/index.js'
import * as rules from '../core/validation/generated/admin_inventory_supply_request_controller.js'
import { str, trim } from '../core/validation/php.js'
import { featureAllowed, featureRefusal, loadShop, type Queryable } from '../settings/business.js'
import { Abort, back, modelNotFound, routeUrl, type Ctx, type Reply } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { all, first, idParam, insertRow, saveRow, scalar } from '../settings/rows.js'
import { db } from '../t4/env.js'
import { paginateMeta, resolvePage } from '../t5/php.js'
import * as T5 from '../t5/stock.js'
import * as TR from './transfers.js'

type Row = Record<string, any>
type X = TR.X
const FEATURE = 'enterprise_replenishment'
const TRANSFER_FEATURE = 'enterprise_transfers'
const SUPPLY_CREATE = 'supply.create'
const TRANSFER_APPROVE = 'transfer.approve'
const TRANSFER_VIEW_ALL = 'transfer.viewAll'
const PENDING = 'pending', APPROVED = 'approved', REJECTED = 'rejected', CANCELLED = 'cancelled'
const FINAL = ['received', 'rejected', 'cancelled']
const HM = TR.HM
const fmt = (v: unknown): string | null => (v === null || v === undefined ? null : String(v))

const licensed = async (q: Queryable, bid: number) => featureAllowed(await loadShop(bid, q), FEATURE)
const sees = (user: P.User) => P.isOwner(user) || P.may(user, TRANSFER_VIEW_ALL)

/** BranchSupply::canView */
async function canView(c: Ctx, q: Queryable, r: Row): Promise<boolean> {
  const user = c.user
  if (Number(r.business_id) !== Number(user.business_id)) return false
  if (sees(user)) return true
  if (!TR.participates(user)) return false
  return Number(r.requested_by) === Number(user.id) || (await TR.covers(q, user, r.branch_id === null ? null : Number(r.branch_id))) || P.may(user, TRANSFER_APPROVE)
}

/** BranchSupply::visibleTo — شرطُ ما يُعرض */
async function visibleWhere(c: Ctx, params: unknown[]): Promise<string> {
  const user = c.user
  const bind = (v: unknown) => `$${params.push(v)}`
  const where = `r.business_id = ${bind(user.business_id)}`
  if (sees(user) || P.may(user, TRANSFER_APPROVE)) return where
  if (!TR.participates(user)) return where + ' and 1 = 0'
  // CostsAndLosses::allowedBranches: إسنادٌ ولو لفرعٍ محذوف يقيّد؛ لا إسنادَ = بلا قيد
  const any = Number(await scalar('select count(*) from branch_user where user_id = $1', [user.id])) > 0
  if (!any) return where
  const ids = (await all('select b.id from branch_user bu join branches b on b.id = bu.branch_id where bu.user_id = $1 and b.business_id = $2', [user.id, user.business_id])).map((r) => Number(r.id))
  return where + ` and (r.branch_id = any(${bind(ids)}) or r.requested_by = ${bind(user.id)})`
}

/** BranchSupply::refusal */
async function refusal(c: Ctx, q: Queryable, user: P.User, step: string, r: Row): Promise<string | null> {
  if (Number(r.business_id) !== Number(user.business_id)) return c.t('هذا الطلب ليس من نشاطك.')
  if (r.status !== PENDING) return c.t('الطلب ليس بانتظار المراجعة.')
  if (step === 'cancel' && Number(r.requested_by) === Number(user.id)) return null
  if (step === 'approve') {
    const bid = Number(r.business_id)
    const supplyOk = await licensed(q, bid)
    const transferOk = featureAllowed(await loadShop(bid, q), TRANSFER_FEATURE)
    if (!supplyOk || !transferOk) return featureRefusal(c.locale, await loadShop(bid, q), supplyOk ? TRANSFER_FEATURE : FEATURE)
  }
  if (!P.may(user, TRANSFER_APPROVE)) return c.t('ليست لديك صلاحية مراجعة طلبات التزويد.')
  if (step === 'approve' && Number(r.requested_by) === Number(user.id) && !P.isOwner(user)) return c.t('لا يعتمد صاحبُ الطلب طلبَه — يعتمده غيرُه.')
  return null
}

async function log(x: X, r: Row, user: P.User, action: string, from: string | null, to: string | null, note: string | null = null, data: unknown = null) {
  await x.q.query(
    `insert into branch_operation_events (business_id, subject_type, subject_id, action, from_status, to_status, user_id, user_name, note, data, created_at)
     values ($1,'supply',$2,$3,$4,$5,$6,$7,$8,$9,${TR.NOW_SQL})`,
    [r.business_id, r.id, action, from, to, user.id, user.name, note, data === null ? null : JSON.stringify(data)]
  )
}

// ═══ الإنشاء ═══

const tail = (n: string | null) => (n ? TR.phpInt(n.slice(4)) : 0)
async function nextNumber(q: Queryable, bid: number): Promise<string> {
  const last = (await q.query('select number from branch_supply_requests where business_id = $1 order by id desc limit 1', [bid])).rows[0]?.number ?? null
  return 'SUP-' + String(tail(last) + 1).padStart(6, '0')
}

type CreateData = { branch_id: number; lines: Array<Record<string, any>>; notes: unknown; client_key: unknown }
async function createRequest(x: X, data: CreateData): Promise<Row> {
  const user = x.c.user
  const bid = Number(user.business_id)
  if (!(await licensed(x.q, bid))) throw new TR.TransferRefused(featureRefusal(x.c.locale, await loadShop(bid, x.q), FEATURE))
  if (!P.may(user, SUPPLY_CREATE)) throw new TR.TransferRefused(x.c.t('ليست لديك صلاحية إنشاء طلب تزويد.'))
  const branch = (await x.q.query('select * from branches where business_id = $1 and id = $2 and deleted_at is null', [bid, Number(data.branch_id ?? 0)])).rows[0]
  if (!branch) throw new TR.TransferRefused(x.c.t('الفرع ليس من نشاطك.'))
  if (!(await TR.covers(x.q, user, Number(branch.id)))) throw new TR.TransferRefused(x.c.t('لا تطلب التزويد إلا لفرعٍ مسندٍ إليك.'))
  const lines = await TR.linesOf(x, bid, data.lines ?? [])
  const keyRaw = trim(str(data.client_key as any))
  const key = keyRaw === '' ? null : [...keyRaw].slice(0, 64).join('')
  const notesRaw = trim(str(data.notes as any))
  // الأقفال: صفّ المتجر أوّلًا — ثمّ الترقيم تحته
  await x.q.query('select id from businesses where id = $1 for update', [bid])
  if (key !== null) {
    const existing = (await x.q.query('select * from branch_supply_requests where business_id = $1 and client_key = $2 limit 1', [bid, key])).rows[0]
    if (existing) return existing
  }
  const id = await insertRow(x.q, 'branch_supply_requests', {
    business_id: bid, number: await nextNumber(x.q, bid), branch_id: branch.id, branch_name: branch.name, status: PENDING,
    notes: notesRaw === '' ? null : [...notesRaw].slice(0, 1000).join(''), requested_by: user.id, requested_by_name: user.name, client_key: key,
  })
  for (const line of lines)
    await insertRow(x.q, 'branch_supply_request_lines', {
      business_id: bid, branch_supply_request_id: id, product_id: line.product.id, product_name: line.product.name, sku: line.product.sku, requested_qty: line.quantity,
    })
  const r = (await x.q.query('select * from branch_supply_requests where id = $1', [id])).rows[0]
  await log(x, r, user, 'requested', null, PENDING)
  return r
}

// ═══ الاعتماد والرفض والإلغاء ═══

type PlanRow = { source_branch_id: number | null; quantity: number }
async function approveRequest(x: X, id: number, plan: Record<number, PlanRow>, selfApprove: boolean): Promise<void> {
  const user = x.c.user
  const locked = (await x.q.query('select * from branch_supply_requests where id = $1 and business_id = $2 for update', [id, user.business_id])).rows[0]
  if (!locked) throw new TR.TransferRefused(x.c.t('هذا الطلب ليس من نشاطك.'))
  const why = await refusal(x.c, x.q, user, 'approve', locked)
  if (why !== null) throw new TR.TransferRefused(why)
  const self = Number(locked.requested_by) === Number(user.id)
  if (self && !selfApprove) throw new TR.TransferRefused(x.c.t('أنت من طلب هذا التزويد — اعتمادُه بنفسك يحتاج تأكيدًا صريحًا.'))
  const bid = Number(locked.business_id)
  const groups = new Map<number, Array<{ product_id: number; quantity: number }>>()
  const lines = (await x.q.query('select * from branch_supply_request_lines where branch_supply_request_id = $1 order by id', [id])).rows
  for (const line of lines) {
    const row = plan[Number(line.id)] ?? null
    const qty = Number(row?.quantity ?? 0)
    const source = Number(row?.source_branch_id ?? 0)
    if (qty < 0 || qty > Number(line.requested_qty))
      throw new TR.TransferRefused(x.c.t('الكمية المعتمدة من «:name» بين صفر و:max.', { name: line.product_name, max: line.requested_qty }))
    if (qty > 0) {
      if (source === Number(locked.branch_id)) throw new TR.TransferRefused(x.c.t('«:name»: لا يزوّد الفرعُ نفسَه — اختر فرعًا آخر.', { name: line.product_name }))
      if (!(await first('select 1 from branches where business_id = $1 and id = $2 and deleted_at is null', [bid, source], x.q as any)))
        throw new TR.TransferRefused(x.c.t('«:name»: اختر الفرع الذي سيزوّده.', { name: line.product_name }))
      if (!(await TR.covers(x.q, user, source))) throw new TR.TransferRefused(x.c.t('لست مُسنَدًا إلى الفرع المزوِّد.'))
      if (!line.product_id) throw new TR.TransferRefused(x.c.t('«:name» حُذف من المنتجات — لا يُزوَّد.', { name: line.product_name }))
      if (!groups.has(source)) groups.set(source, [])
      groups.get(source)!.push({ product_id: Number(line.product_id), quantity: qty })
    }
    await saveRow(x.q, 'branch_supply_request_lines', line, { approved_qty: qty, source_branch_id: qty > 0 ? source : null })
  }
  if (groups.size === 0) throw new TR.TransferRefused(x.c.t('لا كميةَ معتمدة — ارفض الطلب بدل اعتماده فارغًا.'))
  const requester = ((await x.q.query('select * from users where business_id = $1 and id = $2 and deleted_at is null', [bid, locked.requested_by])).rows[0] ?? user) as P.User
  const numbers: string[] = []
  for (const [source, tl] of groups) {
    const transfer = await TR.create(
      x,
      { from_branch_id: source, to_branch_id: Number(locked.branch_id), lines: tl, notes: x.c.t('تزويد :number', { number: locked.number }) },
      Number(locked.id), requester, true
    )
    if (self) await TR.upd(x, 'branch_transfers', transfer, { self_approved: true })
    numbers.push(transfer.number)
  }
  await saveRow(x.q, 'branch_supply_requests', locked, {
    status: APPROVED, decided_by: user.id, decided_by_name: user.name, decided_at: await TR.nowText(x.q),
  })
  await log(x, locked, user, 'approved', PENDING, APPROVED, self ? x.c.t('اعتمده صاحب النشاط بنفسه بقرارٍ صريح') : null, { transfers: numbers })
}

async function decide(x: X, id: number, step: 'reject' | 'cancel', status: string, reasonRaw: string): Promise<void> {
  const user = x.c.user
  const reason = trim(reasonRaw)
  if ([...reason].length < 3) throw new TR.TransferRefused(x.c.t('اكتب السبب — ثلاثة أحرف على الأقل.'))
  const locked = (await x.q.query('select * from branch_supply_requests where id = $1 and business_id = $2 for update', [id, user.business_id])).rows[0]
  if (!locked) throw new TR.TransferRefused(x.c.t('هذا الطلب ليس من نشاطك.'))
  const why = await refusal(x.c, x.q, user, step, locked)
  if (why !== null) throw new TR.TransferRefused(why)
  await saveRow(x.q, 'branch_supply_requests', locked, {
    status, decided_by: user.id, decided_by_name: user.name, decided_at: await TR.nowText(x.q), decision_reason: [...reason].slice(0, 500).join(''),
  })
  await log(x, locked, user, step === 'reject' ? 'rejected' : 'cancelled', PENDING, status, reason)
}

// ═══ المتحكّم ═══

async function enter(c: Ctx): Promise<void> {
  const user = c.user
  if (!(P.isOwner(user) || TR.participates(user))) throw new Abort(403, c.t('ليست لديك صلاحية على طلبات التزويد.'))
  const bid = Number(user.business_id)
  if (!(await licensed(db, bid)) && !(await first('select 1 from branch_supply_requests where business_id = $1 limit 1', [bid])))
    throw new Abort(403, featureRefusal(c.locale, await loadShop(bid, db), FEATURE))
}

const progressOf = (r: Row, statuses: string[]): string => {
  if (r.status !== APPROVED) return r.status
  return statuses.length > 0 && statuses.every((s) => FINAL.includes(s)) ? 'fulfilled' : 'in_progress'
}
function rowOf(r: Row, statuses: string[]): Row {
  return {
    id: Number(r.id), number: r.number, status: r.status, progress: progressOf(r, statuses), branch: r.branch_name,
    branch_id: r.branch_id === null ? null : Number(r.branch_id), requested_by: r.requested_by_name,
    lines_count: Number(r.lines_count ?? 0), quantity: Number(r.lines_qty ?? 0), created_at: fmt(r.created_hm),
  }
}
const branchOptions = async (c: Ctx, bid: number) =>
  Promise.all(
    (await all('select id, name from branches where business_id = $1 and deleted_at is null order by id', [bid])).map(async (b) => ({
      id: Number(b.id), name: b.name, mine: await TR.covers(db, c.user, Number(b.id)),
    }))
  )
const validInt = (v: unknown) => TR.phpInt(v)

export async function index(c: Ctx, request: LaravelRequest): Promise<Reply> {
  await enter(c)
  const user = c.user
  const bid = Number(user.business_id)
  const params: unknown[] = []
  const bind = (v: unknown) => `$${params.push(v)}`
  let where = await visibleWhere(c, params)
  const visibleParams = [...params]
  const visibleSql = where
  const status = request.input('status')
  if (status && typeof status === 'string') where += ` and r.status = ${bind(status)}`
  const branch = validInt(request.input('branch'))
  if (branch > 0) where += ` and r.branch_id = ${bind(branch)}`
  const s = trim(str(request.input('q')).replaceAll('%', ''))
  if (s !== '' && s !== '0') {
    const like = bind(`%${s}%`)
    where += ` and (r.number ilike ${like} or exists (select 1 from branch_supply_request_lines l where l.branch_supply_request_id = r.id and l.product_name ilike ${like}))`
  }
  let perPage = 20
  const rawPer = request.input('per_page')
  if (rawPer !== null && rawPer !== '' && /^[ \t\n\r\v\f]*[+-]?(\d+(\.\d*)?|\.\d+)/.test(str(rawPer))) {
    const asked = validInt(rawPer)
    if (asked >= 1) perPage = Math.min(100, asked)
  }
  const page = resolvePage(request.input('page') === null ? undefined : str(request.input('page')))
  const total = Number(await scalar(`select count(*) from branch_supply_requests r where ${where}`, params))
  const rows = await all(
    `select r.*, ${HM('r.created_at')} as created_hm,
            (select count(*) from branch_supply_request_lines l where l.branch_supply_request_id = r.id)::int as lines_count,
            (select coalesce(sum(l.requested_qty), 0) from branch_supply_request_lines l where l.branch_supply_request_id = r.id)::int as lines_qty,
            coalesce((select array_agg(t.status order by t.id) from branch_transfers t where t.branch_supply_request_id = r.id), '{}') as transfer_statuses
       from branch_supply_requests r where ${where} order by r.id desc limit ${perPage} offset ${(page - 1) * perPage}`,
    params
  )
  const pending = Number(await scalar(`select count(*) from branch_supply_requests r where ${visibleSql} and r.status = $${visibleParams.length + 1}`, [...visibleParams, PENDING]))
  const isLicensed = await licensed(db, bid)
  const query = [...request.all.entries()].map(([k, v]) => [String(k), v === null ? null : str(v)] as [string, string | null])
  const only = Object.fromEntries(['q', 'status', 'branch'].filter((k) => request.all.has(k)).map((k) => [k, request.input(k) === null ? null : request.input(k)]))
  const url = `${c.http.request.protocol()}://${c.http.request.host()}${c.http.request.url()}`
  return {
    page: 'Admin/Inventory/Supply/Index',
    props: {
      requests: rows.map((r) => rowOf(r, r.transfer_statuses ?? [])),
      pagination: paginateMeta(total, perPage, page, rows.length, url, query),
      filters: Object.keys(only).length ? only : [],
      pendingCount: pending,
      branches: await branchOptions(c, bid),
      licensed: isLicensed,
      canCreate: isLicensed && P.may(user, SUPPLY_CREATE),
    },
  }
}

/** back()->withInput()->withErrors(['supply' => …]) — وعميلُ JSON يتلقّى تحويلًا لا 422 */
function refused(request: LaravelRequest, message: string): Reply {
  if (!request.expectsJson()) return { back: true, errors: { supply: message } }
  return { back: true, errors: { supply: message }, input: false }
}

export async function store(c: Ctx, request: LaravelRequest): Promise<Reply> {
  await enter(c)
  const data = await request.validateSet(rules.store())
  let r: Row
  try {
    r = await TR.inTx(c, (x) => createRequest(x, { branch_id: Number(data.branch_id), lines: Object.values(data.items ?? {}) as Array<Record<string, any>>, notes: data.notes ?? null, client_key: data.client_key ?? null }))
  } catch (e) {
    if (e instanceof TR.TransferRefused) return refused(request, e.message)
    throw e
  }
  return { to: routeUrl('admin.inventory.supply.show', { id: r.id }), toast: { msg: c.t('أُرسل طلب التزويد :number', { number: r.number }), type: 'success' } }
}

export async function show(c: Ctx): Promise<Reply> {
  await enter(c)
  const user = c.user
  const bid = Number(user.business_id)
  const r = await first(
    `select r.*, ${HM('r.created_at')} as created_hm, ${HM('r.decided_at')} as decided_hm,
            (select count(*) from branch_supply_request_lines l where l.branch_supply_request_id = r.id)::int as lines_count,
            (select coalesce(sum(l.requested_qty), 0) from branch_supply_request_lines l where l.branch_supply_request_id = r.id)::int as lines_qty
       from branch_supply_requests r where r.business_id = $1 and r.id = $2`,
    [bid, idParam(c.http.params.id)]
  )
  if (!r) throw modelNotFound('BranchSupplyRequest', c.http.params.id)
  if (!(await canView(c, db, r))) throw new Abort(403, c.t('هذا الطلب لا يخصّ فرعًا مسندًا إليك.'))
  const lines = await all('select * from branch_supply_request_lines where branch_supply_request_id = $1 order by id', [r.id])
  const transfers = await all('select * from branch_transfers where branch_supply_request_id = $1 order by id', [r.id])
  const events = await all(`select *, ${HM('created_at')} as at from branch_operation_events where subject_id = $1 and subject_type = 'supply' order by id`, [r.id])
  const books = await T5.books(db as any, bid)
  const abilities: Record<string, boolean> = {}
  for (const step of ['approve', 'reject', 'cancel']) abilities[step] = (await refusal(c, db, user, step, r)) === null
  return {
    page: 'Admin/Inventory/Supply/Show',
    props: {
      supply: {
        ...rowOf(r, transfers.map((t) => t.status)),
        notes: r.notes, decision_reason: r.decision_reason, decided_by: r.decided_by_name, decided_at: fmt(r.decided_hm),
        lines: lines.map((l) => {
          const bal = l.product_id ? books[Number(l.product_id)] ?? {} : {}
          return {
            id: Number(l.id), product_id: l.product_id === null ? null : Number(l.product_id), name: l.product_name, sku: l.sku,
            requested: l.requested_qty, approved: l.approved_qty, source_branch_id: l.source_branch_id === null ? null : Number(l.source_branch_id),
            balances: Object.keys(bal).length ? bal : [],
          }
        }),
        transfers: transfers.map((t) => ({ id: Number(t.id), number: t.number, status: t.status, from: t.from_branch_name, to: t.to_branch_name })),
        events: events.map((e) => ({ id: Number(e.id), action: e.action, by: e.user_name, note: e.note, data: e.data, at: fmt(e.at) })),
      },
      branches: await branchOptions(c, bid),
      can: abilities,
      isOwner: P.isOwner(user),
      isRequester: Number(r.requested_by) === Number(user.id),
    },
  }
}

async function step(c: Ctx, done: string, run: (x: X) => Promise<void>): Promise<Reply> {
  const id = Number(idParam(c.http.params.id))
  const r = await first('select id from branch_supply_requests where business_id = $1 and id = $2', [c.user.business_id, id])
  if (!r) throw modelNotFound('BranchSupplyRequest', id)
  try {
    await TR.inTx(c, run)
  } catch (e) {
    if (e instanceof TR.TransferRefused) return { back: true, errors: { supply: e.message }, input: false }
    throw e
  }
  return back({ msg: done, type: 'success' })
}
export const approveStep = async (c: Ctx, request: LaravelRequest) => {
  const data = await request.validateSet(rules.approve())
  const plan: Record<number, PlanRow> = {}
  for (const [lineId, row] of Object.entries((data.supply ?? {}) as Record<string, Row>))
    plan[TR.phpInt(lineId)] = { source_branch_id: row.source_branch_id === undefined || row.source_branch_id === null ? null : TR.phpInt(row.source_branch_id), quantity: TR.phpInt(row.quantity) }
  const id = Number(idParam(c.http.params.id))
  return step(c, c.t('اعتُمد الطلب وكُتبت سندات النقل'), (x) => approveRequest(x, id, plan, Boolean(data.self_approve ?? false)))
}
export const rejectStep = async (c: Ctx, request: LaravelRequest) => {
  const data = await request.validateSet(rules.reject())
  const id = Number(idParam(c.http.params.id))
  return step(c, c.t('رُفض الطلب'), (x) => decide(x, id, 'reject', REJECTED, data.reason))
}
export const cancelStep = async (c: Ctx, request: LaravelRequest) => {
  const data = await request.validateSet(rules.cancel())
  const id = Number(idParam(c.http.params.id))
  return step(c, c.t('أُلغي الطلب'), (x) => decide(x, id, 'cancel', CANCELLED, data.reason))
}
