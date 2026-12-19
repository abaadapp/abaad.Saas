/**
 * T3 — «بيعة الصندوق» منقولةً من Laravel:
 *   PosController::checkout + completeSale، SaleLines (تسعير، ضريبة، مخزون)، OrderNumbers، StockLedger::move،
 *   BranchStock، Books::recordSale + Ledger::post، وCoupon.
 *
 * المنقول: عميل نقديّ بلا بطاقة، أصناف بسيطة (بلا مقاسات ولا تركيبات ولا إضافات ولا بوتيك)، خصم الصنف، كوبون نسبة أو مبلغ،
 *   ضريبة مطفأة أو مضافة أو متضمَّنة (بنسبة المتجر أو نسبة الصنف أو معفى)، رسم توصيل، نقد أو بطاقة أو تحويل بلا حساب بنكيّ،
 *   خصم المخزون وتوزيع الفروع، الحركة الماليّة، قيد البيع وقيد التكلفة، ومفتاح منع التكرار client_uuid.
 * غير المنقول يُرفض صراحةً (NotPorted → 501) ولا يُخمَّن: العميل المسجّل والآجل والولاء، السلّة المعلّقة، بيع الطابور بعد
 *   الانقطاع، المقاسات والتركيبات والإضافات والطلب المخصّص والمواسم والبوتيك، جهاز الصندوق المسجّل، الحسابات البنكيّة،
 *   العملات غير الافتراضيّة، الفترة المقفلة، حقول الورود.
 *
 * الحساب بأعداد double كما في PHP سطرًا بسطر (round3 = round(x,3))، والضريبة بالبيسة أعدادًا صحيحة — انظر money.ts.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type pg from 'pg'
import { K, pocRoot } from '../t4/env.js'
import type { LaravelUser } from '../t4/session.js'
import { normalizeNumbers } from '../t2/expense.js'
import { amount3, baisa, documentTax, float14, round3 } from './money.js'

export const S = JSON.parse(readFileSync(resolve(pocRoot, 't3/data/constants.json'), 'utf8'))

export class NotPorted extends Error {}
/** ValidationException: 422 بمفاتيح ورسائل؛ `extra` لما يُضاف إلى الجسم (totals) */
export class Invalid extends Error {
  constructor(public errors: Record<string, string[]>, public extra: Record<string, any> = {}, public generic = false) { super('invalid') }
}
/** LedgerRefused: البيعة تبقى والقيد لا يُكتب */
class Refused extends Error {}
/** عدد float في JSON كما تكتبه PHP: أقصر نصٍّ يعيد العدد نفسه، والصحيح بلا «.0» (لا JSON_PRESERVE_ZERO_FRACTION) */
export class PhpFloat { constructor(public v: number) {} }

const STAMP = `date_trunc('second', now() at time zone '${K.APP_TZ}')`
const len = (v: string) => [...v].length
const norm = (v: any): any => (typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : Array.isArray(v) ? v.map(norm) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, norm(x)])) : v)
const isNumeric = (v: any) => (typeof v === 'number' ? Number.isFinite(v) : typeof v === 'string' && /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(v))
const isInt = (v: any) => (typeof v === 'number' && Number.isInteger(v)) || (typeof v === 'string' && /^-?\d+$/.test(v))
/** (float) في PHP لنصٍّ من القاعدة أو من الطلب */
const f = (v: any): number => { if (v === null || v === undefined) return 0; if (typeof v === 'number') return v; if (typeof v === 'boolean') return v ? 1 : 0; const n = Number.parseFloat(String(v)); return Number.isNaN(n) ? 0 : n }
/** قيمة تمرّ من cast «decimal:3» ثمّ (float): تقريب عشريّ على نصّ العدد كما تكتبه PHP */
const dec3 = (x: number) => round3(Number(float14(x)))
/** نصّ العدد كما يصل PostgreSQL */
const sql = (x: number) => String(x)
const fill = (t: string, vars: Record<string, string | number>) => Object.entries(vars).reduce((s, [k, v]) => s.replaceAll(':' + k, String(v)), t)

