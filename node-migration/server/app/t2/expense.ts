/**
 * T2 — «تسجيل مصروف» منقولًا من Laravel (ExpenseController::store + Books::recordExpense + Ledger::post).
 *
 * المنقول: المسار الافتراضيّ — السياسات المحاسبيّة مطفأة، نطاق «النشاط» أو «فرع»، نقد أو بنك بلا حساب بنكيّ مختار، بلا مرفق.
 * غير المنقول يُرفض صراحةً (NotPorted) ولا يُخمَّن: المقدَّم، الاستحقاق، اختيار البنك، التوزيع على فروع، المرفقات.
 *
 * المال: المبلغ لا يمرّ بعدد JavaScript عشريّ في طريقه إلى القاعدة — يُرسل نصًّا وتقرّبه PostgreSQL إلى numeric(…,3)،
 * كما يقع في Laravel فعلًا (عمود المصروف، وcast «decimal:3» لمبلغ الحركة، وقراءة القيد من الصفّ المحفوظ).
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type pg from 'pg'
import { K, pocRoot } from '../t4/env.js'
import { createHash } from 'node:crypto'
import type { LaravelUser } from '../t4/session.js'
import { baisa } from '../t3/money.js'

export const E = JSON.parse(readFileSync(resolve(pocRoot, 't2/data/constants.json'), 'utf8'))

export class NotPorted extends Error {}
/** مفتاحٌ استُعمل لتفاصيل أخرى (ValidationException على المبلغ) */
export class KeyReused extends Error {}
/** json_encode(…, JSON_UNESCAPED_UNICODE) — الشرطة المائلة تُهرَّب وU+2028/9 */
function phpJson(v: any): string {
  if (v === null || v === undefined) return 'null'
  if (typeof v === 'string') return JSON.stringify(v).replace(/\//g, '\\/').replace(/[\u2028\u2029]/g, (c) => '\\u' + c.charCodeAt(0).toString(16))
  if (typeof v !== 'object') return JSON.stringify(v)
  if (Array.isArray(v)) return '[' + v.map(phpJson).join(',') + ']'
  return '{' + Object.entries(v).map(([k, x]) => phpJson(k) + ':' + phpJson(x)).join(',') + '}'
}
export class Refused extends Error {}
export type Invalid = { invalid: Record<string, string[]> }

const STAMP = `date_trunc('second', now() at time zone '${K.APP_TZ}')`
const len = (v: string) => [...v].length
const norm = (v: any) => (typeof v === 'string' ? (v.trim() === '' ? null : v.trim()) : v)

/** is_numeric في PHP 8 للنصوص (بعد TrimStrings) وللأعداد */
function isNumeric(v: any): boolean {
  if (typeof v === 'number') return Number.isFinite(v)
  return typeof v === 'string' && /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/.test(v)
}
/** نصّ float كما تكتبه PHP عند ضمّه إلى نصّ (precision=14) — لوصف سجلّ النشاط حين يصل المبلغ عددًا لا نصًّا */
export function phpFloatString(v: number): string {
  if (v === 0) return Object.is(v, -0) ? '-0' : '0'
  return String(Number(v.toPrecision(14)))
}
/** Numerals::toAscii */
const toAscii = (v: string) => [...v].map((ch) => (Object.hasOwn(E.DIGIT_MAP, ch) ? E.DIGIT_MAP[ch] : ch)).join('')
/** NormalizeNumbers::normalize */
function normalizeNumber(orig: string): string {
  let v = toAscii(orig).trim()
  if (v === '') return v
  v = v.replaceAll('،', ',').replaceAll(' ', '').replaceAll('\u00a0', '').replaceAll("'", '')
  const hasDot = v.includes('.'); const hasComma = v.includes(',')
  if (hasDot && hasComma) {
    v = v.lastIndexOf(',') > v.lastIndexOf('.') ? v.replaceAll('.', '').replaceAll(',', '.') : v.replaceAll(',', '')
  } else if (hasComma) {
    v = v.split(',').length - 1 === 1 ? v.replace(',', '.') : v.replaceAll(',', '')
  } else if (hasDot && v.split('.').length - 1 > 1) {
    const parts = v.split('.'); const dec = parts.pop()
    v = parts.join('') + '.' + dec
  }
  return /^-?\d+(\.\d+)?$/.test(v) ? v : orig
}
/** وسيط NormalizeNumbers: كلّ نصٍّ غير فارغ تُحوَّل أرقامه، وحقول المال تُوحَّد صيغتها — عدا ما في اسمه password/secret/token */
export function normalizeNumbers(input: any, key = ''): any {
  if (Array.isArray(input)) return input.map((v, i) => normalizeNumbers(v, String(i)))
  if (input !== null && typeof input === 'object') return Object.fromEntries(Object.entries(input).map(([k, v]) => [k, normalizeNumbers(v, k)]))
  if (typeof input !== 'string' || input === '' || E.NUMBER_UNTOUCHED.some((n: string) => key.toLowerCase().includes(n))) return input
  const ascii = toAscii(input)
  return E.NUMBER_FIELDS.includes(key) ? normalizeNumber(ascii) : ascii
}
function isDate(v: any): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const [y, m, d] = v.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}
const isInt = (v: any) => (typeof v === 'number' && Number.isInteger(v)) || (typeof v === 'string' && /^-?\d+$/.test(v))

