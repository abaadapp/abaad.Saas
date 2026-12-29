/** C11 — سنداتُ الموردين: Admin\Purchasing\SupplierInvoiceController وSupplierBillModeController */
import { ensureSystemAccounts, post } from '../console/support/ledger.js'
import * as rules from '../core/validation/generated/admin_purchasing_supplier_invoice_controller.js'
import * as modeRules from '../core/validation/generated/admin_purchasing_supplier_bill_mode_controller.js'
import { amount3, float14, round3 } from '../t3/money.js'
import { ln } from '../t5/shared.js'
import { K } from './constants.js'
import { find, float, int, lockShop, num, parseDate, PERM, phpTrim, Refused, runtimeMessage, today, type Row, type Tx } from './ctx.js'
import { Abort, allow, back, forgetFile, meta, only, pageNumber, perPage, refusal, routeUrl, storeFile, text, type LaravelRequest, type Reply } from './http.js'
import { term } from './orders.js'
import { forSupplierInvoice, generic } from './paper/documents.js'
import * as Mode from './support/bill_mode.js'
import * as View from './support/bill_view.js'
import { INVOICE } from './support/ledger.js'
import { ackFrom, clearBill, deskOf, OverlapRefused } from './support/overlap.js'
import { createStockBill } from './support/purchase_orders.js'
import { real } from './support/attachment.js'
import * as Invoices from './support/supplier_invoices.js'
import * as Payments from './support/supplier_payments.js'

const I = K.INVOICES
const N = K.NATURE
const SORTS: Record<string, string> = { reference: 'supplier_ref', issued_at: 'issued_at', due_at: 'due_at', total: 'total', status: 'status' }

/** المعلَّقُ تُحسب مقابلتُه الآن، وما بُتَّ فيه تُقرأ كما حُفظت */
export async function matching(x: Tx, i: Row): Promise<{ status: string; notes: string[] }> {
  if (i.approval_status === I.PENDING) return Invoices.match(x, i)
  return { status: i.match_status, notes: String(i.match_notes ?? '').split('\n').filter((n) => n !== '' && n !== '0') }
}
const canReverse = (x: Tx) => x.may(PERM.INVOICE_PAY) && x.may(PERM.JOURNAL_REVERSE)
/** ‎if ($v = $request->query($key))‎ */
const given = (request: LaravelRequest, key: string): string | null => {
  const v = text(request, key)
  return v === null || v === '' || v === '0' ? null : v
}

