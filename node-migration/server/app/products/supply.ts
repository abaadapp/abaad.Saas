/**
 * C14 — طلباتُ التزويد بين الفروع: Admin\Inventory\SupplyRequestController و App\Support\BranchSupply.
 * الفرعُ يطلب ولا يتحرّك شيء؛ والاعتمادُ يكتب سندَ نقلٍ معتمدًا لكلّ فرعٍ مزوِّد (‎t5f/transfers‎) وحالةَ الطلب وسجلَّه في معاملةٍ واحدة.
 * القفلُ: صفُّ المتجر عند الإنشاء (الرقم ومفتاحُ الضغطتين)، وصفُّ الطلب عند القرار، ثمّ صفُّ المتجر لترقيم السندات.
 */
import type { LaravelRequest } from '../core/validation/index.js'
import * as rules from '../core/validation/generated/admin_inventory_supply_request_controller.js'
import { isArr, toJs, trim } from '../core/validation/php.js'
import { featureAllowed, featureRefusal, loadShop, type Queryable } from '../settings/business.js'
import { C as SC } from '../settings/constants.js'
import { Abort, back, routeUrl, type Ctx, type Reply } from '../settings/http.js'
import * as P from '../settings/permissions.js'
import { paginateMeta, resolvePage } from '../t5/php.js'
import { books } from '../t5/stock.js'
import { create as createTransfer, linesOf, TransferRefused } from '../t5f/transfers.js'
import { all, create, exists, findOrFail, first, idOf, ids, lockShop, NOW, phpInt, phpStr, pool, save, transaction, value, type Q, type Row } from './support/db.js'

const [PENDING, APPROVED, REJECTED, CANCELLED] = ['pending', 'approved', 'rejected', 'cancelled']
/** BranchTransfer::FINAL */
const FINAL = ['received', 'rejected', 'cancelled']
const SUPPLY = 'enterprise_replenishment', TRANSFERS = 'enterprise_transfers'
const minutes = (column: string) => `to_char(${column}, 'YYYY-MM-DD HH24:MI')`
/** ‎(int)‎ لمعرّفٍ أو كمّيّةٍ من المدخل: ما فوق دقّة JS لا صفَّ له ولا رصيد، فيُحبس دونها */
const int = (v: unknown) => Math.max(-Number.MAX_SAFE_INTEGER, Math.min(Number.MAX_SAFE_INTEGER, isArr(v) ? Number((v as { size: number }).size > 0) : phpInt(v)))
const cut = (s: string, n: number) => [...s].slice(0, n).join('')

// ───── من يرى ومن يفعل ─────
const participates = (u: P.User) => (SC.PERMISSIONS.TRANSFER_ACTIONS as string[]).some((a) => P.may(u, a))
/** ‎BranchTransfers::covers‎ لفرعٍ واحد: المالك، أو ‎User::worksAt‎ — فرعٌ قائمٌ من نشاطه، مسنَدٌ إليه أو بلا إسنادٍ أصلًا */
async function covers(q: Queryable, u: P.User, branch: unknown): Promise<boolean> {
  if (P.isOwner(u)) return true
  return Boolean(branch) && exists(q, `select 1 from branches b where b.id = $1 and b.business_id = $2 and b.deleted_at is null
    and (exists (select 1 from branch_user where user_id = $3 and branch_id = b.id) or not exists (select 1 from branch_user where user_id = $3))`, [branch, u.business_id, u.id])
}
const licensed = async (q: Queryable, bid: number, feature = SUPPLY) => featureAllowed(await loadShop(bid, q), feature)
const unlicensed = async (c: Ctx, q: Queryable, feature = SUPPLY) => featureRefusal(c.locale, await loadShop(c.bid, q), feature)

