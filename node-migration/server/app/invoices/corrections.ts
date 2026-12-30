/**
 * C6 — التصحيحُ الماليّ بشخصين: ‎App\Support\FinancialCorrections‎ و‎Admin\FinancialCorrectionController‎.
 * النوعان المبلوغان في main: إلغاءُ فاتورةٍ صادرة، وإشعارُ دائن. تعديلُ الصادرة واستبدالُها خلف سياسة `invoice_corrections` غيرِ المتاحة في السجلّ.
 */
import { createHash } from 'node:crypto'
import { approve as approveRules, reject as rejectRules } from '../core/validation/generated/admin_financial_correction_controller.js'
import { stamp } from '../console/clock.js'
import { phpJson } from '../t5/php.js'
import { loadShop } from '../settings/business.js'
import { Abort, routeUrl, userOf, type Reply } from '../settings/http.js'
import { actionLabels, may, type User } from '../settings/permissions.js'
import { cancelInvoice } from './cancel.js'
import { issueCreditNote, noteFingerprint } from './credit_note.js'
import { creditedTotal, lockInvoice, paidTotal } from './figures.js'
import { NeedsWhole } from './boutique.js'
import { action, fit, Invalid, key, Missing, num, Refused, refusal, round3, sha, type Api, type Books, type Row } from './kit.js'

export const CREDIT_NOTE = 'customer_credit_note', INVOICE_CANCEL = 'customer_invoice_cancel', PENDING = 'pending'
const APPROVE = 'financialCorrection.approve', DISABLED = 'معطل'
/** ‎NeedsApproval‎ — يُرسَل للاعتماد بدل أن يُنفَّذ */
export class NeedsApproval extends Refused {}

export const required = async (x: Books, bid: number): Promise<boolean> =>
  (await x.one("select value from settings where business_id = $1 and key = 'dual_approval_corrections' limit 1", [bid]))?.value === '1'
export const pendingFor = async (x: Books, i: Row): Promise<boolean> =>
  (await x.one('select 1 from financial_corrections where business_id = $1 and customer_invoice_id = $2 and status = $3 limit 1', [i.business_id, i.id, PENDING])) !== null
const waiting = (x: Books) => new Refused(x.__('على هذه الفاتورة طلب تصحيح مالي بانتظار الاعتماد — يُعتمد أو يُرفض أو يُسحب أولًا.'))
/** ‎guard‎ — بابُ كلّ كتابةٍ على صادرة؛ والمنفِّذُ من طلبٍ معتمَد لا يُسأل */
export async function guard(x: Books, i: Row, kind: string): Promise<void> {
  if (await pendingFor(x, i)) throw waiting(x)
  if (await required(x, i.business_id))
    throw new NeedsApproval(x.__(kind === INVOICE_CANCEL ? 'إلغاء هذه الفاتورة يحتاج اعتماد شخص ثانٍ — أُرسل للاعتماد ولم تُلغَ بعد.' : 'إشعار الدائن هذا يحتاج اعتماد شخص ثانٍ — أُرسل للاعتماد ولم يصدر بعد.'))
}