export async function index(x: Tx, request: LaravelRequest): Promise<Reply> {
  allow(x, 'INVOICE_VIEW')
  await ensureSystemAccounts(x, x.bid)
  const values: any[] = [x.bid]
  const bind = (v: unknown) => `$${values.push(v)}`
  const where = ['business_id = $1']
  const search = term(request)
  if (search !== '' && search !== '0') {
    const like = bind(`%${search}%`)
    where.push(`(supplier_ref::text ilike ${like} or notes::text ilike ${like} or exists (select 1 from suppliers s where s.id = supplier_invoices.supplier_id and s.name::text ilike ${like}))`)
  }
  for (const [param, column] of [['status', 'status'], ['approval', 'approval_status'], ['supplier', 'supplier_id']] as const) {
    const v = given(request, param)
    if (v !== null) where.push(`${column} = ${bind(v)}`)
  }
  const chosen = (await Mode.chosen(x)) !== null
  if (chosen) {
    const state = text(request, 'state')
    if (state !== null && (K.STATE.ALL as readonly string[]).includes(state)) where.push(View.scope(state, bind))
    const nature = text(request, 'nature')
    if (nature !== null && (N.ALL as readonly string[]).includes(nature)) where.push(`purchase_nature = ${bind(nature)}`)
    const branch = text(request, 'branch')
    if (branch !== null && /^\d+$/.test(branch)) where.push(`branch_id = ${bind(branch)}`)
  }
  const sort = text(request, 'sort') ?? ''
  const sorted = Object.hasOwn(SORTS, sort)
  const dir = text(request, 'dir') === 'asc' ? 'asc' : 'desc'
  const order = sorted ? `${SORTS[sort]} ${dir}` : 'issued_at desc, id desc'
  const filter = where.join(' and ')
  const per = perPage(request, 20)
  const page = pageNumber(request)
  const total = Number(await x.scalar(`select count(*) from supplier_invoices where ${filter}`, values))
  const list = total ? await x.q(`select * from supplier_invoices where ${filter} order by ${order} limit ${per} offset ${(page - 1) * per}`, values) : []

  const ids = list.map((i) => i.id)
  const byId = (rows: Row[]) => new Map(rows.map((r) => [Number(r.id), r]))
  const suppliers = byId(await x.q('select id, name from suppliers where id = any($1)', [list.map((i) => i.supplier_id)]))
  const orders = byId(await x.q('select id, number, total from purchase_orders where id = any($1)', [list.map((i) => i.purchase_order_id)]))
  const posted = new Set(
    (await x.q('select distinct sourceable_id from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = any($3)', [x.bid, INVOICE, ids])).map((r) =>
      Number(r.sourceable_id)
    )
  )
  const bill = chosen ? await View.rows(x, list) : null
  const rows = []
  for (const i of list) {
    const found = await matching(x, i)
    const po = orders.get(Number(i.purchase_order_id))
    rows.push({
      id: i.id,
      supplier: suppliers.get(Number(i.supplier_id))?.name ?? '—',
      supplier_id: i.supplier_id,
      reference: i.supplier_ref,
      order: po?.number ?? null,
      order_id: i.purchase_order_id,
      issued_at: i.issued_at,
      due_at: i.due_at,
      subtotal: num(i.subtotal),
      tax: num(i.tax),
      total: num(i.total),
      paid: num(i.paid),
      outstanding: Invoices.owed(i) ? Invoices.outstanding(i) : 0,
      status: i.status,
      approval_status: i.approval_status,
      match_status: found.status,
      match_notes: found.notes,
      override_reason: i.override_reason,
      rejection_reason: i.rejection_reason,
      attachment: i.attachment ? i.attachment_name || x.__('فاتورة المورّد') : null,
      received_value: i.purchase_order_id ? await Invoices.receivedValue(x, i.purchase_order_id) : null,
      order_total: po ? num(po.total) : null,
      overdue: Invoices.isOverdue(i),
      notes: i.notes,
      can_delete: i.approval_status !== I.APPROVED && num(i.paid) <= 0 && !posted.has(Number(i.id)),
      ...(bill ? { bill: bill.get(Number(i.id)) } : {}),
    })
  }
  const all = await x.q('select * from supplier_invoices where business_id = $1', [x.bid])
  const overdue = all.filter(Invoices.isOverdue)
  const due = (list_: Row[]) => round3(list_.reduce((s, i) => s + Invoices.outstanding(i), 0))
  const banks = (await Mode.paysFromChosenAccount(x)) ? await Payments.bankOptions(x) : null
  const partial = partialOnly(x)
  return {
    page: 'Admin/Purchases/Invoices',
    props: {
      invoices: rows,
      pagination: meta(x, request, total, per, page, list.length),
      filters: { ...only(request, ['q', 'status', 'supplier', 'approval', ...(chosen ? ['state', 'nature', 'branch'] : [])]), sort: sorted ? sort : null, dir },
      sorts: Object.keys(SORTS),
      suppliers: (await x.q('select id, name, name_en from suppliers where business_id = $1 order by name asc', [x.bid])).map((s) => ({ value: s.id, label: ln(x.locale, s.name, s.name_en) })),
      orders: (
        await x.q(
          `select id, number, supplier_id, total from purchase_orders o where business_id = $1 and not exists (select 1 from supplier_invoices i where i.purchase_order_id = o.id) order by id desc limit 100`,
          [x.bid]
        )
      ).map((o) => ({ value: o.id, label: `${o.number} — ${amount3(num(o.total))}`, supplier_id: o.supplier_id, total: num(o.total) })),
      summary: { count: all.length, outstanding: due(all.filter(Invoices.owed)), overdue: overdue.length, overdue_value: due(overdue) },
      today: today(),
      pendingCount: all.filter((i) => i.approval_status === I.PENDING).length,
      canApprove: x.may(PERM.INVOICE_APPROVE),
      canOverride: x.may(PERM.INVOICE_OVERRIDE),
      canReject: x.may(PERM.INVOICE_REJECT),
      canCreate: x.may(PERM.INVOICE_CREATE),
      canPay: x.may(PERM.INVOICE_PAY),
      canSeeAttachment: x.may(PERM.ATTACHMENT_VIEW),
      ...(banks ? { saudPurchases: { banks } } : {}),
      ...(chosen ? { supplierBills: { ...(await View.page(x)), canReverse: canReverse(x) } } : {}),
      // Inertia::optional: لا تُرسل إلّا إن طُلبت بالاسم
      ...(!chosen && partial('billSettings') ? { billSettings: { mode: null, since: null } } : {}),
      ...(chosen && partial('stockProducts') ? { stockProducts: await stockProducts(x) } : {}),
    },
  }
}
/** أطُلبت هذه الخاصّيّةُ في تحديثٍ جزئيّ لهذه الصفحة؟ */
const partialOnly = (x: Tx) => {
  const r = x.http.http.request
  const wanted = r.header('x-inertia-partial-component') === 'Admin/Purchases/Invoices' ? (r.header('x-inertia-partial-data') ?? '').split(',') : []
  return (name: string) => wanted.includes(name)
}
const stockProducts = async (x: Tx) =>
  (await x.q('select id, name, name_en, cost from products where business_id = $1 and boutique_id is null and deleted_at is null order by name asc', [x.bid])).map((p) => ({
    value: String(p.id),
    label: ln(x.locale, p.name, p.name_en),
    cost: num(p.cost),
  }))