/** وسيطُ ‎`plan`‎ ‏(CheckPlanFeature::ROUTES) على الطلب والاعتماد: قبل المتحكّم وتحقّقه */
const planned = async (c: Ctx) => { if (!(await licensed(pool(c), c.bid))) throw new Abort(403, await unlicensed(c, pool(c))) }
async function enter(c: Ctx): Promise<void> {
  if (!P.isOwner(c.user) && !participates(c.user)) throw new Abort(403, c.t('ليست لديك صلاحية على طلبات التزويد.'))
  if (!(await licensed(pool(c), c.bid)) && !(await exists(pool(c), 'select 1 from branch_supply_requests where business_id = $1', [c.bid])))
    throw new Abort(403, await unlicensed(c, pool(c)))
}
async function canView(c: Ctx, r: Row): Promise<boolean> {
  const u = c.user
  if (P.isOwner(u) || P.may(u, 'transfer.viewAll')) return true
  if (!participates(u)) return false
  return Number(r.requested_by) === Number(u.id) || (await covers(pool(c), u, r.branch_id)) || P.may(u, 'transfer.approve')
}
/** ‎visibleTo‎: الشرطُ على ‎r‎ ومعاملاتُه */
async function visible(c: Ctx): Promise<[string, unknown[]]> {
  const u = c.user, mine = 'r.business_id = $1'
  if (P.isOwner(u) || P.may(u, 'transfer.viewAll') || P.may(u, 'transfer.approve')) return [mine, [c.bid]]
  if (!participates(u)) return [`${mine} and 1 = 0`, [c.bid]]
  // CostsAndLosses::allowedBranches: إسنادٌ ولو لفرعٍ محذوف يقيّد؛ وبلا إسنادٍ لا قيد
  if (!(await exists(pool(c), 'select 1 from branch_user where user_id = $1', [u.id]))) return [mine, [c.bid]]
  const allowed = await ids(pool(c), 'select b.id from branch_user bu join branches b on b.id = bu.branch_id where bu.user_id = $1 and b.business_id = $2', [u.id, c.bid])
  return [`${mine} and (r.branch_id = any($2::bigint[]) or r.requested_by = $3)`, [c.bid, allowed, u.id]]
}
/** سببُ المنع، أو null إن جاز */
async function refusal(c: Ctx, q: Queryable, step: 'approve' | 'reject' | 'cancel', r: Row): Promise<string | null> {
  const mine = Number(r.requested_by) === Number(c.user.id)
  if (r.status !== PENDING) return c.t('الطلب ليس بانتظار المراجعة.')
  if (step === 'cancel' && mine) return null
  if (step === 'approve') for (const feature of [SUPPLY, TRANSFERS]) if (!(await licensed(q, c.bid, feature))) return unlicensed(c, q, feature)
  if (!P.may(c.user, 'transfer.approve')) return c.t('ليست لديك صلاحية مراجعة طلبات التزويد.')
  return step === 'approve' && mine && !P.isOwner(c.user) ? c.t('لا يعتمد صاحبُ الطلب طلبَه — يعتمده غيرُه.') : null
}

// ───── الكتابة ─────
const log = (c: Ctx, tx: Q, id: unknown, action: string, from: string | null, to: string, note: string | null = null, data: unknown = null) =>
  tx.query(`insert into branch_operation_events (business_id, subject_type, subject_id, action, from_status, to_status, user_id, user_name, note, data, created_at) values ($1, 'supply', $2, $3, $4, $5, $6, $7, $8, $9, ${NOW})`,
    [c.bid, id, action, from, to, c.user.id, c.user.name, note, data === null ? null : JSON.stringify(data)])

type Asked = { branch: number; lines: Row[]; notes: string; key: string | null }
async function ask(c: Ctx, a: Asked): Promise<Row> {
  if (!(await licensed(pool(c), c.bid))) throw new TransferRefused(await unlicensed(c, pool(c)))
  if (!P.may(c.user, 'supply.create')) throw new TransferRefused(c.t('ليست لديك صلاحية إنشاء طلب تزويد.'))
  const branch = await first(pool(c), 'select id, name from branches where business_id = $1 and id = $2 and deleted_at is null', [c.bid, a.branch])
  if (!branch) throw new TransferRefused(c.t('الفرع ليس من نشاطك.'))
  if (!(await covers(pool(c), c.user, branch.id))) throw new TransferRefused(c.t('لا تطلب التزويد إلا لفرعٍ مسندٍ إليك.'))
  return transaction(c, async (tx) => {
    const lines = await linesOf({ c, q: tx }, c.bid, a.lines)
    await lockShop(tx, c.bid)
    const again = a.key === null ? null : await first(tx, 'select * from branch_supply_requests where business_id = $1 and client_key = $2', [c.bid, a.key])
    if (again) return again
    const last = await value(tx, 'select number from branch_supply_requests where business_id = $1 order by id desc limit 1', [c.bid])
    const r = await create(tx, 'branch_supply_requests', {
      business_id: c.bid, number: 'SUP-' + String((last ? phpInt(String(last).slice(4)) : 0) + 1).padStart(6, '0'), branch_id: branch.id, branch_name: branch.name, status: PENDING,
      notes: a.notes === '' ? null : cut(a.notes, 1000), requested_by: c.user.id, requested_by_name: c.user.name, client_key: a.key,
    })
    for (const { product, quantity } of lines)
      await create(tx, 'branch_supply_request_lines', { branch_supply_request_id: r.id, business_id: c.bid, product_id: product.id, product_name: product.name, sku: product.sku, requested_qty: quantity })
    await log(c, tx, r.id, 'requested', null, PENDING)
    return r
  })
}
/** يقفل الطلبَ ثمّ يسأل من جديد: حالتُه بعد القفل هي الحكم */
async function locked(c: Ctx, tx: Q, step: 'approve' | 'reject' | 'cancel', id: unknown): Promise<Row> {
  const r = await first(tx, 'select * from branch_supply_requests where id = $1 and business_id = $2 for update', [id, c.bid])
  if (!r) throw new TransferRefused(c.t('هذا الطلب ليس من نشاطك.'))
  const why = await refusal(c, tx, step, r)
  if (why !== null) throw new TransferRefused(why)
  return r
}
const decision = async (c: Ctx, tx: Q, status: string) => ({ status, decided_by: c.user.id, decided_by_name: c.user.name, decided_at: await value(tx, `select ${NOW}::text`) })