const ALLOWED = ['items', 'payment_method', 'delivery_fee', 'coupon_code', 'client_uuid', 'expected_total']
const ITEM_ALLOWED = ['id', 'name', 'qty', 'note', 'price']

export type SaleInput = {
  items: { id: number | null; name: string; qty: number; note: string | null }[]
  payment_method: string; delivery_fee: any; coupon_code: string | null; client_uuid: string | null; expected_total: any
}

/** وسطاء web (Trim، فارغ→null، NormalizeNumbers) ثمّ قواعد `$request->validate` للحقول المنقولة */
export function readInput(raw: Record<string, any>): SaleInput {
  const b = normalizeNumbers(norm(raw)) as Record<string, any>
  for (const k of Object.keys(b)) if (!ALLOWED.includes(k) && b[k] !== null && b[k] !== undefined && b[k] !== false && b[k] !== 0 && b[k] !== '0') throw new NotPorted(`field ${k}`)
  const bad: Record<string, string[]> = {}
  if (!Array.isArray(b.items) || b.items.length < 1) bad.items = [b.items === null || b.items === undefined ? 'required' : Array.isArray(b.items) ? 'required' : 'array']
  else b.items.forEach((it: any, i: number) => {
    if (it === null || typeof it !== 'object') { bad[`items.${i}.name`] = ['required']; bad[`items.${i}.qty`] = ['required']; return }
    for (const k of Object.keys(it)) if (!ITEM_ALLOWED.includes(k) && it[k] !== null && it[k] !== undefined && !(Array.isArray(it[k]) && it[k].length === 0)) throw new NotPorted(`item field ${k}`)
    if (it.id !== null && it.id !== undefined && !isInt(it.id)) bad[`items.${i}.id`] = ['integer']
    if (it.name === null || it.name === undefined) bad[`items.${i}.name`] = ['required']
    else if (typeof it.name !== 'string') bad[`items.${i}.name`] = ['string']
    if (it.qty === null || it.qty === undefined) bad[`items.${i}.qty`] = ['required']
    else if (!isInt(it.qty)) bad[`items.${i}.qty`] = ['integer']
    else if (Number(it.qty) < 1) bad[`items.${i}.qty`] = ['min']
    if (it.note !== null && it.note !== undefined && (typeof it.note !== 'string' || len(it.note) > 255)) bad[`items.${i}.note`] = [typeof it.note !== 'string' ? 'string' : 'max']
    if (it.price !== null && it.price !== undefined && !isNumeric(it.price)) bad[`items.${i}.price`] = ['numeric']
  })
  if (b.payment_method === null || b.payment_method === undefined) bad.payment_method = [S.MESSAGES.ar.pay]
  else if (typeof b.payment_method !== 'string') bad.payment_method = ['string']
  for (const k of ['delivery_fee', 'expected_total']) {
    if (b[k] === null || b[k] === undefined) continue
    if (!isNumeric(b[k])) bad[k] = ['numeric']
    else if (Number(b[k]) < 0) bad[k] = ['min']
  }
  for (const [k, max] of [['coupon_code', 40], ['client_uuid', 64]] as const) {
    if (b[k] === null || b[k] === undefined) continue
    if (typeof b[k] !== 'string') bad[k] = ['string']
    else if (len(b[k]) > max) bad[k] = ['max']
  }
  if (Object.keys(bad).length) throw new Invalid(bad, {}, true)
  return {
    items: b.items.map((it: any) => ({ id: it.id === null || it.id === undefined ? null : Number(it.id), name: it.name, qty: Number(it.qty), note: it.note ?? null })),
    payment_method: b.payment_method, delivery_fee: b.delivery_fee ?? null, coupon_code: b.coupon_code ?? null, client_uuid: b.client_uuid ?? null, expected_total: b.expected_total ?? null,
  }
}