export async function show(x: Tx): Promise<Reply> {
  allow(x, 'INVOICE_VIEW')
  const i = await find(x, 'supplier_invoices', 'SupplierInvoice', x.http.http.params.id)
  const supplier = await x.one('select * from suppliers where id = $1', [i.supplier_id])
  const po = await x.one('select * from purchase_orders where id = $1', [i.purchase_order_id])
  const people = new Map(
    (await x.q('select id, name from users where id = any($1) and deleted_at is null', [[i.submitted_by, i.approved_by, i.rejected_by].filter(Boolean)])).map((u) => [Number(u.id), u.name])
  )
  const who = (id: unknown) => people.get(Number(id)) ?? null
  const day = (v: string | null) => (v === null ? null : v.slice(0, 10))
  const found = await matching(x, i)
  const mode = await Mode.chosen(x)
  const outstanding = Invoices.outstanding(i)
  const payments = await x.q(
    `select number, entry_date, (select sum(debit) from journal_lines where journal_entry_id = e.id) as amount from journal_entries e
      where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 and source = $4 order by entry_date asc, id asc`,
    [x.bid, INVOICE, i.id, Payments.SOURCE]
  )
  const direct = await Mode.paysFromChosenAccount(x)
  const own = direct || mode !== null ? await Payments.payments(x, i) : []
  return {
    page: 'Admin/Purchases/InvoiceShow',
    props: {
      invoice: {
        id: i.id,
        reference: i.supplier_ref,
        supplier: supplier?.name ?? null,
        supplier_id: i.supplier_id,
        issued_at: day(i.issued_at),
        due_at: day(i.due_at),
        subtotal: num(i.subtotal),
        tax: num(i.tax),
        total: num(i.total),
        paid: num(i.paid),
        outstanding: Invoices.owed(i) ? outstanding : 0,
        status: i.status,
        approval_status: i.approval_status,
        match_status: found.status,
        match_notes: found.notes,
        override_reason: i.override_reason,
        rejection_reason: i.rejection_reason,
        overdue: Invoices.isOverdue(i),
        notes: i.notes,
        submitted_by: who(i.submitted_by),
        approved_at: day(i.approved_at),
        approved_by: who(i.approved_by),
        rejected_at: day(i.rejected_at),
        rejected_by: who(i.rejected_by),
        has_attachment: i.attachment !== null,
        attachment: i.attachment && x.may(PERM.ATTACHMENT_VIEW) ? routeUrl('admin.purchases.invoices.attachment', { id: i.id }) : null,
        attachment_name: i.attachment ? i.attachment_name || x.__('فاتورة المورّد') : null,
        ...(mode !== null ? { bill: (await View.rows(x, [i])).get(Number(i.id)) } : {}),
      },
      payments: payments.map((e) => ({ number: e.number, at: day(e.entry_date), amount: round3(num(e.amount)) })),
      order: po ? { id: po.id, number: po.number, total: num(po.total), received_value: await Invoices.receivedValue(x, po.id) } : null,
      paper: {
        html: await generic(x, 'supplier_invoice', forSupplierInvoice(i, outstanding, supplier, po?.number ?? null)),
        size: 'A4',
        url: routeUrl('admin.purchases.invoices.pdf', { id: i.id }),
      },
      can: {
        approve: x.may(PERM.INVOICE_APPROVE),
        reject: x.may(PERM.INVOICE_REJECT),
        pay: x.may(PERM.INVOICE_PAY),
        ...((await Mode.canReversePayments(x)) ? { reverse: canReverse(x) } : {}),
      },
      today: today(),
      ...(direct
        ? { saudPurchases: { banks: await Payments.bankOptions(x), bank_account_id: i.bank_account_id ? String(i.bank_account_id) : null, payments: own, category: K.SAUD_CATEGORY } }
        : {}),
      ...(mode !== null
        ? {
            supplierBills: {
              mode,
              canReverse: canReverse(x),
              payments: own,
              // سندٌ معلَّقٌ بلا طبيعةٍ يُصنَّف عند اعتماده
              ...(i.approval_status === I.PENDING && i.purchase_nature === null && i.purchase_order_id === null ? { expenseTypes: await View.expenseTypes(x) } : {}),
            },
          }
        : {}),
    },
  }
}