async function grant(c: Ctx, tx: Q, id: unknown, plan: Map<number, { source: number; quantity: number }>, selfApprove: boolean): Promise<void> {
  const r = await locked(c, tx, 'approve', id), self = Number(r.requested_by) === Number(c.user.id)
  if (self && !selfApprove) throw new TransferRefused(c.t('أنت من طلب هذا التزويد — اعتمادُه بنفسك يحتاج تأكيدًا صريحًا.'))
  const groups = new Map<number, Row[]>()
  for (const line of await all(tx, 'select * from branch_supply_request_lines where branch_supply_request_id = $1 order by id', [r.id])) {
    const { source, quantity } = plan.get(Number(line.id)) ?? { source: 0, quantity: 0 }, name = line.product_name
    if (quantity < 0 || quantity > Number(line.requested_qty)) throw new TransferRefused(c.t('الكمية المعتمدة من «:name» بين صفر و:max.', { name, max: line.requested_qty }))
    if (quantity > 0) {
      if (source === Number(r.branch_id)) throw new TransferRefused(c.t('«:name»: لا يزوّد الفرعُ نفسَه — اختر فرعًا آخر.', { name }))
      if (!(await exists(tx, 'select 1 from branches where business_id = $1 and id = $2 and deleted_at is null', [c.bid, source]))) throw new TransferRefused(c.t('«:name»: اختر الفرع الذي سيزوّده.', { name }))
      if (!(await covers(tx, c.user, source))) throw new TransferRefused(c.t('لست مُسنَدًا إلى الفرع المزوِّد.'))
      if (!line.product_id) throw new TransferRefused(c.t('«:name» حُذف من المنتجات — لا يُزوَّد.', { name }))
      groups.set(source, [...(groups.get(source) ?? []), { product_id: Number(line.product_id), quantity }])
    }
    await save(tx, 'branch_supply_request_lines', line, { approved_qty: quantity, source_branch_id: quantity > 0 ? source : null })
  }
  if (!groups.size) throw new TransferRefused(c.t('لا كميةَ معتمدة — ارفض الطلب بدل اعتماده فارغًا.'))
  const requester = ((await first(tx, 'select id, name from users where business_id = $1 and id = $2 and deleted_at is null', [c.bid, r.requested_by])) ?? c.user) as P.User
  const numbers: string[] = []
  for (const [source, lines] of groups) {
    const transfer = await createTransfer({ c, q: tx }, { from_branch_id: source, to_branch_id: Number(r.branch_id), lines, notes: c.t('تزويد :number', { number: r.number }) }, Number(r.id), requester, true)
    if (self) await save(tx, 'branch_transfers', transfer, { self_approved: true })
    numbers.push(transfer.number)
  }
  await save(tx, 'branch_supply_requests', r, await decision(c, tx, APPROVED))
  await log(c, tx, r.id, 'approved', PENDING, APPROVED, self ? c.t('اعتمده صاحب النشاط بنفسه بقرارٍ صريح') : null, { transfers: numbers })
}
async function decide(c: Ctx, tx: Q, id: unknown, step: 'reject' | 'cancel', status: string, reason: string): Promise<void> {
  const r = await locked(c, tx, step, id)
  await save(tx, 'branch_supply_requests', r, { ...(await decision(c, tx, status)), decision_reason: cut(reason, 500) })
  await log(c, tx, r.id, status, PENDING, status, reason)
}