/** حالُ الفاتورة ساعةَ الطلب: ما تبدّل بعده يُسقط الطلب. يُطابق ما كتبه Laravel حرفًا بحرف */
async function fingerprint(x: Books, i: Row): Promise<string> {
  const r = (v: unknown) => round3(num(v))
  const items = await x.q('select * from customer_invoice_items where customer_invoice_id = $1 order by sort_order, id', [i.id])
  const links = await x.q('select id, status from customer_payment_links where business_id = $1 and customer_invoice_id = $2 order by id', [i.business_id, i.id])
  const entry = await x.one(
    "select id from journal_entries where business_id = $1 and sourceable_type = 'App\\Models\\CustomerInvoice' and sourceable_id = $2 and source = 'فاتورة عميل' and reverses_id is null and reversed_at is null order by id desc limit 1", [i.business_id, i.id])
  return sha({
    sheet: {
      ...Object.fromEntries(['number', 'status', 'customer_id', 'customer_name', 'issued_at', 'due_at', 'payment_terms_days', 'branch_id', 'po_number', 'contract_number', 'external_reference', 'department', 'cost_center', 'attention_to', 'notes', 'internal_notes'].map((k) => [k, i[k]])),
      subtotal: r(i.subtotal), discount_total: r(i.discount_total), tax_total: r(i.tax_total), total: r(i.total),
      items: items.map((l) => ({
        id: l.id, parent_item_id: l.parent_item_id, product_id: l.product_id, addon_id: l.addon_id, order_item_id: l.order_item_id, description: l.description, quantity: r(l.quantity), unit_price: r(l.unit_price),
        discount: r(l.discount), tax_rate: r(l.tax_rate), tax_amount: r(l.tax_amount), line_total: r(l.line_total), details: typeof l.details === 'string' ? JSON.parse(l.details) : l.details,
      })),
    },
    status: i.status, revision: i.revision, customer: i.customer_id, paid: paidTotal(i), credited: creditedTotal(i), debited: r(i.debited_sum),
    links: links.length ? Object.fromEntries(links.map((l) => [l.id, l.status])) : [], entry: entry?.id ?? null,
  })
}
const json = (v: any): any => (typeof v === 'string' ? JSON.parse(v) : v)
/** المتجرُ يُقرأ من اتّصال الطلب لا من المجمّع */
const person = async (x: Books, row: Row): Promise<User> => { const shop = await loadShop(row.business_id, { query: async (text: string, values: any[]) => ({ rows: await x.q(text, values) }) } as never); return userOf({ ...row, permissions: json(row.permissions), business: shop?.business ?? null }, shop) }
/** أيملك الاعتمادَ نشطٌ غيرُ مقدّم الطلب؟ */
async function assertSomeoneApproves({ x, bid, c }: Api): Promise<void> {
  for (const row of await x.q("select * from users where business_id = $1 and deleted_at is null and role <> 'super_admin' and (status is null or status <> $2) and id <> $3", [bid, DISABLED, c.user.id]))
    if (may(await person(x, row), APPROVE)) return
  throw new Refused(x.__('الاعتماد الثنائي مفعّل، ولا يملك «اعتماد تصحيح مالي» موظفٌ نشطٌ غيرك — فلا يُرسل طلبٌ لا يعتمده أحد. امنح الصلاحية لموظف آخر من ملفه، أو يطفئ صاحب النشاط الاعتماد الثنائي من الإعدادات.'))
}
export const noteToken = (token: string): string => {
  const whole = 'credit-note:' + token
  return Buffer.byteLength(whole) <= 64 ? whole : 'credit-note:' + createHash('sha1').update(token).digest('hex')
}

type Ask = { kind: string; token: (locked: Row) => Promise<string>; reason: string; check: (locked: Row) => Promise<{ payload: Row; summary: Row; log: string }> }
/** يفتح الطلبَ مرّةً: الإرسالُ نفسُه يعيد صفَّه */
export const open = (a: Api, invoiceId: number, ask: Ask): Promise<void> =>
  a.x.tx(async () => {
    const { x, bid } = a
    const locked = await lockInvoice(x, bid, invoiceId)
    const token = await ask.token(locked)
    const twin = await x.one('select customer_invoice_id from financial_corrections where business_id = $1 and edit_token = $2 limit 1', [bid, token])
    if (twin) {
      if (twin.customer_invoice_id !== locked.id) throw new Refused(x.__('رمز النموذج هذا استُعمل لفاتورة أخرى — افتح شاشة التعديل من جديد.'))
      return
    }
    if (await pendingFor(x, locked)) throw waiting(x)
    const { payload, summary, log } = await ask.check(locked)
    await assertSomeoneApproves(a)
    await x.insert('financial_corrections', {
      business_id: bid, kind: ask.kind, customer_invoice_id: locked.id, status: PENDING, expected_revision: locked.revision, fingerprint: await fingerprint(x, locked), payload: phpJson(payload), summary: phpJson(summary),
      reason: ask.reason, edit_token: token, requested_by: a.c.user.id,
    })
    await a.log('created', fit(log, ask.reason), locked.id, 'customer_invoice')
  })