type Line = { product: any; name: string; price: number; cost: number; qty: number; note: string | null; rate: number | null }
type Q = pg.PoolClient

const settingsOf = async (c: Q, bid: number) => Object.fromEntries((await c.query('select key, value from settings where business_id = $1', [bid])).rows.map((r) => [r.key, r.value])) as Record<string, string | null>
const globalSetting = async (c: Q, key: string) => (await c.query('select value from settings where business_id is null and key = $1 limit 1', [key])).rows[0]?.value ?? null

/** Ledger::account + isPostable */
async function account(c: Q, bid: number, key: string) {
  const row = (await c.query('select id, name, active from accounts where business_id = $1 and system_key = $2 order by id limit 1', [bid, key])).rows[0]
  if (!row) throw new NotPorted(`system account ${key} missing (Laravel creates it lazily)`)
  const children = (await c.query('select 1 from accounts where parent_id = $1 limit 1', [row.id])).rowCount
  if (!row.active || children) throw new Refused(`لا يُرحَّل إلى «${row.name}»: حسابٌ مغلق أو له حسابات فرعية`)
  return row
}

/** Ledger::post — قيدٌ مُرحَّل متوازن، أو Refused */
async function post(c: Q, bid: number, description: string, lines: { account: string; debit?: number; credit?: number }[], at: string, source: string, branchId: number | null, userId: number | null, orderId: number) {
  if (lines.length < 2) throw new Refused('القيد يحتاج سطرين على الأقل: مدين ودائن')
  await c.query('select id from businesses where id = $1 for update', [bid])
  const n = (await c.query(`select coalesce(max(substr(number, 4)::int), 0) as n from journal_entries where business_id = $1 and number like 'JV-%' and substr(number, 4) ~ '^[0-9]+$'`, [bid])).rows[0].n
  const entryId = (await c.query(
    `insert into journal_entries (business_id, branch_id, number, entry_date, description, source, sourceable_type, sourceable_id, created_by, updated_at, created_at)
     values ($1,$2,$3,$4::timestamp::date,$5,$6,$7,$8,$9,${STAMP},${STAMP}) returning id`,
    [bid, branchId, 'JV-' + String(Number(n) + 1).padStart(6, '0'), at, description, source, S.SOURCEABLE, orderId, userId]
  )).rows[0].id
  const sides: Record<string, string> = {}
  for (const l of lines) {
    const acc = await account(c, bid, l.account)
    const debit = round3(l.debit ?? 0); const credit = round3(l.credit ?? 0)
    if ((debit > 0) === (credit > 0)) throw new Refused('كل سطر إمّا مدينٌ وإمّا دائن — لا كلاهما ولا واحدَ منهما')
    const side = debit > 0 ? 'd' : 'c'
    if (sides[acc.id] !== undefined && sides[acc.id] !== side) throw new Refused(`«${acc.name}» في طرفي القيد معًا`)
    sides[acc.id] = side
    await c.query(`insert into journal_lines (journal_entry_id, account_id, debit, credit, memo, updated_at, created_at) values ($1,$2,$3::numeric,$4::numeric,null,${STAMP},${STAMP})`, [entryId, acc.id, sql(debit), sql(credit)])
  }
  const sum = (await c.query('select count(*)::int as n, sum(debit) = sum(credit) as balanced from journal_lines where journal_entry_id = $1', [entryId])).rows[0]
  // JournalEntry::post يرمي RuntimeException عامًّا (لا LedgerRefused) → تسقط البيعة كلّها في Laravel
  if (sum.n < 2 || !sum.balanced) throw new Error('unbalanced entry')
  await c.query(`update journal_entries set posted = true, posted_at = ${STAMP}, updated_at = ${STAMP} where id = $1`, [entryId])
}

