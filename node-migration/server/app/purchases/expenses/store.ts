/** C13 على خدمات C11 — ExpenseController::store: المصروفُ بنطاقه ومرفقه ومفتاحِ محاولته وتنبيهِ تكراره (كان في t2 ويردّ 501 للمرفق والتوزيع) */
import { createHash } from 'node:crypto'
import { now } from '../../console/clock.js'
import { policyOn } from '../../console/support/policies.js'
import * as rules from '../../core/validation/generated/admin_expense_controller.js'
import { float, jsonEncode, str, trim, type PhpValue } from '../../core/validation/php.js'
import { db } from '../../t4/env.js'
import { baisa } from '../../t3/money.js'
import { E as T2, phpJson } from '../../t2/expense.js'
import { K } from '../constants.js'
import { columnDate, float as phpFloat, lockShop, type Row, type Tx } from '../ctx.js'
import { type Acknowledged, ackFrom, clearExpense, deskOf, log as logOverlap, OverlapRefused, suspects } from '../support/overlap.js'
import { forgetFile, jsonText, routeUrl, storeFile, type LaravelRequest, type Reply } from '../http.js'
import { failed } from './actions.js'
import { Invalid } from './books_period.js'
import { isPaid } from './index.js'
import { postPaid } from './posting.js'
import * as Scope from './scope.js'

const E = K.EXPENSES
const invalid = (e: Invalid): Reply => ({ back: true, errors: { [e.field]: e.message } })
const index = (msg: string, type: string): Reply => ({ to: routeUrl('admin.expenses.index'), toast: { msg, type } })
/** ‎spent_at‎ و‎due_date‎ عمودا تاريخ */
const dayOf = (v: unknown): string | null => columnDate(v)?.slice(0, 10) ?? null

/** بصمةُ التفاصيل: مفتاحٌ واحدٌ لمصروفٍ واحد */
function fingerprint(x: Tx, data: Row, scope: { scope: string } & Scope.Scope): string {
  const text = (k: string) => trim(str((data[k] ?? '') as PhpValue))
  return createHash('sha256')
    .update(
      phpJson({
        business: x.bid, type: text('type'), description: text('description'), amount: baisa(phpFloat(data.amount)), method: text('method'), spent_at: text('spent_at'),
        due_date: text('due_date'), status: text('status'), prepaid_months: text('prepaid_months'), bank_account: text('bank_account_id'), scope, user: Number(x.user.id),
      })
    )
    .digest('hex')
}
/** المكتوبُ بالمفتاح نفسه ولو حُذف؛ ومفتاحٌ لتفاصيلَ أخرى يُرفض */
async function written(x: Tx, key: string, print: string): Promise<Row | null> {
  const earlier = await x.one('select * from expenses where business_id = $1 and request_key = $2 limit 1', [x.bid, key])
  if (earlier && earlier.request_fingerprint !== null && earlier.request_fingerprint !== print)
    throw new Invalid('amount', x.__('مفتاح هذا المصروف استُعمل لمصروفٍ بتفاصيل أخرى — لم يُكتب شيء. افتح نافذة المصروف من جديد.'))
  return earlier
}
const replayed = (x: Tx, e: Row): Reply =>
  index(x.__(e.deleted_at !== null ? 'هذا المصروف سُجّل من قبل (:n) ثمّ حُذف — ولم يُكتب ثانيةً.' : 'هذا المصروف سُجّل من قبل (:n) — ولم يُكتب ثانيةً.', { n: e.reference }), 'info')
/** والمحذوفُ يُعدّ: يُستعاد بمرجعه فلا يأخذه جديد */
async function nextReference(x: Tx): Promise<string> {
  const last = /(\d+)$/.exec(String((await x.scalar('select reference from expenses where business_id = $1 and reference is not null order by id desc limit 1', [x.bid])) ?? ''))
  return 'EXP-' + (last ? Number(last[1]) + 1 : 1001)
}

