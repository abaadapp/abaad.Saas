/**
 * C6 — «جميع عمليات البيع»: ‎Lists\SalesRegister‎ و‎SalesRegisterController‎ — طلباتُ البيع وفواتيرُ العملاء في سجلٍّ واحد، والمغطّى بفاتورةٍ يُعدّ مرّةً.
 * حالُ السداد وعباراتُ الفاتورة من C8 (`orders/support`)، وملفّا CSV وXLSX من C2 (`reports/lists`). وملفُّ العميل عند C8 (`register.ts`) بالاستعلام نفسه على عميلٍ واحد.
 */
import { C } from '../orders/constants.js'
import type { Raw } from '../orders/gate.js'
import { everything, period as periodOf, queryOf, reading, text, type Reading } from '../orders/support/ctx.js'
import { CREDITED_SQL, DEBITED_SQL, DRAFT, ISSUED, JOIN_COVER, OUTSTANDING_SQL, PAID_SQL, CHEQUE_PENDING } from '../orders/support/invoice_sql.js'
import { payStates, STATE_SQL } from '../orders/support/payment_state.js'
import { stage } from '../orders/support/register.js'
import { C as R } from '../reports/constants.js'
import { customerLabel } from '../reports/context.js'
import { listCsv, listFile, listXlsx, moneyLabel, searchTerm, type Dataset } from '../reports/lists.js'
import { Period, type Query } from '../reports/period.js'
import { salesSidesByDoor } from '../reports/ledger.js'
import { fl, r3, t, ymd } from '../reports/php.js'
import { list, raw, run, sql, type Frag, type Row } from '../reports/sql.js'
import { logActivity } from '../settings/activity.js'
import { db } from '../t4/env.js'
import { allows } from '../settings/permissions.js'
import type { Ctx, Handler } from '../settings/http.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { paginateMeta, phpInt, resolvePage } from '../t5/php.js'
import { currentBranchId } from '../t5/shared.js'
import { only, text as strict } from './kit.js'
import { EVERYTHING } from './list.js'

const REG = C.REGISTER, VOIDED = REG.CANCELLED as string[], DOORS = ['pos', 'website', 'invoice', 'unknown']
const STAGES = REG.STAGES as Record<string, string[]>, PAY_STATES = [REG.PAID, REG.PARTIAL, REG.UNPAID, REG.VOID]
const PREP: Record<string, string> = { none: 'بلا تجهيز', waiting: 'بانتظار التجهيز', active: 'قيد التجهيز', done: 'سُلّمت', failed: 'لم تُسلَّم' }
const CANCELLED = `'${R.STR.CANCELLED}'`, LIVE = `customer_invoices.status = '${ISSUED}'`, UNPAID = "o.payment_status = 'غير مدفوع'"
const VOID_SQL = raw(VOIDED.map((s) => `'${s}'`).join(', '))

/** سجلٌّ حُصر بصفوف: مجموعُ القائم منها، لا «ما بِيع» */
const SHOWN = 'قيمة العمليات السارية المعروضة'
type Scope = { r: Reading; query: Query; branch: number | null; period: Period; source: string | null }
const rows = (s: Scope, f: Frag): Promise<Row[]> => run(s.r.db, f)

const orders = ({ r, branch, period, source }: Scope): Frag => sql`select 'order' as kind, o.id as id, o.number as number, coalesce(o.channel, 'unknown') as source, o.customer_name as customer, o.user_id as seller_id, o.employee_name as seller,
    o.branch as branch, o.ordered_at as sold_at, o.total as amount, o.status as status, customer_invoices.id as cover_id, customer_invoices.number as cover_number, ${raw(STATE_SQL)} as pay_state,
    case when o.scheduled_for is null and o.fulfillment_type is null then null else o.status end as prep, null::bigint as prep_id,
    ${raw(`case when o.status = ${CANCELLED} then 0 when ${LIVE} then null when ${UNPAID} then 0 else o.total - coalesce(o.balance_due, 0) end as paid,
    case when o.status = ${CANCELLED} then 0 when ${LIVE} then null when ${UNPAID} then o.total else coalesce(o.balance_due, 0) end as due,
    case when ${LIVE} and o.status <> ${CANCELLED} then null else 0 end as credited, 0 as debited`)}
  from orders as o ${raw(JOIN_COVER)} where o.business_id = ${r.bid} and o.is_held = false${branch === null ? raw('') : sql` and o.branch_id = ${branch}`}${source === null ? raw('') : source === 'unknown' ? raw(' and o.channel is null') : sql` and o.channel = ${source}`}${period.bound('o.ordered_at')}`
