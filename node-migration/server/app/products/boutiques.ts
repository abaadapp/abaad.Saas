/**
 * C14 — BoutiqueController: قائمةُ البوتيكات وتعريفُها وحذفُها وإسنادُ الأصناف إليها. ومالُها (ورقةُ البوتيك، التسوية، السداد، المرتجعات،
 * المعلَّقات، شاشةُ المبيعات) لم يُنقل ويبقى مسارُه عند Laravel؛ وما خلف سياسةٍ لم تُعتمد بعد 404 كما فيه.
 */
import * as V from '../core/validation/generated/admin_boutique_controller.js'
import type { LaravelRequest } from '../core/validation/index.js'
import { str, type PhpValue } from '../core/validation/php.js'
import { addMonths, fY, r3, startOfMonth, ym, ymd } from '../reports/php.js'
import { logActivity } from '../settings/activity.js'
import type { Queryable } from '../settings/business.js'
import { back, routeUrl, type Ctx, type Handler, type Reply } from '../settings/http.js'
import { lockShelves } from '../t5/stock.js'
import { Access, allow, allowMoney, boutiqueOf, enforceShop } from './support/boutique_access.js'
import { openInvoiceDues, ORDER_COLLECTED, READY, refusal } from './support/boutique_history.js'
import { SOLD_SQL } from './support/constants.js'
import { all, create, declareCasts, exists, findOrFail, first, forbid, idOf, NOW, phpFloat, phpInt, phpStr, pool, refuse, run, save, transaction, value, type Row } from './support/db.js'
import { allows, may } from '../settings/permissions.js'
import * as Report from './support/boutique_report.js'
import * as Sheets from './support/boutique_sheets.js'
import { queryText } from './support/list.js'
import { duesActive } from '../t5/product_view.js'
import { statusFor } from '../t5/round.js'
import { NotPorted } from '../t3/sale.js'
import * as Sales from './support/boutique_sales.js'
import { json } from './http.js'
import { clock } from './support/season_cycle.js'

declareCasts('boutiques', { active: 'bool', commission_rate: 'dec2' })
const ANSWERS = ['accrual_q1', 'accrual_q2', 'accrual_q3', 'accrual_q4', 'accrual_q5', 'accrual_q6', 'accrual_q7', 'accrual_q8']
const CLASSIFICATION = ['contract_ref', ...ANSWERS, 'tax_registration_no', 'tax_registered_on', 'accrual_signoff_ref']
const trim = (v: unknown) => phpStr(v).replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')

// ───────── القائمة ─────────
/** ما بيع لكلّ بوتيكٍ في الشهر من الطلبات، وما حُصِّل من بنود فواتير العملاء */
async function monthlyGross(q: Queryable, bid: number, period: string, pendingOnly: boolean): Promise<Map<number, number>> {
  const from = `${period.slice(0, 7)}-01 00:00:00`
  const month = (column: string) => `${column} between $2::timestamp and $2::timestamp + interval '1 month' - interval '1 second'`
  const waiting = `and i.boutique_settlement_id is null and (i.boutique_policy is null or i.order_id in (select id from orders where business_id = $1 and ${ORDER_COLLECTED}))`
  const sold = await all(q, `select i.boutique_id, sum(i.total) as gross from order_items i where i.boutique_id is not null ${pendingOnly ? waiting : ''} and i.order_id in (select id from orders where business_id = $1 and ${SOLD_SQL} and ${month('ordered_at')}) group by i.boutique_id`, [bid, from])
  const invoices = await all(q, `select l.boutique_id, sum(l.gross - l.returned_gross) as gross from boutique_invoice_lines l where ${READY} and ${month('l.collected_at')} group by l.boutique_id`, [bid, from])
  const settled = pendingOnly
    ? []
    : await all(q, `select l.boutique_id, sum(l.gross - l.returned_gross) as gross from boutique_invoice_lines l where l.business_id = $1 and l.boutique_settlement_id is not null and ${month('l.collected_at')} group by l.boutique_id`, [bid, from])
  const out = new Map(sold.map((r) => [Number(r.boutique_id), Number(r.gross)]))
  for (const r of [...invoices, ...settled]) out.set(Number(r.boutique_id), r3((out.get(Number(r.boutique_id)) ?? 0) + Number(r.gross)))
  return out
}
const periods = (c: Ctx) =>
  Array.from({ length: 13 }, (_, i) => addMonths(startOfMonth(clock()), -i)).map((m) => ({ value: ym(m), label: fY(c.locale === 'en' ? 'en' : 'ar', m) }))