const NATURE_FIRST = 'اختر طبيعة الشراء — بلا طبيعةٍ يُقيَّد السند مخزونًا ولا تظهر تكلفته في الأرباح.'
const NATURE_FIELDS = ['purchase_nature', 'expense_type', 'branch_id', 'product_id']
/** طبيعةُ الشراء كما أُرسلت؛ وبلا طبيعةٍ تسقط حقولُها كلُّها */
async function natureData(x: Tx, data: Row): Promise<Row> {
  if (!data.purchase_nature || data.purchase_nature === '0') {
    // من اختار طريقتَه يُسأل عنها هنا لا في الشاشة وحدها
    if ((await Mode.chosen(x)) !== null) throw new Refused(x.__(NATURE_FIRST))
    return Object.fromEntries(Object.entries(data).filter(([k]) => !NATURE_FIELDS.includes(k)))
  }
  await Mode.assertNature(x, data)
  return data
}
async function payAtApproval(request: LaravelRequest): Promise<Payments.PayNow> {
  const d = await request.validateSet(rules.saudPayAtApproval())
  return {
    now: d.pay_now !== undefined && d.pay_now !== null && d.pay_now !== false && d.pay_now !== 0 && d.pay_now !== '0',
    from: d.pay_from ?? 'bank',
    bank_account_id: d.bank_account_id === undefined || d.bank_account_id === null ? null : int(d.bank_account_id),
    amount: d.pay_amount ?? null,
    request_key: d.request_key ?? null,
    paid_at: d.pay_at ?? null,
  }
}
const reasonText = (request: LaravelRequest) => text(request, 'override_reason')