// ───── الشاشتان ─────
const ROW = `r.*, ${minutes('r.created_at')} as created_hm, ${minutes('r.decided_at')} as decided_hm,
  (select count(*) from branch_supply_request_lines l where l.branch_supply_request_id = r.id)::int as lines_count,
  (select coalesce(sum(l.requested_qty), 0) from branch_supply_request_lines l where l.branch_supply_request_id = r.id)::bigint as quantity,
  (select array_agg(t.status::text) from branch_transfers t where t.branch_supply_request_id = r.id) as moves`
const number = (v: unknown) => (v === null ? null : Number(v))
const row = (r: Row) => ({
  id: Number(r.id), number: r.number, status: r.status,
  // معتمدٌ لم تُغلق سنداتُه كلُّها «جارٍ»
  progress: r.status !== APPROVED ? r.status : r.moves?.every((s: string) => FINAL.includes(s)) ? 'fulfilled' : 'in_progress',
  branch: r.branch_name, branch_id: number(r.branch_id), requested_by: r.requested_by_name, lines_count: r.lines_count, quantity: Number(r.quantity), created_at: r.created_hm,
})
const branchOptions = async (c: Ctx) =>
  Promise.all((await all(pool(c), 'select id, name from branches where business_id = $1 and deleted_at is null order by id', [c.bid])).map(async (b) => ({ id: Number(b.id), name: b.name, mine: await covers(pool(c), c.user, b.id) })))

export async function supplyIndex(c: Ctx, request: LaravelRequest): Promise<Reply> {
  await enter(c)
  const [mine, seen] = await visible(c), params = [...seen], bind = (v: unknown) => `$${params.push(v)}`
  let where = mine
  const status = request.input('status'), branch = int(request.input('branch')), term = trim(phpStr(request.input('q')).replaceAll('%', '')), asked = phpStr(request.input('per_page'))
  if (typeof status === 'string' && status !== '' && status !== '0') where += ` and r.status = ${bind(status)}`
  if (branch > 0) where += ` and r.branch_id = ${bind(branch)}`
  if (term !== '' && term !== '0') {
    const like = bind(`%${term}%`)
    where += ` and (r.number ilike ${like} or exists (select 1 from branch_supply_request_lines l where l.branch_supply_request_id = r.id and l.product_name ilike ${like}))`
  }
  const size = /^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?\s*$/.test(asked) && int(asked) >= 1 ? Math.min(100, int(asked)) : 20
  const page = resolvePage(request.input('page') === null ? undefined : phpStr(request.input('page')))
  const total = Number(await value(pool(c), `select count(*) from branch_supply_requests r where ${where}`, params))
  const rows = await all(pool(c), `select ${ROW} from branch_supply_requests r where ${where} order by r.id desc limit ${size} offset ${(page - 1) * size}`, params)
  const only = Object.fromEntries(['q', 'status', 'branch'].filter((k) => request.all.has(k)).map((k) => [k, toJs(request.input(k))]))
  const { request: http } = c.http, query = [...request.all.entries()].map(([k, v]): [string, string | null] => [String(k), v === null ? null : phpStr(v)])
  const open = await licensed(pool(c), c.bid)
  return {
    page: 'Admin/Inventory/Supply/Index',
    props: {
      requests: rows.map(row),
      pagination: paginateMeta(total, size, page, rows.length, `${http.protocol()}://${http.host()}${http.url()}`, query),
      filters: Object.keys(only).length ? only : [],
      pendingCount: Number(await value(pool(c), `select count(*) from branch_supply_requests r where ${mine} and r.status = '${PENDING}'`, seen)),
      branches: await branchOptions(c),
      licensed: open,
      canCreate: open && P.may(c.user, 'supply.create'),
    },
  }
}
export async function supplyShow(c: Ctx): Promise<Reply> {
  await enter(c)
  const id = idOf(c), q = pool(c), r = await findOrFail(q, 'BranchSupplyRequest', `select ${ROW} from branch_supply_requests r where r.business_id = $1 and r.id = $2`, [c.bid, id], id)
  if (!(await canView(c, r))) throw new Abort(403, c.t('هذا الطلب لا يخصّ فرعًا مسندًا إليك.'))
  const lines = await all(q, 'select * from branch_supply_request_lines where branch_supply_request_id = $1 order by id', [r.id])
  const moves = await all(q, 'select * from branch_transfers where branch_supply_request_id = $1 order by id', [r.id])
  const events = await all(q, `select *, ${minutes('created_at')} as at from branch_operation_events where subject_type = 'supply' and subject_id = $1 order by id`, [r.id])
  const shelves = await books(q as Q, c.bid)
  const can = async (step: 'approve' | 'reject' | 'cancel') => (await refusal(c, q, step, r)) === null
  return {
    page: 'Admin/Inventory/Supply/Show',
    props: {
      supply: {
        ...row(r), notes: r.notes, decision_reason: r.decision_reason, decided_by: r.decided_by_name, decided_at: r.decided_hm,
        lines: lines.map((l) => ({
          id: Number(l.id), product_id: number(l.product_id), name: l.product_name, sku: l.sku, requested: Number(l.requested_qty), approved: number(l.approved_qty), source_branch_id: number(l.source_branch_id),
          // رصيدُه في كلّ فرع: من يعتمد يرى من عنده ما يكفي
          balances: (l.product_id && shelves[Number(l.product_id)]) || [],
        })),
        transfers: moves.map((t) => ({ id: Number(t.id), number: t.number, status: t.status, from: t.from_branch_name, to: t.to_branch_name })),
        events: events.map((e) => ({ id: Number(e.id), action: e.action, by: e.user_name, note: e.note, data: e.data, at: e.at })),
      },
      branches: await branchOptions(c),
      can: { approve: await can('approve'), reject: await can('reject'), cancel: await can('cancel') },
      isOwner: P.isOwner(c.user),
      isRequester: Number(r.requested_by) === Number(c.user.id),
    },
  }
}