/** ردُّ التكرار: السنداتُ المشتبه بها ومعها نصُّ الرفض — 422 لمن يطلب JSON، وللنموذج خطأٌ في حقله والسنداتُ مرّةً في الصفحة التالية */
async function overlapRefused(x: Tx, request: LaravelRequest, data: Row, spentAt: string, e: OverlapRefused): Promise<Reply> {
  const hit = await suspects(deskOf(x), data.type, phpFloat(data.amount), spentAt)
  const message = e.message
  const invoices = (hit?.invoices ?? []).map((i) => ({ ...i, total: float(i.total), remaining: float(i.remaining) }))
  const payload = { reason: hit?.reason ?? null, strict: hit?.strict ?? false, invoices, message }
  if (request.expectsJson()) jsonText(x, 422, jsonEncode({ message, errors: { overlap: [message] }, overlap: payload }))
  return { back: true, errors: { overlap: message }, flash: { overlap: payload } }
}

export async function store(x: Tx, request: LaravelRequest): Promise<Reply> {
  // المقدَّمُ والاستحقاقُ واختيارُ البنك سياساتٌ غيرُ متاحةٍ في السجلّ: حقولُها تُهمل كما في Laravel؛ ولو فُتحت إحداها فلا يُكتب مصروفٌ على غير حكمها
  for (const key of T2.POLICY_KEYS as string[]) if (await policyOn(x, x.bid, key)) throw new Error(`expense policy ${key} is on: not available here`)
  const data: Row = await request.validateSet(rules.store())
  const amount = phpFloat(data.amount)
  const key: string | null = data.request_key ?? null
  let scope: Scope.Scope, print: string | null = null
  try {
    scope = await Scope.read(x, request, amount)
    if (key !== null) {
      const name = str(request.input('scope')) || 'business'
      print = fingerprint(x, data, { scope: name === '0' ? 'business' : name, ...scope })
      const earlier = await written(x, key, print)
      if (earlier) return replayed(x, earlier)
    }
  } catch (e) {
    if (e instanceof Invalid) return invalid(e)
    throw e
  }
  // يسبق رفعَ المرفق: ردٌّ لا يترك ملفًّا يتيمًا. ويُسأل ثانيةً تحت قفل المتجر: سندٌ يُعتمد في اللحظة نفسها لا يفوته
  const ack = await ackFrom(request)
  const spentAt = dayOf(data.spent_at) ?? now().toFormat('yyyy-MM-dd')
  const clear = () => clearExpense(deskOf(x), data.type, amount, spentAt, ack)
  try {
    await clear()
  } catch (e) {
    if (e instanceof OverlapRefused) return overlapRefused(x, request, data, spentAt, e)
    throw e
  }

  const file = request.file('attachment')
  const stored = file ? storeFile(file, `expenses/${x.bid}`) : null
  let expense: Row, fresh = true, overlap: Acknowledged | null = null
  try {
    expense = await x.tx(async () => {
      await lockShop(x)
      if (key !== null) {
        const earlier = await written(x, key, print!)
        if (earlier) {
          fresh = false
          return earlier
        }
      }
      overlap = await clear()
      const e = await x.insert('expenses', {
        type: data.type, description: data.description ?? null, amount: data.amount, method: data.method ?? 'نقدي', spent_at: spentAt, due_date: dayOf(data.due_date),
        status: data.status ?? E.PAID, prepaid_months: null, bank_account_id: null, business_id: x.bid, overlap_ack: overlap && jsonEncode(overlap), employee_name: x.user.name,
        attachment: stored, attachment_name: file?.name ?? null, branch_id: scope.branch_id, request_key: key, request_fingerprint: print, reference: await nextReference(x),
      })
      await Scope.apply(x, e, scope)
      if (isPaid(e)) await postPaid(x, e, null)
      return e
    })
  } catch (e) {
    forgetFile(stored)
    if (e instanceof OverlapRefused) return overlapRefused(x, request, data, spentAt, e)
    if (key !== null && (e as { code?: string })?.code === '23505') {
      const earlier = await written(x, key, print!).catch(() => null)
      if (earlier) return replayed(x, earlier)
    }
    return { back: true, errors: { amount: await failed(x, e) } }
  }
  if (!fresh) {
    forgetFile(stored)
    return replayed(x, expense)
  }
  await x.log('created', `سجّل مصروف ${data.type} بقيمة ${str(data.amount)}`)
  if (overlap) await logOverlap(deskOf(x), `المصروف ${expense.reference}`, overlap, Number(expense.id))
  return index(x.__('تم تسجيل المصروف بنجاح'), 'success')
}