// ── البتّ ──
/** ‎AuthorizationException‎ — يصير 403 برسالته */
class Forbidden extends Error {}
async function lockPending({ x, bid }: Api, id: number): Promise<Row> {
  const row = (await x.one('select * from financial_corrections where business_id = $1 and id = $2 for update', [bid, id]))!
  if (row.status !== PENDING) throw new Refused(x.__('بُتّ في هذا الطلب من قبل — لا يُعتمد ولا يُرفض مرّتين.'))
  return row
}
function assertNotMine({ x, c }: Api, row: Row): void {
  if (row.requested_by === c.user.id) throw new Forbidden(x.__('لا تعتمد طلبًا قدّمته أنت ولا ترفضه — يبتّ فيه موظفٌ آخر يملك الاعتماد، أو اسحبه.'))
}
const decided = (a: Api, row: Row, set: Row) => a.x.update('financial_corrections', row, { decided_by: a.c.user.id, decided_at: stamp(), ...set }, { decided_at: 'datetime' })
const note = (s: string | null) => { const t = (s ?? '').trim(); return t === '' ? null : [...t].slice(0, 255).join('') }

/** ينفّذ الطلبَ باسم مقدّمه وبصلاحيّته الآن؛ والفاتورةُ التي تبدّلت بعده يُغلق طلبُها ولا يُنفَّذ */
const approveRow = (a: Api, id: number, said: string | null): Promise<boolean> =>
  a.x.tx(async () => {
    const { x, bid } = a
    await x.q('select id from businesses where id = $1 for update', [bid])
    const row = await lockPending(a, id)
    assertNotMine(a, row)
    const invoice = await lockInvoice(x, bid, row.customer_invoice_id)
    if ((await fingerprint(x, invoice)) !== row.fingerprint) {
      await decided(a, row, { status: 'stale', decision_note: x.__('تغيّرت الفاتورة بعد الطلب — لم يُنفَّذ.') })
      return false
    }
    const who = await x.one('select * from users where business_id = $1 and id = $2 and deleted_at is null', [bid, row.requested_by])
    if (!who || who.status === DISABLED) throw new Refused(x.__('مقدّم الطلب لم يعد موظفًا نشطًا في النشاط — ارفض الطلب، ويُطلب التصحيح من جديد.'))
    const payload = json(row.payload)
    const need = row.kind === INVOICE_CANCEL ? 'customerInvoice.cancel' : row.kind === CREDIT_NOTE ? 'customerCreditNote.create' : null
    if (need === null) throw new NeedsWhole('CustomerInvoiceEdits (طلبُ تعديلٍ أو استبدال)')
    const requester = await person(x, who)
    if (!may(requester, need)) throw new Forbidden(x.__('مقدّم الطلب لم يعد يملك هذا التعديل — :why', { why: actionLabels(a.c.locale)[need] ?? need }))
    let what = 'إلغاء فاتورة عميل ' + invoice.number, credit: Row | null = null
    if (row.kind === INVOICE_CANCEL) await cancelInvoice(a, invoice.id, payload.reason, { userId: requester.id, approved: true })
    else {
      credit = await issueCreditNote(a, invoice.id, { amount: num(payload.amount), tax: num(payload.tax_amount), basis: payload.basis, reason: payload.reason, orderId: payload.order_id ?? null, pieces: payload.pieces ?? null, policy: payload.vat_policy === true }, {
        userId: requester.id, approved: true, requestKey: row.edit_token, fingerprint: noteFingerprint(bid, invoice.id, payload),
      })
      what = `إشعار دائن ${credit.number} على فاتورة عميل ${invoice.number}`
    }
    await decided(a, row, { status: 'approved', decision_note: note(said), customer_credit_note_id: credit?.id ?? null })
    await a.log('updated', fit(`اعتمد ${what} طلبه ${who.name}`, said), invoice.id, 'customer_invoice')
    return true
  })

/** ‎decide‎ — الرفضُ وميضٌ تحت `correction` وإشعارٌ أحمر؛ والممنوعُ 403 */
async function decide(row: Row, said: string, work: () => Promise<unknown>): Promise<Reply> {
  try {
    await work()
  } catch (e) {
    if (e instanceof Forbidden) throw new Abort(403, e.message)
    const msg = e instanceof Invalid ? e.message : refusal(e)
    if (msg === null) throw e
    return { back: true, errors: { correction: msg }, input: false, toast: { msg, type: 'danger' } }
  }
  return { to: routeUrl('admin.customerInvoices.show', { id: row.customer_invoice_id }), toast: { msg: said, type: 'success' } }
}
async function find({ x, bid, c }: Api): Promise<Row> {
  const row = await x.one('select * from financial_corrections where business_id = $1 and id = $2', [bid, key(c.http.params.correction)])
  if (!row) throw new Missing('FinancialCorrection')
  return row
}
const mayOr403 = (a: Api, ...actions: string[]) => { if (!actions.some((x) => may(a.c.user, x))) throw new Abort(403) }