export async function store(x: Tx, request: LaravelRequest): Promise<Reply> {
  allow(x, 'INVOICE_CREATE')
  const supplierId = request.input('supplier_id')
  const set = real(rules.store({ context: supplierId === null ? 'default' : 'supplier', bid: x.bid, id: supplierId as string }), 'attachment')
  let data = await request.validateSet(set)
  if (await Mode.mustChooseFirst(x))
    return { back: true, errors: { subtotal: x.__('اختر طريقة سندات الموردين من «إعدادات المشتريات» قبل تسجيل أول سند.') } }
  try {
    data = await natureData(x, data)
  } catch (e) {
    return refusal(x, 'purchase_nature', e, true)
  }
  if (await x.one('select 1 from supplier_invoices where business_id = $1 and supplier_id = $2 and supplier_ref = $3 limit 1', [x.bid, data.supplier_id, data.supplier_ref]))
    return { back: true, errors: { supplier_ref: x.__('سندٌ بهذا الرقم مسجَّل لهذا المورّد أصلًا') } }
  const now = request.boolean('approve_now')
  const direct = await Mode.paysFromChosenAccount(x)
  const pay = direct && now ? await payAtApproval(request) : {}
  const ack = await ackFrom(request)
  const file = request.file('attachment')
  const stored = file ? storeFile(file, `supplier-invoices/${x.bid}`) : null
  let approved = false
  try {
    await x.tx(async () => {
      await lockShop(x)
      const invoice = await Invoices.create(x, { ...data, attachment: stored, attachment_name: file?.name ?? null })
      if (!now || !x.may(PERM.INVOICE_VIEW) || !x.may(PERM.INVOICE_APPROVE)) return
      if (direct) await Payments.approve(x, invoice, reasonText(request), pay, ack)
      else await Invoices.approve(x, invoice, reasonText(request), ack)
      approved = true
    })
  } catch (e) {
    const reply = refusal(x, e instanceof OverlapRefused ? 'overlap' : 'subtotal', e, true)
    forgetFile(stored)
    return reply
  }
  return back({ msg: x.__(approved ? 'سُجّل السند واعتُمد' : 'سُجّل السند — بانتظار الاعتماد'), type: 'success' })
}

export async function storeStock(x: Tx, request: LaravelRequest): Promise<Reply> {
  allow(x, 'INVOICE_CREATE')
  const data = await request.validateSet(rules.storeStock())
  try {
    const invoice = await createStockBill(x, data)
    return back({ msg: x.__('سُجّل السند — بانتظار الاعتماد'), type: 'success', invoice_id: Number(invoice.id) })
  } catch (e) {
    return refusal(x, 'items', e, true)
  }
}

export async function approve(x: Tx, request: LaravelRequest): Promise<Reply> {
  allow(x, 'INVOICE_VIEW', 'INVOICE_APPROVE')
  const data = await request.validateSet(rules.approve({ bid: x.bid }))
  const ack = await ackFrom(request)
  const invoice = await find(x, 'supplier_invoices', 'SupplierInvoice', x.http.http.params.id)
  if (data.purchase_nature && invoice.approval_status === I.PENDING && invoice.purchase_nature === null) {
    try {
      const d = await natureData(x, { ...data, purchase_order_id: invoice.purchase_order_id })
      await Invoices.update(x, invoice, {
        purchase_nature: d.purchase_nature,
        expense_type: d.purchase_nature === N.OPERATING ? (d.expense_type ?? null) : null,
        branch_id: d.branch_id ?? null,
        product_id: d.product_id ?? null,
      })
    } catch (e) {
      return refusal(x, 'approve', e)
    }
  }
  // كُتب معلَّقًا قبل أن يختار المتجرُ طريقتَه: يُصنَّف الآن. والمرتبطُ بأمر شراءٍ مخزونٌ أصلًا
  if (invoice.approval_status === I.PENDING && invoice.purchase_nature === null && invoice.purchase_order_id === null && (await Mode.chosen(x)) !== null)
    return { back: true, errors: { purchase_nature: x.__(NATURE_FIRST) }, input: false }
  const reason = data.override_reason ?? null
  const no = (e: unknown) => refusal(x, e instanceof OverlapRefused ? 'overlap' : 'approve', e)
  const done = (msg: string) => back({ msg: x.__(msg, { n: invoice.supplier_ref }), type: 'success' })
  if (await Mode.paysFromChosenAccount(x)) {
    const pay = await payAtApproval(request)
    try {
      const { replayed } = await Payments.approve(x, invoice, reason, pay, ack)
      if (replayed) return back({ msg: x.__('هذا السداد سُجّل من قبل — لم يُقيَّد ثانيةً.'), type: 'info' })
      return done(pay.now ? 'اعتُمد السند :n وسُجّل سداده' : 'اعتُمد السند :n')
    } catch (e) {
      return no(e)
    }
  }
  try {
    await Invoices.approve(x, invoice, reason, ack)
    return done('اعتُمد السند :n')
  } catch (e) {
    return no(e)
  }
}