export const index: Handler = async (c, request) => {
  await enforceShop(c)
  allow(c, Access.view(c.user))
  const q = pool(c), money = Access.read(c.user), period = Sales.periodOf(request.input('period'))
  const [gross, pending] = money ? [await monthlyGross(q, c.bid, period, false), await monthlyGross(q, c.bid, period, true)] : []
  const rows = await all(
    q,
    `select b.*, (select count(*) from products p where p.boutique_id = b.id and p.deleted_at is null) as n,
            exists (select 1 from boutique_settlements s where s.business_id = $1 and s.boutique_id = b.id and s.period = $2) as settled
       from boutiques b where b.business_id = $1 order by b.active desc, b.name`,
    [c.bid, period]
  )
  return {
    page: 'Admin/Boutiques/Index',
    props: {
      boutiques: rows.map((b) => ({
        id: Number(b.id), name: b.name, name_en: b.name_en, phone: b.phone, contact_person: b.contact_person, active: b.active, products_count: Number(b.n),
        ...(money
          ? {
              rate: Number(b.commission_rate), notes: b.notes, returns_terms: b.returns_terms, returns_terms_ref: b.returns_terms_ref,
              gross: r3(gross!.get(Number(b.id)) ?? 0), pending: r3(pending!.get(Number(b.id)) ?? 0), settled: b.settled,
            }
          : {}),
      })),
      canSeeMoney: money,
      canCreate: Access.manage(c.user) && Access.terms(c.user),
      canEdit: Access.manage(c.user) && money,
      canTerms: Access.terms(c.user),
      period,
      periods: periods(c),
    },
  }
}

// ───────── المبيعات ─────────
/** BoutiqueController::salesShop — المالُ لمن يقرؤه */
async function salesShop(c: Ctx): Promise<void> {
  await enforceShop(c)
  allow(c, Access.view(c.user))
  if (!Access.read(c.user)) throw forbid(403)
}
export const sales: Handler = async (c, request) => {
  await salesShop(c)
  return json(await Sales.rows(c, await Sales.filters(c, request)))
}
export const salesSummary: Handler = async (c, request) => {
  await salesShop(c)
  return json(await Report.summary(c, await Sales.filters(c, request)))
}
export const salesOrder: Handler = async (c) => {
  await salesShop(c)
  const open = allows(c.user, 'orders'), data = await Report.order(c, idOf(c, 'order'), open)
  if (data === null) throw forbid(404)
  return json({ ...data, can_open: open, url: open ? routeUrl('admin.orders.show', { number: data.order.number }) : null })
}