export const approve = action(async (a) => {
  mayOr403(a, APPROVE)
  const row = await find(a)
  const data = await a.request.validateSet(approveRules())
  return decide(row, a.t('اعتُمد التصحيح ونُفّذ على الفاتورة.'), async () => {
    if (!(await approveRow(a, row.id, data.note ?? null)))
      throw new Refused(a.t('تغيّرت الفاتورة بعد طلب التصحيح (تحصيل أو إشعار أو رابط دفع أو تعديل آخر) — لم يُنفَّذ، وأُغلق الطلب. يُطلب التصحيح من جديد على الفاتورة كما هي الآن.'))
  })
})
export const reject = action(async (a) => {
  mayOr403(a, APPROVE)
  const found = await find(a)
  const { reason } = await a.request.validateSet(rejectRules())
  return decide(found, a.t('رُفض طلب التصحيح، ولم تتغيّر الفاتورة.'), () =>
    a.x.tx(async () => {
      const row = await lockPending(a, found.id)
      assertNotMine(a, row)
      await decided(a, row, { status: 'rejected', decision_note: note(reason) })
      await a.log('updated', fit('رفض طلب تصحيح فاتورة عميل ' + (json(row.summary).number ?? ''), reason), row.customer_invoice_id, 'customer_invoice')
    }))
})
export const withdraw = action(async (a) => {
  mayOr403(a, 'customerInvoice.editIssued', 'customerInvoice.editPaid')
  const found = await find(a)
  return decide(found, a.t('سُحب طلب التصحيح، ولم تتغيّر الفاتورة.'), () =>
    a.x.tx(async () => {
      const row = await lockPending(a, found.id)
      if (row.requested_by !== a.c.user.id) throw new Forbidden(a.t('يسحب الطلبَ مقدّمُه وحده — والمعتمدُ يرفضه بسبب.'))
      await decided(a, row, { status: 'withdrawn' })
      await a.log('updated', 'سحب طلب تصحيح فاتورة عميل ' + (json(row.summary).number ?? ''), row.customer_invoice_id, 'customer_invoice')
    }))
})

export const index = action(async (a) => {
  const { x, bid, c } = a
  const user = c.user, approves = may(user, APPROVE)
  const rows = await x.q(
    `select f.*, i.number as invoice_number, r.name as requester, d.name as decider, v.revision as revision_no, n.number as note_number
       from financial_corrections f left join customer_invoices i on i.id = f.customer_invoice_id left join users r on r.id = f.requested_by and r.deleted_at is null left join users d on d.id = f.decided_by and d.deleted_at is null
       left join customer_invoice_revisions v on v.id = f.customer_invoice_revision_id left join customer_credit_notes n on n.id = f.customer_credit_note_id
      where f.business_id = $1 and ($2 or f.requested_by = $3) order by case when f.status = 'pending' then 0 else 1 end, f.id desc limit 200`,
    [bid, approves || may(user, 'customerInvoice.history'), user.id])
  return {
    page: 'Admin/CustomerInvoices/Corrections',
    props: {
      corrections: rows.map((f) => ({
        id: f.id, kind: f.kind, status: f.status, reason: f.reason, summary: json(f.summary), invoice: { id: f.customer_invoice_id, number: f.invoice_number }, requested_by: f.requester, requested_at: f.created_at?.slice(0, 16) ?? null,
        decided_by: f.decider, decided_at: f.decided_at?.slice(0, 16) ?? null, decision_note: f.decision_note, revision: f.revision_no, replacement: f.replacement_invoice_id === null ? null : { id: f.replacement_invoice_id },
        credit_note: f.customer_credit_note_id === null ? null : { id: f.customer_credit_note_id, number: f.note_number },
        may_decide: f.status === PENDING && f.requested_by !== user.id && approves, may_withdraw: f.status === PENDING && f.requested_by === user.id,
      })),
      enabled: await required(x, bid), mayApprove: approves,
    },
  }
})