export async function reject(x: Tx, request: LaravelRequest): Promise<Reply> {
  allow(x, 'INVOICE_REJECT')
  const data = await request.validateSet(rules.reject())
  const invoice = await find(x, 'supplier_invoices', 'SupplierInvoice', x.http.http.params.id)
  try {
    await Invoices.reject(x, invoice, data.reason)
  } catch (e) {
    return refusal(x, 'approve', e)
  }
  return back({ msg: x.__('رُفض السند'), type: 'warning' })
}
export async function cancel(x: Tx, request: LaravelRequest): Promise<Reply> {
  allow(x, 'INVOICE_APPROVE')
  const data = await request.validateSet(rules.cancel())
  const invoice = await find(x, 'supplier_invoices', 'SupplierInvoice', x.http.http.params.id)
  try {
    await Invoices.cancel(x, invoice, data.reason)
  } catch (e) {
    return refusal(x, 'approve', e)
  }
  return back({ msg: x.__('أُلغي السند وعُكس قيده'), type: 'warning' })
}

export async function pay(x: Tx, request: LaravelRequest): Promise<Reply> {
  allow(x, 'INVOICE_PAY')
  const invoice = await find(x, 'supplier_invoices', 'SupplierInvoice', x.http.http.params.id)
  const data = await request.validateSet(rules.pay())
  const ack = await ackFrom(request)
  const requestKey = phpTrim(data.request_key)
  const amount = round3(float(data.amount))
  const paidAt = parseDate(data.paid_at)
  const from = data.from as Payments.From
  const direct = await Mode.paysFromChosenAccount(x)
  const bank = direct ? ((await request.validateSet(rules.pay2())).bank_account_id ?? null) : null
  const print = direct
    ? Payments.fingerprint(x.bid, invoice.id, amount, paidAt, from, bank)
    : Payments.sha256([x.bid, invoice.id, Payments.milli(amount), paidAt.toFormat('yyyy-MM-dd'), from])
  const paid = () => back({ msg: x.__('سُجّل السداد'), type: 'success' })
  const again = () => (direct ? back({ msg: x.__('هذا السداد سُجّل من قبل — لم يُقيَّد ثانيةً.'), type: 'info' }) : paid())
  const no = (message: string): Reply => ({ back: true, errors: { amount: message }, input: false })
  const stale = x.__('حدّث الصفحة ثم أعد تسجيل السداد.')
  const written = await Payments.replayed(x, requestKey, print)
  if (written !== null) return written ? again() : no(stale)
  if (invoice.approval_status !== I.APPROVED) return no(x.__('لا يُسدَّد سندٌ لم يُعتمد — اعتمده أوّلًا.'))
  try {
    if (direct) return (await Payments.payInvoice(x, invoice, amount, paidAt, from, bank, requestKey, ack)).replayed ? again() : paid()
    if (amount - Invoices.outstanding(invoice) > 0.0005) return no(Payments.tooMuch(x, invoice).message)
    // الصيغةُ القديمة: من «الصندوق» أو «البنك» كما هما، وبلا صفٍّ في المعاملات
    const repeated = await x.tx(async () => {
      await lockShop(x)
      const locked = await Invoices.lockInvoice(x, invoice.id)
      await Payments.assertPayable(x, locked)
      const prior = await Payments.replayed(x, requestKey, print)
      if (prior === false) throw new Refused(stale)
      if (prior) return true
      // إلغاءٌ ثُبّت بين القراءة والقفل: لا يخرج مالٌ مقابل سندٍ ملغًى
      if (locked.approval_status !== I.APPROVED) throw new Refused(x.__('لا يُسدَّد سندٌ لم يُعتمد — اعتمده أوّلًا.'))
      if (amount - Invoices.outstanding(locked) > 0.0005) throw Payments.tooMuch(x, locked)
      await clearBill(deskOf(x), locked, ack)
      const memo = await x.scalar('select name from suppliers where id = $1', [invoice.supplier_id])
      const entry = await post(x, {
        bid: x.bid,
        description: x.__('سداد سند مورّد: ') + invoice.supplier_ref,
        lines: [
          { account: 'payable', debit: amount, memo },
          { account: from, credit: amount },
        ],
        date: paidAt,
        source: Payments.SOURCE,
        userId: x.user.id,
        from: { type: INVOICE, id: invoice.id, business_id: x.bid },
      })
      await Payments.stampKey(x, entry, requestKey, print)
      await Invoices.update(x, locked, { paid: round3(num(locked.paid) + amount) })
      await Invoices.syncStatus(x, locked)
      return false
    })
    if (repeated) return paid()
  } catch (e) {
    if (e instanceof OverlapRefused) return refusal(x, 'overlap', e)
    return no(runtimeMessage(x, e))
  }
  await x.log('updated', `سدّد ${float14(amount)} على السند ${invoice.supplier_ref}`, { id: invoice.id })
  return paid()
}