// ───── الأفعال ─────
/** ‎back()->withErrors()‎ تحويلٌ ولو طُلب JSON (الرفضُ ليس استثناءَ تحقّق)، والإنشاءُ وحدَه يعيد المدخل */
const refused = (e: unknown, input?: LaravelRequest): Reply => {
  if (!(e instanceof TransferRefused)) throw e
  return { back: true, errors: { supply: e.message }, input: false, ...(input && { flash: { _old_input: toJs(input.all) } }) }
}
export async function supplyStore(c: Ctx, request: LaravelRequest): Promise<Reply> {
  await planned(c)
  await enter(c)
  const data = await request.validateSet(rules.store()), key = trim(phpStr(data.client_key))
  const lines = (Object.values(data.items) as Row[]).map((l) => ({ product_id: int(l.product_id), quantity: int(l.quantity) }))
  try {
    const r = await ask(c, { branch: int(data.branch_id), lines, notes: trim(phpStr(data.notes)), key: key === '' ? null : cut(key, 64) })
    return { to: routeUrl('admin.inventory.supply.show', { id: r.id }), toast: { msg: c.t('أُرسل طلب التزويد :number', { number: r.number }), type: 'success' } }
  } catch (e) {
    return refused(e, request)
  }
}
async function step(c: Ctx, done: string, work: (tx: Q, id: string) => Promise<void>): Promise<Reply> {
  const id = idOf(c)
  await findOrFail(pool(c), 'BranchSupplyRequest', 'select id from branch_supply_requests where business_id = $1 and id = $2', [c.bid, id], id)
  try {
    await transaction(c, (tx) => work(tx, id))
  } catch (e) {
    return refused(e)
  }
  return back({ msg: c.t(done), type: 'success' })
}
export async function supplyApprove(c: Ctx, request: LaravelRequest): Promise<Reply> {
  await planned(c)
  const data = await request.validateSet(rules.approve())
  const plan = new Map((Object.entries(data.supply) as [string, Row][]).map(([id, l]) => [int(id), { source: int(l.source_branch_id), quantity: int(l.quantity) }]))
  return step(c, 'اعتُمد الطلب وكُتبت سندات النقل', (tx, id) => grant(c, tx, id, plan, [true, 1, '1'].includes(data.self_approve)))
}
const reasoned = (verb: 'reject' | 'cancel', status: string, done: string) => async (c: Ctx, request: LaravelRequest): Promise<Reply> => {
  const reason = trim((await request.validateSet(rules[verb]())).reason)
  return step(c, done, async (tx, id) => {
    if ([...reason].length < 3) throw new TransferRefused(c.t('اكتب السبب — ثلاثة أحرف على الأقل.'))
    await decide(c, tx, id, verb, status, reason)
  })
}
export const supplyReject = reasoned('reject', REJECTED, 'رُفض الطلب')
export const supplyCancel = reasoned('cancel', CANCELLED, 'أُلغي الطلب')