// ───────── التعريف ─────────
/** ‎$request->validate(...) + ['active' => …]‎، بلا ما خلف سياسة التصنيف (مطفأة) */
async function fields(request: LaravelRequest, terms: boolean): Promise<Row> {
  const data: Row = {
    active: request.all.has('active') ? request.boolean('active') : true,
    ...(await request.validateSet(V.validated({ context: terms ? 'terms' : 'no-terms' }))),
  }
  for (const key of [...CLASSIFICATION, 'classification_reason', 'sold_in_name']) delete data[key]
  return data
}
/** Boutique::deriveClassification */
function classOf(b: Row): 'agent' | 'principal' | 'unclassified' {
  const says = (n: number, v: string) => b[`accrual_q${n}`] === v
  if (trim(b.contract_ref) === '' || ![1, 2, 3, 6].every((n) => says(n, 'yes'))) return 'unclassified'
  if (says(4, 'yes') && says(5, 'yes')) return 'agent'
  return says(4, 'no') && says(5, 'no') && trim(b.accrual_signoff_ref) !== '' ? 'principal' : 'unclassified'
}
/** Boutique::appendClassification — سطرٌ جديد في سجلّ التصنيف */
async function appendClassification(c: Ctx, q: Queryable, b: Row): Promise<void> {
  const answers = Object.fromEntries(CLASSIFICATION.map((k) => [k, b[k]]))
  const blank = Object.values(answers).every((v) => v === null || v === '')
  if (b.accrual_class === 'unclassified' && blank && !(await exists(q, 'select 1 from boutique_classifications where boutique_id = $1', [b.id]))) return
  await create(q, 'boutique_classifications', {
    business_id: c.bid, boutique_id: b.id, accrual_class: b.accrual_class, answers: JSON.stringify(answers), contract_reference: b.contract_ref,
    effective_from: ymd(clock()), reason: null, created_by: c.user.id,
  })
}
export const store: Handler = async (c, request) => {
  allow(c, Access.manage(c.user))
  allow(c, Access.terms(c.user))
  await enforceShop(c)
  await create(pool(c), 'boutiques', { ...(await fields(request, true)), accrual_class: 'unclassified', business_id: c.bid })
  return back({ msg: c.t('أُضيف البوتيك'), type: 'success' })
}
/** أيغيّر النموذجُ نسبةً أو شرطَ مرتجعٍ لا يملك صاحبُه تغييرَه؟ */
function changesTerms(request: LaravelRequest, b: Row): boolean {
  const asked = (k: string) => request.input(k) as PhpValue
  if (request.all.has('commission_rate') && r3(phpFloat(asked('commission_rate'))) !== r3(phpFloat(b.commission_rate))) return true
  return ['returns_terms', 'returns_terms_ref'].some((k) => request.all.has(k) && trim(str(asked(k))) !== trim(b[k]))
}
const TERMS = ['commission_rate', 'returns_terms', 'returns_terms_ref']
export const update: Handler = async (c, request) => {
  allow(c, Access.manage(c.user))
  await enforceShop(c)
  const before = await boutiqueOf(c)
  const terms = Access.terms(c.user)
  const data = await fields(request, terms)
  if (!terms) {
    allow(c, !changesTerms(request, before))
    for (const k of TERMS) delete data[k]
  }
  if (!Access.read(c.user)) delete data.notes
  const saved = await transaction(c, async (tx) => {
    const locked = await first(tx, 'select * from boutiques where business_id = $1 and id = $2 for update', [c.bid, before.id])
    if (!locked) throw forbid(404)
    const b = await save(tx, 'boutiques', locked, { ...data, accrual_class: classOf(locked) })
    if (b.accrual_class !== locked.accrual_class) await appendClassification(c, tx, b)
    if (b.active !== locked.active)
      await logActivity(tx, c, 'updated', `${b.active ? 'أُعيد تفعيل البوتيك ' : 'أُرشف البوتيك (أُوقف) '}${b.name} — سجلُّه وماله كما هما`, { subjectId: Number(b.id), subjectType: 'boutique' })
    return b
  })
  if (saved.returns_terms !== before.returns_terms || saved.returns_terms_ref !== before.returns_terms_ref)
    await logActivity(pool(c), c, 'updated', `شرط مرتجع البوتيك ${saved.name}: ${saved.returns_terms ?? 'غير موثّق'}${saved.returns_terms_ref && saved.returns_terms_ref !== '0' ? ` — ${saved.returns_terms_ref}` : ''}`, { subjectId: Number(saved.id), subjectType: 'boutique' })
  return back({ msg: c.t('حُفظ البوتيك'), type: 'success' })
}
const refused = (errors: Record<string, string>, toast?: { msg: string; type: string }): Reply => ({ back: true, errors, input: false, toast })
export const destroy: Handler = async (c) => {
  allow(c, Access.manage(c.user))
  await enforceShop(c)
  const b = await boutiqueOf(c)
  if (await openInvoiceDues(pool(c), c.bid, b.id)) return refused({ boutique: c.t('له مستحقٌّ في فواتير عملاء لم تُسوَّ بعد — سوِّه قبل حذفه.') })
  const why = await transaction(c, async (tx) => {
    const locked = await first(tx, 'select * from boutiques where business_id = $1 and id = $2 for update', [c.bid, b.id])
    if (!locked) throw forbid(404)
    const reason = await refusal(c, tx, locked)
    if (reason !== null) return reason
    await run(tx, 'delete from boutiques where id = $1', [locked.id])
    await logActivity(tx, c, 'deleted', `حُذف البوتيك ${locked.name} — لا سجلَّ له`, { subjectId: Number(locked.id), subjectType: 'boutique' })
    return null
  })
  if (why !== null) return refused({ boutique: why }, { msg: why, type: 'danger' })
  return back({ msg: c.t('حُذف البوتيك — وبقيت أصنافه على الرفّ'), type: 'success' })
}