const invoices = ({ r, branch, period }: Scope): Frag => sql`select 'invoice' as kind, customer_invoices.id as id, customer_invoices.number as number, 'invoice' as source, coalesce(c.name, customer_invoices.customer_name) as customer, customer_invoices.created_by as seller_id, u.name as seller,
    b.name as branch, cast(customer_invoices.issued_at as timestamp) as sold_at, customer_invoices.total as amount, customer_invoices.status as status, customer_invoices.id as cover_id, customer_invoices.number as cover_number,
    ${raw(`case when not (${LIVE}) then '${REG.VOID}' when ${OUTSTANDING_SQL} <= 0.0005 then '${REG.PAID}' when ${PAID_SQL} > 0 then '${REG.PARTIAL}' else '${REG.UNPAID}' end as pay_state,
    case when p.id is null then null when p.activated_at is null then '${REG.AWAITING}' else p.status end as prep, p.id as prep_id,
    case when ${LIVE} then ${PAID_SQL} else 0 end as paid, case when ${LIVE} and ${OUTSTANDING_SQL} > 0 then ${OUTSTANDING_SQL} else 0 end as due,
    case when ${LIVE} then ${CREDITED_SQL} else 0 end as credited, case when ${LIVE} then ${DEBITED_SQL} else 0 end as debited`)}
  from customer_invoices left join customers as c on c.id = customer_invoices.customer_id left join users as u on u.id = customer_invoices.created_by left join branches as b on b.id = customer_invoices.branch_id
    left join customer_invoice_preparations as p on p.customer_invoice_id = customer_invoices.id
  where customer_invoices.business_id = ${r.bid} and customer_invoices.status <> ${DRAFT} and not exists (select 1 from customer_invoice_orders as l where l.customer_invoice_id = customer_invoices.id)${branch === null ? raw('') : sql` and customer_invoices.branch_id = ${branch}`}${period.bound('customer_invoices.issued_at', true)}`

/** ‎filtered‎ — مصدرٌ باسم r بشروط الشاشة كلِّها */
function filtered(s: Scope): Frag {
  const { query, source } = s
  const from = source === 'invoice' ? invoices(s) : source === null ? sql`${orders(s)} union all ${invoices(s)}` : orders(s)
  const conditions: Frag[] = []
  const term = searchTerm(query)
  if (term !== '' && term !== '0') conditions.push(sql`(r.number ilike ${`%${term}%`} or r.customer ilike ${`%${term}%`} or r.seller ilike ${`%${term}%`} or r.cover_number ilike ${`%${term}%`})`)
  const seller = text(query, 'seller')
  if (seller === 'website') conditions.push(sql`r.source = 'website'`)
  else if (seller === 'none') conditions.push(sql`r.seller_id is null and r.source <> 'website'`)
  else if (/^\d+\n?$/.test(seller)) conditions.push(sql`r.seller_id = ${phpInt(seller)}`)
  const pay = text(query, 'payment_state'), prep = text(query, 'prep'), state = text(query, 'state')
  if (PAY_STATES.includes(pay)) conditions.push(sql`r.pay_state = ${pay}`)
  if (prep === 'none') conditions.push(sql`r.prep is null`)
  else if (Object.hasOwn(STAGES, prep)) conditions.push(sql`r.prep in (${list(STAGES[prep])})`)
  if (state === 'cancelled') conditions.push(sql`r.status in (${VOID_SQL})`)
  if (state === 'live') conditions.push(sql`r.status not in (${VOID_SQL})`)
  return conditions.reduce((f, x) => sql`${f} and ${x}`, sql`from (${from}) as r where true`)
}
const sorted = sql`order by r.sold_at desc, r.kind asc, r.id desc`