export type ExpenseInput = {
  type: string; description: string | null; amount: string; amountText: string; method: string; status: string
  spent_at: string | null; due_date: string | null; branch_id: number | null
  /** #464 — مفتاح الطلب وبصمته (null بلا مفتاح) */
  request_key: string | null; fingerprint: string | null
}

/** التحقّق كما في `$request->validate` + `ExpenseScope::read` (المفاتيح الساقطة هي ما يُقارَن؛ نصوص الرسائل لم تُنقل) */
export async function readInput(client: pg.PoolClient, user: LaravelUser, body: Record<string, any>, locale: string): Promise<ExpenseInput | Invalid> {
  const M = E.MESSAGES[locale] ?? E.MESSAGES.ar
  const b: Record<string, any> = {}
  // الترتيب كما في Laravel: TrimStrings وConvertEmptyStringsToNull (عامّان) ثمّ NormalizeNumbers (مجموعة web)
  const trimmed: Record<string, any> = {}
  for (const k of Object.keys(body)) trimmed[k] = norm(body[k])
  const normal = normalizeNumbers(trimmed)
  for (const k of Object.keys(normal)) b[k] = normal[k]
  const bad: Record<string, string[]> = {}
  const str = (k: string, max: number, required = false) => {
    const v = b[k]
    if (v === undefined || v === null) { if (required) bad[k] = ['required'] ; return }
    if (typeof v !== 'string') bad[k] = ['string']
    else if (len(v) > max) bad[k] = ['max']
  }
  str('type', 255, true)
  str('description', 255)
  str('method', 50)
  str('status', 50)
  if (b.amount === undefined || b.amount === null) bad.amount = ['required']
  else if (!isNumeric(b.amount)) bad.amount = ['numeric']
  else if (Number(b.amount) < 0) bad.amount = ['min']
  for (const k of ['spent_at', 'due_date']) {
    if (b[k] === undefined || b[k] === null) continue
    if (!isDate(b[k])) {
      // Laravel يقبل كلّ ما تفهمه strtotime؛ المنقول هنا YYYY-MM-DD وحده
      if (typeof b[k] === 'string' && !/^\d{4}-\d{2}-\d{2}$/.test(b[k]) && !Number.isNaN(Date.parse(b[k]))) throw new NotPorted(`date format of ${k}`)
      bad[k] = ['date']
    }
  }
  if (b.prepaid_months !== undefined && b.prepaid_months !== null && (!isInt(b.prepaid_months) || Number(b.prepaid_months) < 2 || Number(b.prepaid_months) > 60)) bad.prepaid_months = ['integer']
  if (b.bank_account_id !== undefined && b.bank_account_id !== null && !isInt(b.bank_account_id)) bad.bank_account_id = ['integer']
  if (b.request_key !== undefined && b.request_key !== null) {
    if (typeof b.request_key !== 'string') bad.request_key = ['string']
    else if (len(b.request_key) < 8) bad.request_key = ['min']
    else if (len(b.request_key) > 64) bad.request_key = ['max']
    else if (!/^[A-Za-z0-9_-]+$/.test(b.request_key)) bad.request_key = ['regex']
  }
  if (b.overlap_reason !== undefined && b.overlap_reason !== null && typeof b.overlap_reason !== 'string') bad.overlap_reason = ['string']
  else if (typeof b.overlap_reason === 'string' && len(b.overlap_reason) > 255) bad.overlap_reason = ['max']
  if (b.acknowledge_overlap !== undefined && b.acknowledge_overlap !== null && ![true, false, 1, 0, '1', '0', 'true', 'false'].includes(b.acknowledge_overlap)) bad.acknowledge_overlap = ['boolean']
  if (b.attachment !== undefined && b.attachment !== null) throw new NotPorted('attachment')
  if (Object.keys(bad).length) return { invalid: bad }

  // ExpenseScope::read — بعد التحقّق وقبل أيّ كتابة
  const scope = (b.scope === undefined || b.scope === null || b.scope === '' ? '' : String(b.scope)) || E.SCOPE_BUSINESS
  if (!E.SCOPES.includes(scope)) return { invalid: { scope: [M.scope] } }
  let branchId: number | null = null
  if (scope === E.SCOPE_BRANCH) {
    const raw = b.branch_id
    const ok = (typeof raw === 'number' && Number.isInteger(raw)) || (typeof raw === 'string' && /^[+-]?\d+$/.test(raw))
    const owned = ok ? (await client.query('select 1 from branches where business_id = $1 and id = $2 and deleted_at is null', [user.business_id, Number(raw)])).rowCount : 0
    if (!owned) return { invalid: { branch_id: [M.branch] } }
    branchId = Number(raw)
  } else if (scope !== E.SCOPE_BUSINESS) {
    throw new NotPorted('split scope')
  }

  // ExpenseController::fingerprint — بصمة تفاصيل الطلب (نصوصٌ مقصوصة، المبلغ بالبيسة، النطاق، المستخدم)
  const requestKey: string | null = b.request_key ?? null
  const text = (v: any) => (v === undefined || v === null ? '' : String(v)).trim()
  const fingerprint = requestKey === null ? null : createHash('sha256').update(phpJson({
    business: Number(user.business_id), type: text(b.type), description: text(b.description), amount: baisa(Number(b.amount)), method: text(b.method), spent_at: text(b.spent_at),
    due_date: text(b.due_date), status: text(b.status), prepaid_months: text(b.prepaid_months), bank_account: text(b.bank_account_id),
    scope: { scope, branch_id: branchId === null ? null : Number(branchId), allocations: [] }, user: Number(user.id),
  })).digest('hex')

  return {
    type: b.type, description: b.description ?? null, amount: String(b.amount), amountText: typeof b.amount === 'number' ? phpFloatString(b.amount) : String(b.amount), method: b.method ?? 'نقدي', status: b.status ?? E.PAID,
    spent_at: b.spent_at ?? null, due_date: b.due_date ?? null, branch_id: branchId, request_key: requestKey, fingerprint,
  }
}