// ───────── الأصناف ─────────
const ARCHIVED = '«:name» موقوف — لا تُربط به أصنافٌ جديدة، وما رُبط به قبلُ يبقى. فعِّله من «تعديل» إن أردت ربطه.'
export const attach: Handler = async (c, request) => {
  await enforceShop(c)
  allow(c, Access.view(c.user))
  allow(c, Access.products(c.user))
  const b = await boutiqueOf(c)
  const data = await request.validateSet(V.attach())
  const detach = phpStr(data.detach) === '1'
  if (!detach && !b.active) return refused({ product_ids: c.t(ARCHIVED, { name: b.name }) })
  const chosen = Object.values(data.product_ids).map(phpInt)
  const n = await transaction(c, async (tx) => {
    await lockShelves(tx, c.bid, chosen)
    if (!detach) {
      const held = await first(tx, 'select name, active from boutiques where business_id = $1 and id = $2 for share', [c.bid, b.id])
      if (!held) throw refuse(c, { product_ids: c.t('حُذف هذا البوتيك قبل أن يصل حفظك — لم يُربط به شيء. اختر بوتيكًا آخر.') })
      if (!held.active) throw refuse(c, { product_ids: c.t(ARCHIVED, { name: held.name }) })
      const taken = Number(await value(tx, 'select count(*) from products where business_id = $1 and id = any($2::bigint[]) and boutique_id is not null and boutique_id <> $3 and deleted_at is null', [c.bid, chosen, b.id]))
      if (taken > 0) throw refuse(c, { product_ids: c.t(':n صنفًا مرتبطًا ببوتيكٍ آخر — انزعه من بوتيكه أوّلًا.', { n: taken }) })
    }
    return run(tx, `update products set boutique_id = $3, updated_at = ${NOW} where business_id = $1 and id = any($2::bigint[]) and deleted_at is null${detach ? ' and boutique_id = $4' : ''}`, [c.bid, chosen, detach ? null : b.id, ...(detach ? [b.id] : [])])
  })
  return back({ msg: c.t(detach ? ':n صنفًا نُزعت من البوتيك' : ':n صنفًا أُسندت إلى البوتيك', { n }), type: 'success' })
}

// ───────── ما خلف سياسةٍ لم تُعتمد: 404 لكلّ متجر (support/boutique_access.ts) ─────────
export const unavailable: Handler = async (c) => {
  await enforceShop(c)
  throw forbid(404)
}

// ───────── صفحةُ البوتيك ─────────
const PICK = 50
/** حالُ ورقةٍ: سدادُ البيع وسدادُ القطع بابان */
const partsOf = (s: Row) => ({
  kind: s.kind ?? 'settlement', components_due: Number(s.components_due), components_credit: Number(s.components_credit), components_net: Number(s.components_net),
  components_paid: s.components_paid_at !== null || Number(s.components_due) <= 0, standalone_paid: Number(s.lines_count) === 0 || s.e_status === 'مدفوع',
})
const paidOf = (s: Row) => partsOf(s).components_paid && partsOf(s).standalone_paid
const SHEETS = `select s.*, to_char(s.issued_at, 'YYYY-MM-DD HH24:MI') as issued, e.status as e_status, e.reference as e_reference, e.amount as e_amount, e.id as e_id
  from boutique_settlements s left join expenses e on e.id = s.expense_id and e.deleted_at is null where s.business_id = $1 and s.boutique_id = $2`