// ── الصفّ ──
type Pay = { state: string; label: string }
async function pays(s: Scope, found: Row[]): Promise<Map<string, Pay>> {
  const of = (kind: string) => found.filter((x) => x.kind === kind)
  const out = new Map([...(await payStates(s.r, of('order').map((x) => Number(x.id))))].map(([id, p]) => ['order:' + id, p]))
  const direct = of('invoice')
  if (!direct.length) return out
  const cheques = new Set((await rows(s, sql`select a.customer_invoice_id as id from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id
    where a.customer_invoice_id in (${list(direct.map((x) => Number(x.id)))}) and p.cancelled_at is null and p.cheque_status = ${CHEQUE_PENDING} group by a.customer_invoice_id having sum(a.amount) > 0.0005`)).map((x) => Number(x.id)))
  for (const x of direct) out.set('invoice:' + x.id, { state: x.pay_state, label: x.pay_state === REG.PAID && cheques.has(Number(x.id)) ? 'شيك تحت التحصيل' : x.pay_state })
  return out
}
/** من فتح الصندوقَ على هذا البيع: آخرُ سطر ‎checkout‎ في سجلّ النشاط */
async function accounts(s: Scope, found: Row[]): Promise<Map<number, Row>> {
  const ids = found.filter((x) => x.kind === 'order').map((x) => Number(x.id))
  if (!ids.length) return new Map()
  return new Map((await rows(s, sql`select subject_id, user_id, user_name from activity_logs where business_id = ${s.r.bid} and action = 'checkout' and subject_type is null and subject_id in (${list(ids)}) order by id`)).map((a) => [Number(a.subject_id), a]))
}
const CHANNEL: Record<string, string> = { pos: 'نقطة البيع', website: 'الموقع الإلكتروني' }
const TYPE: Record<string, string> = { pos: 'بيع نقطة البيع', website: 'طلب موقع' }
function shape(s: Scope, x: Row, pay: Map<string, Pay>, account?: Row): Row {
  const order = x.kind === 'order', web = x.source === 'website', named = !web && String(x.seller ?? '').trim() !== '', seller = x.seller_id ? Number(x.seller_id) : null, debited = r3(fl(x.debited)), key = `${x.kind}:${x.id}`
  return {
    key, kind: x.kind, id: Number(x.id), number: x.number, type: order ? (TYPE[x.source] ?? 'طلب بيع') : 'فاتورة عميل', source: x.source, source_label: order ? t(s.r.locale, CHANNEL[x.source] ?? 'غير محدّدة') : 'فاتورة عميل',
    customer: order ? customerLabel(s.r.locale, x.customer) : x.customer || '—', seller_kind: web ? 'website' : named ? 'person' : 'unknown', seller: named ? x.seller : null, seller_id: seller,
    account: account?.user_id && Number(account.user_id) !== seller ? account.user_name : null, branch: x.branch || null, date: x.sold_at === null ? '—' : String(x.sold_at).slice(0, order ? 16 : 10), amount: r3(fl(x.amount)),
    credited: x.credited === null ? null : r3(fl(x.credited)), ...(debited > 0 ? { debited } : {}), pay_state: x.pay_state, pay: pay.get(key) ?? null, cover: order && x.cover_id ? { id: Number(x.cover_id), number: x.cover_number } : null,
    prep: x.prep, prep_stage: stage(x.prep), status: x.status, cancelled: VOIDED.includes(x.status), prep_id: x.prep_id ? Number(x.prep_id) : null,
  }
}