async function account(client: pg.PoolClient, businessId: number, key: string) {
  const row = (await client.query('select id, name, active from accounts where business_id = $1 and system_key = $2 order by id limit 1', [businessId, key])).rows[0]
  if (!row) throw new NotPorted(`system account ${key} missing (Laravel creates it lazily)`)
  const children = (await client.query('select 1 from accounts where parent_id = $1 limit 1', [row.id])).rowCount
  if (!row.active || children) throw new Refused(`لا يُرحَّل إلى «${row.name}»: حسابٌ مغلق أو له حسابات فرعية`)
  return row
}

/**
 * الكتابة كلّها في معاملة واحدة. ترتيب الأقفال يخالف Laravel عمدًا: صفّ المتجر يُقفل أوّلًا (FOR UPDATE)،
 * ثمّ تُحسب المراجع وتُكتب الصفوف — فلا تتقاطع عمليّتان (Laravel يُدرج المصروف ثمّ يطلب القفل فيقع deadlock بين طلبين).
 */
/** ExpenseController::written — مصروفٌ سابق (ولو محذوفًا) بالمفتاح نفسه؛ وبصمةٌ مختلفة = رفض */
export async function written(client: pg.PoolClient, bid: number, key: string, fp: string | null): Promise<{ id: number; reference: string; deleted: boolean } | null> {
  const r = (await client.query('select id, reference, request_fingerprint, deleted_at is not null as deleted from expenses where business_id = $1 and request_key = $2 limit 1', [bid, key])).rows[0]
  if (!r) return null
  // hash_equals على البصمتين غير الفارغتين
  if (fp !== null && r.request_fingerprint !== null && r.request_fingerprint !== fp) throw new KeyReused('key reused for other details')
  return { id: Number(r.id), reference: r.reference, deleted: r.deleted }
}