export const show: Handler = async (c, request) => {
  await enforceShop(c)
  allow(c, Access.view(c.user))
  const b = await boutiqueOf(c), q = pool(c), period = Sales.periodOf(request.input('period')), sees = Access.read(c.user), id = Number(b.id)
  if (await exists(q, 'select 1 from boutique_sheet_holds where business_id = $1 limit 1', [c.bid])) throw new NotPorted('boutique sheet holds')
  const statement = sees ? Sheets.shown(await Sheets.statement(q, c.bid, id, period, await Report.lineRounding(q, c.bid))) : null
  const sheet = sees ? await first(q, `${SHEETS} and s.period = $3 order by s.id desc limit 1`, [c.bid, id, period]) : null
  const history = sees ? await all(q, `${SHEETS} order by s.period desc limit 24`, [c.bid, id]) : []
  const term = queryText(request, 'q').replaceAll('%', '').replace(/^[ \t\n\r\0\x0B]+|[ \t\n\r\0\x0B]+$/g, '')
  const picks = await all(q, `select p.id, p.name, p.sku, p.boutique_id, b.name as boutique_name from products p left join boutiques b on b.id = p.boutique_id and b.business_id = $1
    where p.business_id = $1 and p.deleted_at is null ${term === '' ? '' : 'and (p.name ilike $2 or p.name_en ilike $2 or p.sku ilike $2)'} order by p.name limit ${PICK + 1}`, [c.bid, ...(term === '' ? [] : [`%${term}%`])])
  const mine = await all(q, 'select id, name, sku, active, quantity, alert_qty, tracks_stock from products where business_id = $1 and boutique_id = $2 and deleted_at is null order by name', [c.bid, id])
  const dues = sees && ((await duesActive(c.bid)) || (await exists(q, 'select 1 from boutique_component_dues where business_id = $1 and boutique_id = $2 limit 1', [c.bid, id])))
  return {
    page: 'Admin/Boutiques/Show',
    props: {
      boutique: {
        id, name: b.name, name_en: b.name_en, phone: b.phone, contact_person: b.contact_person, rate: sees ? Number(b.commission_rate) : null, active: b.active, notes: sees ? b.notes : null,
        returns_terms: sees ? b.returns_terms : null, returns_terms_ref: sees ? b.returns_terms_ref : null,
      },
      canSeeMoney: sees, canIssue: Access.issue(c.user), canPay: Access.pay(c.user), canAttach: Access.products(c.user), statement, canSeeSales: sees,
      boutiqueOptions: sees ? (await all(q, 'select id, name from boutiques where business_id = $1 order by name, id', [c.bid])).map((x) => ({ value: Number(x.id), label: x.name })) : [],
      ...((await exists(q, 'select 1 from boutique_invoice_lines where business_id = $1 limit 1', [c.bid])) ? { invoice_dues: may(c.user, 'boutique.invoiceMoney') } : {}),
      returns: sees ? await returnsOf(c, id) : null, period, periods: periods(c),
      products: mine.map((p) => ({
        id: Number(p.id), name: p.name, sku: p.sku, active: p.active, quantity: p.tracks_stock ?? true ? Number(p.quantity) : null, stock: p.tracks_stock ?? true ? statusFor(Number(p.quantity), Number(p.alert_qty)) : null,
      })),
      catalog: { rows: picks.slice(0, PICK).map((p) => ({ id: Number(p.id), name: p.name, sku: p.sku, boutique_id: p.boutique_id === null ? null : Number(p.boutique_id), boutique_name: p.boutique_name })), more: picks.length > PICK },
      q: term,
      settlement: sheet ? { id: Number(sheet.id), number: sheet.number, net: Number(sheet.net), gross: Number(sheet.gross), commission: Number(sheet.commission), issued_at: sheet.issued, paid: paidOf(sheet), expense_reference: sheet.e_reference, ...partsOf(sheet) } : null,
      ledger: dues ? await ledgerOf(c, id) : null,
      history: history.map((s) => ({ id: Number(s.id), number: s.number, period: s.period, gross: Number(s.gross), commission: Number(s.commission), net: Number(s.net), paid: paidOf(s), ...partsOf(s) })),
    },
  }
}
const D = (column: string) => `to_char(${column}, 'YYYY-MM-DD')`
/** BoutiqueController::returnsOf — إشعاراتُ المرتجع، والمطالَبُ به، والأوراقُ التي يُخصم منها */
async function returnsOf(c: Ctx, id: number) {
  const q = pool(c)
  const notes = await all(q, `select n.*, ${D('n.sold_at')} as sold, ${D('n.returned_at')} as returned, ${D('n.booked_at')} as booked, o.number as order_number, s.number as sheet_number from boutique_returns n
    left join orders o on o.id = n.order_id left join boutique_settlements s on s.id = n.boutique_settlement_id where n.business_id = $1 and n.boutique_id = $2 order by n.id desc limit 100`, [c.bid, id])
  const targets = []
  for (const s of await all(q, `${SHEETS} and s.kind = 'settlement' and s.expense_id is not null order by s.id desc limit 24`, [c.bid, id]))
    if (s.e_id !== null && s.e_status !== null && s.e_status !== 'مدفوع' && (await Sheets.accrued(q, c.bid, s))) targets.push({ id: Number(s.id), number: s.number, payable: await Sheets.payable(q, { amount: s.e_amount }, s) })
  const out = []
  for (const n of notes)
    out.push({
      id: Number(n.id), order: n.order_number, sheet: n.sheet_number, name: n.name, quantity: phpInt(n.quantity), amount: Number(n.amount), condition: n.condition, status: n.status, basis: n.basis, terms_ref: n.terms_ref, decision_note: n.decision_note,
      sold_at: n.sold, returned_at: n.returned, booked_at: n.booked, remaining: n.status === 'claim' ? await Sheets.remaining(q, n) : 0,
    })
  return { notes: out, open: await Sheets.openClaims(q, c.bid, id), review: notes.filter((n) => n.status === 'review').length, targets, can_decide: Access.decide(c.user), can_receive: Access.pay(c.user) }
}
/** BoutiqueDues::ledgerFor */
async function ledgerOf(c: Ctx, id: number) {
  const q = pool(c), P = [c.bid, id], M = (column: string) => `to_char(${column}, 'YYYY-MM-DD HH24:MI') as at`
  const unsettled = r3(Number((await value(q, "select sum(amount) from boutique_component_dues where business_id = $1 and boutique_id = $2 and boutique_settlement_id is null and kind in ('due', 'reversal')", P)) ?? 0))
  const issued = await all(q, `${SHEETS} and s.kind = 'settlement'`, P), total = (list: Row[], k: string) => r3(list.reduce((x, s) => x + Number(s[k]), 0)), owed = total(issued.filter((s) => s.components_paid_at === null), 'components_due')
  const moves = await all(q, `select d.*, ${M('d.occurred_at')}, o.number as order_number from boutique_component_dues d left join orders o on o.id = d.order_id where d.business_id = $1 and d.boutique_id = $2 and (d.kind in ('reversal', 'credit') or d.kept_state is not null) order by d.id desc limit 30`, P)
  const offsets = await all(q, `select o.amount, ${M('o.created_at')}, s.number, s.kind from boutique_credit_offsets o left join boutique_settlements s on s.id = o.boutique_settlement_id where o.business_id = $1 and o.boutique_id = $2 order by o.id desc limit 30`, P)
  const movements = [
    ...moves.map((r) => ({ at: r.at, type: r.kept_state !== null && r.kind === 'due' ? 'kept' : r.kind, state: r.kept_state, product: r.product_name, quantity: Number(r.quantity) as number | null, amount: Number(r.amount), order: r.order_number, reason: r.reason ?? r.kept_reason })),
    ...offsets.map((o) => ({ at: o.at, type: o.kind === 'refund' ? 'refund' : 'offset', state: null, product: null, quantity: null, amount: Number(o.amount), order: o.number, reason: null })),
  ].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
  return {
    owed_unsettled: unsettled, owed_issued: owed, owed: r3(unsettled + owed), standalone_unpaid: total(issued.filter((s) => Number(s.lines_count) > 0 && s.e_status !== 'مدفوع'), 'net'),
    credit: r3((await Sheets.credits(q, c.bid, id, null)).reduce((x, [, left]) => x + left, 0)), movements,
  }
}