// ── المجاميع ──
/** نصيبُ كلّ طلبٍ مغطًّى من تحصيل فاتورته وإشعاراتها، بترتيب الطلبات حتّى ينفد */
async function coveredShares(s: Scope, base: Frag): Promise<Map<number, { paid: number; credited: number; due: number }>> {
  const pools = await rows(s, sql`select id, ${raw(PAID_SQL)} as paid, (select coalesce(sum(n.amount), 0) from customer_credit_notes n where n.customer_invoice_id = customer_invoices.id and n.source = ${R.STR.NOTE_MANUAL}) as credited
    from customer_invoices where id in (select x.id from customer_invoice_orders l join customer_invoices x on x.id = l.customer_invoice_id where l.order_id in (select r.id ${base} and r.kind = 'order' and r.paid is null) and x.status = ${ISSUED})`)
  const left = new Map(pools.map((p) => [Number(p.id), { paid: fl(p.paid), credit: fl(p.credited) }]))
  const members = await rows(s, sql`select l.customer_invoice_id, o.id, o.total from customer_invoice_orders as l join orders as o on o.id = l.order_id where l.customer_invoice_id = any(${[...left.keys()]}::bigint[]) and o.status <> ${R.STR.CANCELLED} order by o.ordered_at, o.id`)
  return new Map(members.map((o) => {
    const pool = left.get(Number(o.customer_invoice_id))!, total = fl(o.total), credited = Math.min(pool.credit, total)
    pool.credit -= credited
    const paid = Math.min(pool.paid, total - credited)
    pool.paid -= paid
    return [Number(o.id), { paid: r3(paid), credited: r3(credited), due: r3(total - credited - paid) }]
  }))
}
async function totals(s: Scope) {
  const base = filtered(s), gross = sql`sum(case when r.status in (${VOID_SQL}) then 0 else r.amount end)`
  // قراءةٌ واحدةٌ للسجلّ بأبوابه، والمجموعُ مجموعُها
  const doors = await rows(s, sql`select r.source as source, count(*) as n, ${gross} as gross, sum(coalesce(r.credited, 0)) as credited, sum(coalesce(r.debited, 0)) as debited, sum(coalesce(r.paid, 0)) as paid, sum(coalesce(r.due, 0)) as due, sum(case when r.status in (${VOID_SQL}) then 1 else 0 end) as voided ${base} group by r.source`)
  const all = Object.fromEntries(['n', 'gross', 'credited', 'debited', 'paid', 'due', 'voided'].map((k) => [k, r3(doors.reduce((a, g) => a + fl(g[k]), 0))])) as Record<string, number>
  const covered = new Map((await rows(s, sql`select r.id, r.source ${base} and r.kind = 'order' and r.paid is null and r.status not in (${VOID_SQL})`)).map((x) => [Number(x.id), x.source as string]))
  const by = Object.fromEntries(DOORS.map((k) => [k, { count: 0, sales: 0 }])), door = (k: string) => by[k] ?? by.unknown
  for (const g of doors) {
    door(g.source).count += Number(g.n) - Number(g.voided)
    door(g.source).sales += fl(g.gross) - fl(g.credited) + fl(g.debited)
  }
  let credited = fl(all.credited), paid = fl(all.paid), due = fl(all.due)
  if (covered.size) for (const [id, share] of await coveredShares(s, base)) {
    if (!covered.has(id)) continue
    credited += share.credited
    paid += share.paid
    due += share.due
    door(covered.get(id)!).sales -= share.credited
  }
  for (const v of Object.values(by)) v.sales = r3(v.sales)
  const listed = r3(fl(all.gross) - credited + fl(all.debited)), voided = Number(all.voided ?? 0), live = Number(all.n) - voided
  const rest = { count: Number(all.n), live_count: live, average: live > 0 ? r3(listed / live) : 0, collected: r3(paid), outstanding: r3(due), cancelled: voided }
  // سجلٌّ لم يُحصر بصفوفٍ بعينها (بحثٌ أو موظّفٌ أو حال): مبيعاتُه هي مبيعاتُ الدفتر للفترة والفرع والباب — «إجمالي المبيعات» وما رُدَّ وأُلغي والصافي
  // كما في لوحة التحكّم والتقارير. والمحصورُ بصفوفٍ مجموعُ صفوفه كما كان: جزءٌ لا دفترَ له. والمحصَّلُ والمتبقّي من المستندات في الحالين.
  if (searchTerm(s.query) !== '' || ['seller', 'payment_state', 'prep', 'state'].some((k) => text(s.query, k) !== '')) return { ...rest, by_source: by, sales: listed, returns: null, net_sales: null }
  const w = { start: s.period.start, end: s.period.end, branch: s.branch }, sold = await salesSidesByDoor(s.r as any, w)
  // المتجرُ مجموعُ أبوابه وما لا بابَ له: قراءةٌ واحدة للدفتر
  const whole = [...sold].filter(([k]) => s.source === null || k === s.source).reduce((a, [, v]) => ({ gross: r3(a.gross + v.gross), undone: r3(a.undone + v.undone), net: r3(a.net + v.net) }), { gross: 0, undone: 0, net: 0 })
  for (const k of DOORS) by[k].sales = s.source === null || s.source === k ? (sold.get(k)?.gross ?? 0) : 0
  return { ...rest, by_source: by, sales: whole.gross, returns: whole.undone, net_sales: whole.net }
}