/** SupplierBillOverlap::applies ثمّ suspects — لا يُنقل إلّا غيابُ المشتبَه (بلا سندات معتمدة في شهر المصروف) */
async function assertNoOverlap(client: pg.PoolClient, bid: number, input: ExpenseInput) {
  if (!(Number(input.amount) > 0)) return
  const mode = (await client.query(`select value from settings where business_id = $1 and key = 'supplier_bills.mode' order by id desc limit 1`, [bid])).rows[0]?.value
  let chosen = false
  try { const m = JSON.parse(mode ?? 'null')?.mode; chosen = m === 'monthly' || m === 'direct' } catch { chosen = false }
  const applies = chosen || (E.SAUD_BUSINESSES ?? []).map(Number).includes(Number(bid))
  if (!applies) return
  const day = input.spent_at ?? (await client.query(`select ((now() at time zone '${K.APP_TZ}')::date)::text d`)).rows[0].d
  const hit = (await client.query(`select 1 from supplier_invoices where business_id = $1 and approval_status = $2 and approved_at is not null and issued_at >= date_trunc('month', $3::date)::date and issued_at < (date_trunc('month', $3::date) + interval '1 month')::date limit 1`, [bid, E.SUPPLIER_APPROVED, day])).rowCount
  if (hit) throw new NotPorted('supplier-bill overlap check (approved supplier bills in the month of a store using supplier-bill modes)')
}
export { assertNoOverlap }

export type Stored = { replayed: { id: number; reference: string; deleted: boolean } } | { replayed: null; expenseId: number; transactionId: number | null; entryId: number | null; amount: string; type: string }