// ───────── مالُه: التسوية والسداد والمرتجعات ─────────
/** رفضُ التسوية يعود خطأً على حقله بلا أثر */
async function orRefused(field: string, work: () => Promise<Reply>): Promise<Reply> {
  try {
    return await work()
  } catch (e) {
    if (e instanceof Sheets.Refused) return refused({ [field]: e.message })
    throw e
  }
}
/** بابُ مال البوتيك: صلاحيّةُ الفعل ثمّ المتجرُ ثمّ البوتيك */
async function moneyOf(c: Ctx, act: 'issue' | 'pay' | 'decide'): Promise<Row> {
  allowMoney(c, Access[act](c.user))
  await enforceShop(c)
  return boutiqueOf(c)
}
/** BoutiqueDues::reachable */
async function piecesReachable(c: Ctx, b: Row): Promise<void> {
  if (!(await duesActive(c.bid)) && !(await exists(pool(c), 'select 1 from boutique_component_dues where business_id = $1 and boutique_id = $2 limit 1', [c.bid, b.id]))) throw forbid(404)
}
const sheetOf = (c: Ctx, b: Row, id: unknown, extra = '') =>
  findOrFail(pool(c), 'BoutiqueSettlement', `select * from boutique_settlements where business_id = $1 and boutique_id = $2 and id = $3 ${extra}`, [c.bid, b.id, id], id)