/** المجاميعُ نفسُها لورقة السجلّ (pdf/native/sales_register.ts): ما على الشاشة بمرشِّحاتها */
export async function totalsFor(r: Reading, query: Query, branch: number | null) {
  const period = periodOf(r, query, everything(r), ['dates'])
  return totals({ r, query, period, branch, source: sourceOf(query, null) })
}

// ── الشاشات الثلاث ──
const sourceOf = (query: Query, fixed: string | null) => { const s = fixed ?? text(query, 'source'); return DOORS.includes(s) ? s : null }
const branchName = async (r: Reading, branch: number | null): Promise<string> =>
  (branch === null ? null : (await run(r.db, sql`select name from branches where id = ${branch} and business_id = ${r.bid} and deleted_at is null`))[0]?.name) ?? t(r.locale, 'كل الفروع')
async function sellers({ r }: Scope) {
  const found = await run(r.db, sql`select id, name, status, deleted_at from users where business_id = ${r.bid} and role <> 'super_admin' and (id in (select user_id from orders where business_id = ${r.bid} and user_id is not null
    union select created_by from customer_invoices where business_id = ${r.bid} and created_by is not null) or (deleted_at is null and status = 'نشط')) order by name asc`)
  return found.map((u) => ({ value: String(u.id), label: u.deleted_at !== null || u.status !== 'نشط' ? `${u.name} (${t(r.locale, 'غير نشط')})` : u.name }))
}
const FILTERS = ['q', 'seller', 'source', 'payment_state', 'prep', 'state']
const scope = async (c: Ctx, request: LaravelRequest, fixed: string | null): Promise<Scope> => {
  for (const k of FILTERS) if (k !== 'source' || fixed === null) strict(request, k)
  const r = reading(c), query = queryOf(request), period = periodOf(r, query, everything(r), ['dates'])
  return { r, query, period, branch: await currentBranchId(r.bid, c.session), source: sourceOf(query, fixed) }
}
const screen =
  (fixed: string | null): Handler =>
  async (c, request) => {
    const s = await scope(c, request, fixed), { r, query, period } = s
    const base = filtered(s), asked = phpInt(query.per_page), per = [20, 50, 100].includes(asked) ? asked : 20, page = resolvePage(typeof query.page === 'string' ? query.page : undefined)
    const sums = await totals(s), total = sums.count
    const found = total ? await rows(s, sql`select r.* ${base} ${sorted} limit ${per} offset ${String(BigInt(page - 1) * BigInt(per))}`) : []
    const [owners, pay] = [await accounts(s, found), await pays(s, found)]
    const pairs = Object.entries(query).flatMap(([k, v]) => (Array.isArray(v) ? v.map((x, i) => [`${k}[${i}]`, String(x)]) : [[k, v === null ? null : String(v)]]) as [string, string | null][]), req = c.http.request
    const picked = only(request, ...FILTERS, 'per_page')
    const kept = { ...period.params, ...(Array.isArray(picked) ? {} : picked) }
    return {
      page: 'Admin/CustomerInvoices/Sales',
      props: {
        rows: found.map((x) => shape(s, x, pay, x.kind === 'order' ? owners.get(Number(x.id)) : undefined)),
        pagination: paginateMeta(total, per, page, found.length, `${req.protocol()}://${req.host()}${req.url(false).split('?')[0]}`, pairs), filters: Object.keys(kept).length ? kept : [], period: await period.screen(r, EVERYTHING), source: fixed,
        totals: sums, sellers: await sellers(s), paymentStates: PAY_STATES, prepStages: PREP, branch: s.branch === null ? null : await branchName(r, s.branch), mayPrepare: allows(c.user, 'preparation'),
        unknownCount: fixed === null ? null : Number((await rows(s, sql`select count(*) as n ${filtered({ ...s, source: 'unknown' })}`))[0].n),
      },
    }
  }
export const index = screen(null), pos = screen('pos'), website = screen('website')

