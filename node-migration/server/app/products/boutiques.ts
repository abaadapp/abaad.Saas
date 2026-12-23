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
import { back, type Ctx, type Handler, type Reply } from '../settings/http.js'
import { lockShelves } from '../t5/stock.js'
import { Access, allow, boutiqueOf, enforceShop } from './support/boutique_access.js'
import { openInvoiceDues, ORDER_COLLECTED, READY, refusal } from './support/boutique_history.js'
import { SOLD_SQL } from './support/constants.js'
import { all, create, declareCasts, exists, first, forbid, NOW, phpFloat, phpInt, phpStr, pool, refuse, run, save, transaction, value, type Row } from './support/db.js'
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