export type Done = { duplicate: true; invoice: string } | { duplicate: false; orderId: number; invoice: string; total: number; refusedEntry: string | null }

/** completeSale — كلّ الكتابة في معاملةٍ واحدة يفتحها المنادي. ترتيب الأقفال كما في Laravel: الرفوف، الكوبون، ثمّ صفّ المتجر. */
export async function completeSale(c: Q, user: LaravelUser, session: Record<string, any>, input: SaleInput, locale: string): Promise<Done> {
  const bid = user.business_id as number
  const M = S.MESSAGES[locale] ?? S.MESSAGES.ar
  const one = (key: string, msg: string) => new Invalid({ [key]: [msg] })

  // ── الفرع: المختار في الجلسة إن كان من فروع المتجر، وإلّا أوّل فروعه (Demo::activeBranchId) ──
  const chosen = Number(session.current_branch ?? 0)
  const branchRow = (chosen > 0 ? (await c.query('select id, name from branches where id = $1 and business_id = $2 and deleted_at is null', [chosen, bid])).rows[0] : null)
    ?? (await c.query('select id, name from branches where business_id = $1 and deleted_at is null order by id limit 1', [bid])).rows[0] ?? null
  const branchId: number | null = branchRow ? Number(branchRow.id) : null
  const branchName: string = branchRow?.name ?? 'الفرع الرئيسي'

  // ── priceItems ──
  const ids = [...new Set(input.items.map((i) => i.id).filter((x): x is number => !!x))]
  const products = new Map<number, any>((await c.query('select * from products where business_id = $1 and id = any($2) and deleted_at is null', [bid, ids])).rows.map((p) => [Number(p.id), p]))
  if ((await c.query('select 1 from addons where business_id = $1 limit 1', [bid])).rowCount) throw new NotPorted('addons present')
  if (ids.length && (await c.query('select 1 from product_variants where product_id = any($1) limit 1', [ids])).rowCount) throw new NotPorted('variants present')
  if (ids.length && (await c.query('select 1 from recipe_items where product_id = any($1) limit 1', [ids])).rowCount) throw new NotPorted('recipes present')
  const lines: Line[] = []
  const errors: Record<string, string[]> = {}
  input.items.forEach((i, idx) => {
    const qty = Math.max(1, Math.trunc(i.qty))
    if (!i.id) { errors[`items.${idx}.name`] = [M.unavailable]; return }
    const p = products.get(i.id)
    if (!p) { errors[`items.${idx}.id`] = [M.missing]; return }
    if (!p.active) { errors[`items.${idx}.id`] = [fill(M.stopped, { name: p.name })]; return }
    if (!(p.pos_enabled ?? true)) { errors[`items.${idx}.id`] = [fill(M.not_pos, { name: p.name })]; return }
    if (p.boutique_id !== null) throw new NotPorted('boutique product')
    const off = Math.max(0, Math.min(100, f(p.discount)))
    lines.push({ product: p, name: p.name, price: round3(f(p.price) * (1 - off / 100)), cost: f(p.cost), qty, note: i.note, rate: p.tax === null ? null : Math.max(0, Math.min(100, f(p.tax))) })
  })
  if (Object.keys(errors).length) throw new Invalid(errors)

  // ── lockShelves + assertStock ──
  const shelf = [...new Set(lines.map((l) => Number(l.product.id)))].sort((a, b) => a - b)
  await c.query('select id from products where business_id = $1 and id = any($2) order by id for update', [bid, shelf])
  const settings = await settingsOf(c, bid)
  const needed = new Map<number, number>()
  for (const l of lines) needed.set(Number(l.product.id), (needed.get(Number(l.product.id)) ?? 0) + l.qty)
  if (String(settings.allow_negative_stock ?? '0') !== '1' && needed.size) {
    const locked = new Map<number, any>((await c.query('select * from products where business_id = $1 and id = any($2) and deleted_at is null order by id for update', [bid, [...needed.keys()]])).rows.map((p) => [Number(p.id), p]))
    const here = new Map<number, number>(); const allocated = new Set<number>()
    if (branchId) for (const r of (await c.query('select product_id, branch_id, quantity from branch_stocks where business_id = $1 and product_id = any($2) order by id for update', [bid, [...needed.keys()]])).rows) {
      allocated.add(Number(r.product_id)); if (Number(r.branch_id) === branchId) here.set(Number(r.product_id), Number(r.quantity))
    }
    const short: string[] = []
    for (const [pid, want] of needed) {
      const p = locked.get(pid)
      if (!p || !(p.tracks_stock ?? true)) continue
      const have = branchId && allocated.has(pid) ? here.get(pid) ?? 0 : Number(p.quantity)
      if (have < want) short.push(fill(M.short, { name: p.name, have, want }))
    }
    if (short.length) throw new Invalid({ items: short })
  }

  let subtotal = round3(lines.reduce((s, l) => s + (l.price * l.qty + 0), 0))

  // ── الكوبون ──
  let coupon: any = null
  if (input.coupon_code) {
    coupon = (await c.query('select *, (expires_at is not null and (date_trunc(\'day\', expires_at) + interval \'1 day\' - interval \'1 microsecond\') < (now() at time zone $3)) as expired from coupons where business_id = $1 and upper(code) = $2 limit 1 for update', [bid, input.coupon_code.trim().toUpperCase(), K.APP_TZ])).rows[0] ?? null
    const refusal = !coupon ? M.coupon_wrong
      : !coupon.active ? M.coupon_off
      : coupon.expired ? M.coupon_old
      : coupon.max_uses !== null && Number(coupon.used_count) >= Number(coupon.max_uses) ? M.coupon_used
      : subtotal < f(coupon.min_order) ? fill(M.coupon_min, { amount: amount3(f(coupon.min_order)) + ' ' + M.symbol })
      : null
    if (refusal !== null) throw one('coupon_code', refusal)
  }
  let couponDiscount = 0
  if (coupon) {
    const d = coupon.type === 'نسبة' ? (subtotal * f(coupon.value)) / 100 : f(coupon.value)
    couponDiscount = Math.min(subtotal < f(coupon.min_order) ? 0 : round3(Math.min(d, subtotal)), subtotal)
  }

  // ── صفّ المتجر ──
  await c.query('select id from businesses where id = $1 for update', [bid])
  if (coupon) {
    if (coupon.per_customer_limit !== null) throw new NotPorted('per-customer coupon limit')
    if ((await c.query('select 1 from coupon_redemptions where coupon_id = $1 limit 1', [coupon.id])).rowCount) throw new NotPorted('coupon reservations present')
  }
  const discount = round3(Math.min(couponDiscount + 0, subtotal))
  const delivery = f(input.delivery_fee)
  const gross = subtotal

  // ── الضريبة: Vat::enabled/rate/inclusive ثمّ SaleLines::taxFor ──
  const business = (await c.query('select * from businesses where id = $1', [bid])).rows[0]
  const vatOn = settings.vat_enabled !== undefined && settings.vat_enabled !== null
    ? String(settings.vat_enabled) === '1'
    : (await c.query('select (created_at is not null and created_at < $2::timestamp) as old from businesses where id = $1', [bid, S.VAT_DEFAULT_OFF_FROM])).rows[0].old
  const inclusive = (settings.tax_mode ?? (await globalSetting(c, 'tax_mode'))) === 'inclusive'
  const defaultRate = vatOn ? Math.max(0, f(settings.vat_rate ?? (await globalSetting(c, 'vat_rate')) ?? 5)) : 0
  let tax = 0
  if (vatOn) {
    const rows = lines.map((l) => ({ net: baisa(l.price) * Math.trunc(l.qty) + baisa(0), rate: l.rate ?? defaultRate }))
    tax = documentTax(rows, baisa(Math.min(discount, subtotal)), inclusive) / 1000
  }
  if (inclusive) subtotal = round3(subtotal - tax)
  const total = round3(subtotal - discount + tax + delivery)

  // ── assertScreenTotal ──
  const screen = input.expected_total !== null
  let shown: number
  if (screen) shown = round3(f(input.expected_total))
  else {
    // SaleLines::legacyTotal — ما كانت تحسبه شاشةٌ لا ترسل مجموعها
    let t = 0
    if (vatOn && gross > 0) {
      for (const l of lines) {
        const net = l.price * l.qty + 0
        const taxable = net - discount * (net / gross)
        const rate = l.rate ?? defaultRate
        t += inclusive ? (taxable * rate) / (100 + rate) : (taxable * rate) / 100
      }
      t = round3(t)
    }
    const sub = inclusive ? round3(gross - t) : gross
    shown = round3(sub - discount + t + delivery)
  }
  if (!(Math.abs(shown - total) < 0.0005)) {
    const words = { total: amount3(total) + ' ' + M.symbol, shown: amount3(shown) + ' ' + M.symbol }
    throw new Invalid({ expected_total: [fill(screen ? M.total_changed : M.screen_old, words)] }, { totals: { total: new PhpFloat(total), shown: new PhpFloat(shown), stale_screen: !screen } })
  }

  if (coupon) await c.query(`update coupons set used_count = used_count + 1, updated_at = ${STAMP} where id = $1`, [coupon.id])

  // ── وسيلة الدفع ──
  const allowed = Object.entries(S.PAYMENT_KEYS as Record<string, string>).filter(([, key]) => (settings[key] ?? '1') !== '0').map(([label]) => label)
  if (!(allowed.length ? allowed : [S.CASH]).includes(input.payment_method)) throw one('payment_method', M.pay)
  const method = input.payment_method
  const bank = (S.BANK_METHODS as string[]).includes(method)
  if (bank && (await c.query('select 1 from bank_accounts where business_id = $1 limit 1', [bid])).rowCount) throw new NotPorted('bank accounts present')

  // ── لقطة المستند (Snapshot::capture) — نصُّ JSON كما تكتبه PHP ──
  if ((await c.query('select 1 from currencies where business_id = $1 and is_base limit 1', [bid])).rowCount || ['currency', 'decimals', 'symbol_pos'].some((k) => (settings[k] ?? '') !== '')) throw new NotPorted('non-default currency')
  const get = (k: string) => String(business[k] ?? '').trim()
  const snapshot = phpJson({
    v: S.SNAPSHOT_VERSION,
    seller: { name: get('name'), name_en: get('name_en'), type: get('type'), city: get('city'), address: get('address'), phone: get('phone'), email: get('email') },
    vat: String(settings.vat_number ?? '').trim(), cr: String(settings.cr_number ?? '').trim(),
    currency: { code: S.DEFAULT_CURRENCY.code, symbol: S.DEFAULT_CURRENCY.symbol, rate: new PhpFloat(S.DEFAULT_CURRENCY.rate), is_base: true, decimals: S.DEFAULT_CURRENCY.decimals, before: S.DEFAULT_CURRENCY.before },
    template: S.TEMPLATE,
  })

  // ── رقم الفاتورة (OrderNumbers) ──
  const rawPrefix = String(settings.inv_prefix ?? 'INV-').trim().replaceAll('%', '').replaceAll('_', '').replaceAll('\\', '')
  const prefix = rawPrefix === '' ? 'INV-' : [...rawPrefix].slice(0, 12).join('')
  // Laravel يحسب موضع القطع بـstrlen (بايتات) ويقطع في SQL بالحروف — يختلفان لبادئةٍ غير لاتينيّة؛ لا تُنقل
  if (!/^[\x20-\x7e]+$/.test(prefix)) throw new NotPorted('non-ASCII invoice prefix')
  const start = Math.max(1, Math.trunc(f(settings.inv_start ?? 1)))
  const last = (await c.query(`select number from orders where business_id = $1 and number like $2 order by nullif(regexp_replace(substring(number from ${prefix.length + 1}), '\\D', '', 'g'), '')::bigint desc limit 1`, [bid, prefix + '%'])).rows[0]?.number
  const lastN = last ? Number.parseInt(String(last).slice(prefix.length), 10) || 0 : Math.max(0, start - 1)
  const number = prefix + String(lastN + 1).padStart(6, '0')

  const order = (await c.query(
    `insert into orders (number, document_snapshot, business_id, client_uuid, customer_name, customer_name_en, customer_id, employee_name, user_id, sent_by_user_id, till_ticket_id, attribution,
       branch_id, branch, pos_device_id, channel, bank_account_id, payment_method, payment_status, subtotal, discount, coupon_code, coupon_discount, tax, delivery_fee, total, ordered_at, status, left_shop_at, vat_rounding, updated_at, created_at)
     values ($1,$2::json,$3,$4,'عميل نقدي',null,null,$5,$6,$6,null,$7,$8,$9,null,$10,null,$11,'مدفوع',$12::numeric,$13::numeric,$14,$15::numeric,$16::numeric,$17::numeric,$18::numeric,${STAMP},$19,${STAMP},$20,${STAMP},${STAMP})
     returning id, ordered_at::text as ordered_at`,
    [number, snapshot, bid, input.client_uuid, user.name, user.id, S.TILL_LIVE, branchId, branchName, S.CHANNEL_POS, method,
      sql(subtotal), sql(discount), coupon ? coupon.code : null, sql(couponDiscount), sql(tax), sql(delivery), sql(total), S.COMPLETED, S.VAT_RULE]
  )).rows[0]
  const orderId = Number(order.id)

  for (const l of lines) {
    await c.query(
      `insert into order_items (order_id, product_id, name, price, cost, quantity, note, total, addons_total, updated_at, created_at)
       values ($1,$2,$3,$4::numeric,$5::numeric,$6,$7,$8::numeric,0,${STAMP},${STAMP})`,
      [orderId, l.product.id, l.name, sql(l.price), sql(l.cost), l.qty, l.note, sql(round3(l.price * l.qty))]
    )
  }

  // ── StockLedger::move — بترتيب معرّف الصنف ──
  for (const pid of [...needed.keys()].sort((a, b) => a - b)) {
    const delta = -(needed.get(pid) as number)
    const p = (await c.query('select * from products where business_id = $1 and id = $2 and deleted_at is null', [bid, pid])).rows[0]
    if (!p || !(p.tracks_stock ?? true)) continue
    // BranchStock::ensureAllocated: أوّل حركةٍ لصنفٍ لم يُوزَّع تضع رصيده كلّه في أوّل فروع المتجر
    if (!(await c.query('select 1 from branch_stocks where product_id = $1 limit 1', [pid])).rowCount) {
      const main = (await c.query('select id from branches where business_id = $1 and deleted_at is null order by id limit 1', [bid])).rows[0]?.id
      if (main) await c.query(`insert into branch_stocks (business_id, branch_id, product_id, quantity, updated_at, created_at) values ($1,$2,$3,$4,${STAMP},${STAMP})`, [bid, main, pid, p.quantity])
    }
    await c.query(`update products set quantity = quantity + $2, updated_at = ${STAMP} where id = $1`, [pid, delta])
    if (branchId) {
      const moved = await c.query(`update branch_stocks set quantity = quantity + $3, updated_at = ${STAMP} where branch_id = $1 and product_id = $2`, [branchId, pid, delta])
      if (!moved.rowCount) await c.query(`insert into branch_stocks (business_id, branch_id, product_id, quantity, updated_at, created_at) values ($1,$2,$3,$4,${STAMP},${STAMP})`, [bid, branchId, pid, delta])
    }
    await c.query(
      `insert into inventory_movements (business_id, branch_id, product_id, product_name, sku, type, quantity, employee_name, note, updated_at, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8,null,${STAMP},${STAMP})`,
      [bid, branchId, pid, p.name, p.sku, S.STOCK_SALE, String(delta), user.name]
    )
  }

  // ── الحركة الماليّة: المبلغ كما يقرؤه Laravel من الطلب (decimal:3) ──
  await c.query(
    `insert into transactions (business_id, order_id, reference, description, kind, method, bank_account_id, type, amount, tax_amount, employee_name, occurred_at, updated_at, created_at)
     values ($1,$2,$3,'مبيعات نقطة البيع — عميل نقدي','sale',$4,null,'دخل',$5::numeric,$6::numeric,$7,$8::timestamp,${STAMP},${STAMP})`,
    [bid, orderId, number, method, sql(dec3(total)), sql(dec3(tax)), user.name, order.ordered_at]
  )

  // ── Books::recordSale — في نقطة حفظ: رفضُ الدفتر لا يُسقط البيعة ──
  let refusedEntry: string | null = null
  const net = round3(dec3(subtotal) - dec3(discount) + dec3(delivery))
  const taxB = round3(dec3(tax)); const totalB = round3(dec3(total))
  const cost = round3(lines.reduce((s, l) => s + l.cost * Math.trunc(l.qty), 0))
  if (!(totalB <= 0 && cost <= 0)) {
    const closed = (await c.query(`select 1 from settings where business_id = $1 and key = any($2) and value is not null and value <> '' limit 1`, [bid, [S.CLOSED_SETTING, 'vat_filed_through']])).rowCount
    if (closed) throw new NotPorted('closed period set')
    const debit = (S.CASH_WORDS as string[]).includes(method) ? 'cash' : 'bank'
    const paid = round3(Math.max(0, totalB - 0 - 0))
    await c.query('savepoint books')
    try {
      if (totalB > 0 || paid > 0) {
        const entry: { account: string; debit?: number; credit?: number }[] = []
        if (paid > 0) entry.push({ account: debit, debit: paid })
        if (net > 0) entry.push({ account: 'sales', credit: net })
        if (taxB > 0) entry.push({ account: 'tax_payable', credit: taxB })
        await post(c, bid, S.MESSAGES[locale].sale_entry + number, entry, order.ordered_at, S.SALE, branchId, Number(user.id), orderId)
      }
      const charged = round3(round3(Math.max(0, cost)))
      if (charged > 0) await post(c, bid, S.MESSAGES[locale].cost_entry + number, [{ account: 'cogs', debit: charged }, { account: 'inventory', credit: charged }], order.ordered_at, S.SALE_COST, branchId, Number(user.id), orderId)
      await c.query('release savepoint books')
    } catch (e) {
      if (!(e instanceof Refused)) throw e
      await c.query('rollback to savepoint books')
      refusedEntry = e.message
    }
  }
  return { duplicate: false, orderId, invoice: number, total: dec3(total), refusedEntry }
}

/** json_encode بخيارات PHP الافتراضيّة: غير اللاتينيّ \uXXXX، والشرطة المائلة \/، والـfloat الصحيح بـ«.0» */
export function phpJson(v: any): string {
  if (v instanceof PhpFloat) return String(v.v)
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'string') return JSON.stringify(v).replace(/\//g, '\\/').replace(/[\u0080-\uffff]/g, (ch) => '\\u' + ch.charCodeAt(0).toString(16).padStart(4, '0'))
  if (typeof v !== 'object') return JSON.stringify(v)
  if (Array.isArray(v)) return '[' + v.map(phpJson).join(',') + ']'
  return '{' + Object.entries(v).map(([k, x]) => phpJson(k) + ':' + phpJson(x)).join(',') + '}'
}