export const settle: Handler = async (c, request) => {
  const b = await moneyOf(c, 'issue'), period = Sales.periodOf(request.input('period'))
  return orRefused('settlement', async () => back({ msg: c.t('صدرت التسوية :number — ودخلت المبالغ المستحقة', { number: (await Sheets.settle(c, pool(c), b, period)).number }), type: 'success' }))
}
export const payComponents: Handler = async (c, request) => {
  const b = await moneyOf(c, 'pay')
  await piecesReachable(c, b)
  const { method } = await request.validateSet(V.payComponents()), sheet = await sheetOf(c, b, idOf(c, 'settlement'), "and kind = 'settlement'")
  return orRefused('components', async () => {
    await Sheets.payPieces(c, sheet.id, method)
    return back({ msg: c.t('سُجّل سدادُ مستحقّات المكوّنات في :number', { number: sheet.number }), type: 'success' })
  })
}
export const refund: Handler = async (c, request) => {
  const b = await moneyOf(c, 'pay')
  await piecesReachable(c, b)
  const data = await request.validateSet(V.refund())
  return orRefused('refund', async () => back({ msg: c.t('سُجّل الاسترداد :number', { number: (await Sheets.refund(c, b, data.method, (data.amount ?? null) === null ? null : phpFloat(data.amount))).number }), type: 'success' }))
}
export const reviewReturn: Handler = async (c, request) => {
  const b = await moneyOf(c, 'decide'), data = await request.validateSet(V.reviewReturn())
  const note = await findOrFail(pool(c), 'BoutiqueReturn', 'select id from boutique_returns where business_id = $1 and boutique_id = $2 and id = $3', [c.bid, b.id, data.note], data.note)
  return orRefused('returns', async () => {
    await Sheets.review(c, note.id, data.bearer, data.why)
    return back({ msg: c.t('حُسم المرتجع'), type: 'success' })
  })
}
export const returnReceipt: Handler = async (c, request) => {
  const b = await moneyOf(c, 'pay'), data = await request.validateSet(V.returnReceipt())
  return orRefused('returns', async () => {
    await Sheets.receipt(c, b, phpFloat(data.amount), data.method, data.reference)
    return back({ msg: c.t('سُجّل الاستلام من البوتيك'), type: 'success' })
  })
}
export const returnOffset: Handler = async (c, request) => {
  const b = await moneyOf(c, 'pay'), data = await request.validateSet(V.returnOffset()), sheet = await sheetOf(c, b, data.settlement)
  return orRefused('returns', async () => back({ msg: c.t('خُصم :amount من الورقة :number', { amount: Sheets.amount3(await Sheets.offset(c, b, sheet)), number: sheet.number }), type: 'success' }))
}

// ───────── ما لا صفوفَ له إلّا بعد سياسةٍ لم تُعتمد: 404 كما في Laravel، وإن وُجدت صفوفُه رُفض باسمه (501) ─────────
export const salesInvoice: Handler = async (c) => {
  await salesShop(c)
  if (!(await exists(pool(c), 'select 1 from boutique_invoice_lines where business_id = $1 limit 1', [c.bid]))) throw forbid(404)
  throw new NotPorted('boutique customer invoice detail')
}
export const invoiceReview: Handler = async (c) => {
  await enforceShop(c)
  if (!allows(c.user, 'expenses')) throw forbid(403)
  if (!(await exists(pool(c), 'select 1 from boutique_invoice_lines where business_id = $1 limit 1', [c.bid]))) throw forbid(404)
  throw new NotPorted('boutique invoice review')
}
const heldSheet = (act: 'pay' | 'read'): Handler => async (c) => {
  allowMoney(c, Access[act](c.user))
  await enforceShop(c)
  const b = await boutiqueOf(c), id = idOf(c, 'hold')
  if (!(await exists(pool(c), 'select 1 from boutique_sheet_holds where business_id = $1 limit 1', [c.bid]))) throw forbid(404)
  await findOrFail(pool(c), 'BoutiqueSheetHold', 'select id from boutique_sheet_holds where business_id = $1 and boutique_id = $2 and id = $3', [c.bid, b.id, id], id)
  throw new NotPorted('boutique sheet holds')
}
export const holdPay = heldSheet('pay'), holdRelease = heldSheet('pay'), holdReview = heldSheet('read')