export async function storeExpense(client: pg.PoolClient, user: LaravelUser, input: ExpenseInput): Promise<Stored> {
  const bid = user.business_id as number
  await client.query('select id from businesses where id = $1 for update', [bid])
  // الكتابة تحت القفل: طلبٌ سبقه بالمفتاح نفسه يُعاد سجلّه ولا يُكتب ثانيةً
  if (input.request_key !== null) {
    const earlier = await written(client, bid, input.request_key, input.fingerprint)
    if (earlier) return { replayed: earlier }
  }

  // السياسات المطفأة افتراضًا: إن وُجد لأيٍّ منها صفّ إعداد فالمسار غير منقول
  const policies = (await client.query('select key from settings where business_id = $1 and key = any($2)', [bid, E.POLICY_KEYS])).rowCount
  if (policies) throw new NotPorted('accounting policy switched on')
  const bank = E.BANK_METHODS.includes(input.method.trim())
  if (bank && (await client.query('select 1 from bank_accounts where business_id = $1 limit 1', [bid])).rowCount) throw new NotPorted('bank accounts present')

  const last = (await client.query('select reference from expenses where business_id = $1 and reference is not null and deleted_at is null order by id desc limit 1', [bid])).rows[0]?.reference
  const tail = last ? /(\d+)$/.exec(last) : null
  const reference = 'EXP-' + (tail ? Number(tail[1]) + 1 : 1001)

  const expense = (await client.query(
    `insert into expenses (type, description, amount, method, spent_at, due_date, status, bank_account_id, business_id, employee_name, reference, attachment, attachment_name, branch_id, prepaid_months, request_key, request_fingerprint, updated_at, created_at)
     values ($1,$2,$3::numeric,$4,coalesce($5::date, (now() at time zone '${K.APP_TZ}')::date),$6::date,$7,null,$8,$9,$10,null,null,$11,null,$12,$13,${STAMP},${STAMP}) returning *`,
    [input.type, input.description, input.amount, input.method, input.spent_at, input.due_date, input.status, bid, user.name, reference, input.branch_id, input.request_key, input.fingerprint]
  )).rows[0]

  const paid = expense.status === E.PAID
  let transactionId: number | null = null
  let entryId: number | null = null
  if (paid) {
    const lastTrx = (await client.query(`select reference from transactions where business_id = $1 and reference like 'TRX-%' and deleted_at is null order by id desc limit 1`, [bid])).rows[0]?.reference
    const trxRef = 'TRX-' + String((lastTrx ? Number.parseInt(lastTrx.slice(4), 10) || 0 : 0) + 1).padStart(6, '0')
    const description = input.type + ((input.description ?? '') !== '' ? ' — ' + input.description : '')
    transactionId = (await client.query(
      `insert into transactions (business_id, branch_id, reference, description, method, bank_account_id, type, kind, amount, employee_name, occurred_at, updated_at, created_at)
       values ($1,$2,$3,$4,$5,null,'مصروف',null,$6::numeric,$7,$8::date,${STAMP},${STAMP}) returning id`,
      // مبلغ الحركة في Laravel يمرّ من cast «decimal:3» (تقريب عشريّ دقيق) — وهو ما حفظته القاعدة للمصروف نفسه
      [bid, input.branch_id, trxRef, description, input.method, expense.amount, user.name, expense.spent_at]
    )).rows[0].id
    await client.query(`update expenses set transaction_id = $2, updated_at = ${STAMP} where id = $1`, [expense.id, transactionId])

    // Books::recordExpense: المبلغ كما حفظته القاعدة (ثلاث خانات)؛ والصفر لا قيدَ له
    const positive = (await client.query('select (amount > 0) as p from expenses where id = $1', [expense.id])).rows[0].p
    if (positive) {
      // BooksPeriod::assertOpen
      const closed = (await client.query(`select max(value::date) as d from settings where business_id = $1 and key = any($2) and value is not null and value <> ''`, [bid, [E.CLOSED_SETTING, 'vat_filed_through']])).rows[0].d
      if (closed && (await client.query('select ($1::date <= $2::date) as c', [expense.spent_at, closed])).rows[0].c) throw new Refused('closed period')

      const numbers = (await client.query(`select coalesce(max(substr(number, 4)::int), 0) as n from journal_entries where business_id = $1 and number like 'JV-%' and substr(number, 4) ~ '^[0-9]+$'`, [bid])).rows[0].n
      const number = 'JV-' + String(Number(numbers) + 1).padStart(6, '0')
      const M = E.MESSAGES.ar // وصف القيد يُكتب بلغة الطلب في Laravel؛ التجربة عربيّة
      const head = [...(M.entry_prefix + input.type)].slice(0, 255).join('')
      entryId = (await client.query(
        `insert into journal_entries (business_id, branch_id, number, entry_date, description, source, sourceable_type, sourceable_id, created_by, updated_at, created_at)
         values ($1,$2,$3,$4::date,$5,$6,$7,$8,null,${STAMP},${STAMP}) returning id`,
        [bid, input.branch_id, number, expense.spent_at, head, E.SOURCE, E.SOURCEABLE, expense.id]
      )).rows[0].id

      const chosen = (await client.query('select account_key from expense_types where business_id = $1 and name = $2 limit 1', [bid, input.type.trim()])).rows[0]?.account_key
      const debitKey = E.EXPENSE_ACCOUNTS.includes(chosen) ? chosen : (Object.hasOwn(E.TYPE_ACCOUNTS, input.type.trim()) ? E.TYPE_ACCOUNTS[input.type.trim()] : 'other_expenses')
      const debit = await account(client, bid, debitKey)
      const credit = await account(client, bid, bank ? 'bank' : 'cash')
      if (debit.id === credit.id) throw new Refused('same account on both sides')
      await client.query(
        `insert into journal_lines (journal_entry_id, account_id, debit, credit, memo, updated_at, created_at)
         select $1, $2, e.amount, 0, $4, ${STAMP}, ${STAMP} from expenses e where e.id = $3`, [entryId, debit.id, expense.id, input.description])
      await client.query(
        `insert into journal_lines (journal_entry_id, account_id, debit, credit, memo, updated_at, created_at)
         select $1, $2, 0, e.amount, null, ${STAMP}, ${STAMP} from expenses e where e.id = $3`, [entryId, credit.id, expense.id])
      // JournalEntry::post — سطران على الأقلّ ومتوازن، وإلّا سقطت المعاملة كلّها
      const sum = (await client.query('select count(*)::int as n, sum(debit) = sum(credit) as balanced from journal_lines where journal_entry_id = $1', [entryId])).rows[0]
      if (sum.n < 2 || !sum.balanced) throw new Refused('unbalanced entry')
      await client.query(`update journal_entries set posted = true, posted_at = ${STAMP}, updated_at = ${STAMP} where id = $1`, [entryId])
    }
  }
  return { replayed: null, expenseId: Number(expense.id), transactionId, entryId, amount: input.amountText, type: input.type }
}