// ── الملفّان ──
async function dataset(s: Scope): Promise<Dataset> {
  const { r, query, period } = s, l = r.locale
  const found = await rows(s, sql`select r.* ${filtered(s)} ${sorted}`), pay = await pays(s, found), sum = await totals(s), money = await moneyLabel(r)
  const T = (v: string) => t(l, v), seller = text(query, 'seller'), prep = text(query, 'prep'), asked = text(query, 'payment_state'), state = text(query, 'state')
  const who = seller === '' ? null : seller === 'website' ? T('الموقع الإلكتروني') : seller === 'none' ? T('غير مرتبط بحساب موظف') : ((await rows(s, sql`select name from users where business_id = ${r.bid} and id = ${phpInt(seller)}`))[0]?.name ?? null)
  return {
    title: T('جميع عمليات البيع'), file: 'sales-register', fileParts: period.kind === 'all' ? [ymd(r.now)] : period.fileParts(), branch: await branchName(r, s.branch),
    filters: [
      [T('البحث'), searchTerm(query)], [T('المصدر'), s.source === null ? null : T(s.source === 'invoice' ? 'فاتورة عميل' : (CHANNEL[s.source] ?? 'غير محدّدة'))], [T('الموظف'), who], [T('السداد'), PAY_STATES.includes(asked) ? T(asked) : null],
      [T('التجهيز'), Object.hasOwn(PREP, prep) ? T(PREP[prep]) : null], [T('الحالة'), state === 'cancelled' ? T('ملغاة') : state === 'live' ? T('سارية') : null], [T('الفترة'), period.kind === 'all' ? null : period.label()],
    ],
    columns: [
      ...['رقم العملية', 'النوع', 'المصدر', 'العميل', 'الموظف', 'الفرع'].map((v) => ({ label: T(v), kind: 'text' as const })), { label: T('التاريخ'), kind: 'datetime' }, { label: money('المبلغ'), kind: 'money' },
      ...['السداد', 'التجهيز', 'الحالة', 'الفاتورة'].map((v) => ({ label: T(v), kind: 'text' as const })),
    ],
    rows: found.map((x) => {
      const v = shape(s, x, pay)
      return {
        cells: [v.number, T(v.type), T(v.source_label), v.customer, v.seller_kind === 'website' ? T('الموقع الإلكتروني') : v.seller_kind === 'unknown' ? T('غير محدد') : v.seller, v.branch ?? '—', v.date, v.amount, T(v.pay?.label ?? v.pay_state),
          v.prep === null ? '—' : T(v.prep), T(String(v.status)), v.cover?.number ?? '—'],
        fill: v.cancelled ? 'FEF3C7' : null,
      }
    }),
    totals: [
      [money(sum.returns === null ? SHOWN : 'إجمالي المبيعات'), sum.sales], ...(sum.returns ? [[money('مرتجعات وإلغاءات'), sum.returns], [money('صافي المبيعات'), sum.net_sales]] as [string, number][] : []), [money('مبيعات الموقع الإلكتروني'), sum.by_source.website.sales], [money('مبيعات فواتير العملاء'), sum.by_source.invoice.sales], [money('مبيعات نقطة البيع'), sum.by_source.pos.sales],
      [T('عدد عمليات البيع'), sum.live_count, 'int'], [money('متوسط قيمة البيع'), sum.average], [money('المبالغ المحصلة'), sum.collected], [money('المبالغ المتبقية'), sum.outstanding], [T('العمليات الملغاة'), sum.cancelled, 'int'],
    ],
  }
}
const download =
  (ext: 'csv' | 'xlsx') =>
  async (c: Ctx, request: LaravelRequest): Promise<Raw> => {
    if (ext === 'xlsx') await logActivity(db, c, 'report', 'صدّر سجلّ عمليات البيع (Excel)')
    const s = await scope(c, request, null), data = await dataset(s), token = s.query.download_token
    if (typeof token === 'string' && /^[A-Za-z0-9]{6,40}$/.test(token)) c.http.response.plainCookie('download_token', token, { encode: false, maxAge: 60, path: '/', httpOnly: false, secure: false, sameSite: 'lax' })
    return {
      raw: ext === 'csv' ? Buffer.from(listCsv(data), 'utf8') : await listXlsx(s.r, data, String(c.shop?.business.name ?? '')),
      type: ext === 'csv' ? 'text/csv; charset=UTF-8' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      headers: { 'content-disposition': `attachment; filename=${listFile(data, ext)}` },
    }
  }
export const csv = download('csv'), xlsx = download('xlsx')