export async function reversePayment(x: Tx, request: LaravelRequest): Promise<Reply> {
  allow(x, 'INVOICE_PAY', 'JOURNAL_REVERSE')
  if (!(await Mode.canReversePayments(x))) throw new Abort(404)
  const data = await request.validateSet(rules.reversePayment())
  const invoice = await find(x, 'supplier_invoices', 'SupplierInvoice', x.http.http.params.id)
  try {
    await Payments.reversePayment(x, invoice, int(x.http.http.params.entry), data.reason)
  } catch (e) {
    return refusal(x, 'amount', e)
  }
  return back({ msg: x.__('عُكست الدفعة وعاد المبلغ إلى مصدره'), type: 'warning' })
}

export async function destroy(x: Tx): Promise<Reply> {
  allow(x, 'INVOICE_CREATE')
  const invoice = await find(x, 'supplier_invoices', 'SupplierInvoice', x.http.http.params.id)
  /** الأسئلةُ الثلاثة: قبل القفل ردًّا سريعًا، وتحته لأنّ اعتمادًا أو سدادًا قد يقع بينهما */
  const refusal = async (bill: Row): Promise<string | null> => {
    if (bill.approval_status === I.APPROVED) return 'سندٌ معتمَد لا يُحذف — أَلغِه فيُعكس قيدُه'
    if (num(bill.paid) > 0) return 'سُدّد من هذا السند — لا يُحذف بعد أن خرج مقابله مال'
    const posted = await x.one('select 1 from journal_entries where business_id = $1 and sourceable_type = $2 and sourceable_id = $3 limit 1', [x.bid, INVOICE, bill.id])
    return posted ? 'لهذا السند قيدٌ في الدفتر — لا يُمحى، ويبقى مقروءًا بتاريخه' : null
  }
  const why =
    (await refusal(invoice)) ??
    (await x.tx(async () => {
      await lockShop(x)
      const locked = await Invoices.lockInvoice(x, invoice.id)
      const late = await refusal(locked)
      if (late === null) await x.q('delete from supplier_invoices where id = $1', [locked.id])
      return late
    }))
  if (why !== null) return back({ msg: x.__(why), type: 'warning' })
  forgetFile(invoice.attachment)
  await x.log('deleted', `حذف السند: ${invoice.supplier_ref}`, { id: invoice.id })
  return back({ msg: x.__('حُذف السند'), type: 'warning' })
}

export async function billMode(x: Tx, request: LaravelRequest): Promise<Reply> {
  const data = await request.validateSet(modeRules.update())
  const mode = await Mode.setMode(x, data.mode ?? null)
  return back({
    msg: x.__(mode ? 'اختيرت طريقة سندات الموردين — تسري على السندات الجديدة وحدها.' : 'أُلغي الاختيار — وما اعتُمد يبقى كما اعتُمد.'),
    type: 'success',
  })
}
