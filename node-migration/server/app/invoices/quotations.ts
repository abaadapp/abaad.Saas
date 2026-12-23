/** C6 — عروضُ الأسعار: ‎App\Support\Quotations‎ و‎Admin\QuotationController‎ (التحويلُ إلى فاتورة في convert.ts) */
import * as rules from '../core/validation/generated/admin_quotation_controller.js'
import { day, now, stamp } from '../console/clock.js'
import { Abort, routeUrl } from '../settings/http.js'
import { action, any, binds, blank, dateOf, done, empty, goTo, guarded, integer, key, Missing, nextNumber, num, only, paginate, plusDays, Refused, round3, text, words, type Api, type Books, type Row } from './kit.js'
import { assertLinesBelong, compute, type Line } from './lines.js'
import * as vat from './vat.js'

export const DRAFT = 'مسودة', SENT = 'مُرسل', ACCEPTED = 'مقبول', REJECTED = 'مرفوض', EXPIRED = 'منتهي', INVOICED = 'مُفوتر'
const STATUSES = [DRAFT, SENT, ACCEPTED, REJECTED, INVOICED]
const VALIDITY = 15
const UNITS = ['حبة', 'لتر', 'كغ', 'طن', 'برميل', 'جالون', 'كيس', 'كرتون', 'عبوة', 'متر']
const CASTS = { issued_at: 'date', valid_until: 'date', decided_at: 'datetime' } as const

const isOpen = (q: Row): boolean => q.status === DRAFT || q.status === SENT
export const stateOf = (q: Row): string => (isOpen(q) && q.valid_until !== null && q.valid_until < day(now()) ? EXPIRED : q.status)

export async function find({ x, bid, c }: Api): Promise<Row> {
  const row = await x.one('select * from quotations where business_id = $1 and id = $2', [bid, key(c.http.params.id)])
  if (!row) throw new Missing('Quotation')
  return row
}
const itemsOf = (x: Books, id: number) => x.q('select * from quotation_items where quotation_id = $1 order by sort_order, id', [id])
const SELECT = 'q.*, c.name as customer_label, c.phone as customer_phone, p.id as project_ref, p.name as project_name, p.number as project_number'
const FROM = 'from quotations q left join customers c on c.id = q.customer_id and c.deleted_at is null left join projects p on p.id = q.project_id'
const row = (q: Row): Row => ({
  id: q.id, number: q.number, customer: q.customer_label ?? q.customer_name ?? '—', customer_id: q.customer_id,
  project: q.project_ref === null ? null : { id: q.project_ref, name: q.project_name },
  subject: q.subject, status: q.status, state: stateOf(q), issued_at: q.issued_at, valid_until: q.valid_until, total: num(q.total), invoice_id: q.customer_invoice_id,
})

export const index = action(async (a) => {
  const { x, bid, request } = a
  const asked = integer(request, 'per_page')
  const per = [20, 50, 100].includes(asked) ? asked : 20
  const today = day(now())
  const [p, values] = binds()
  let where = `where q.business_id = ${p(bid)}`
  for (const word of words(request)) where += ` and (${any(['q.number', 'q.customer_name', 'q.subject'], word, p)})`
  for (const column of ['customer_id', 'project_id']) if (request.filled(column)) where += ` and q.${column} = ${p(integer(request, column))}`
  const state = text(request, 'state')
  if (state === EXPIRED) where += ` and q.status in (${p(DRAFT)}, ${p(SENT)}) and q.valid_until < ${p(today)}`
  else if (state === DRAFT || state === SENT) where += ` and q.status = ${p(state)} and (q.valid_until is null or q.valid_until >= ${p(today)})`
  else if (STATUSES.includes(state)) where += ` and q.status = ${p(state)}`
  const { rows, meta } = await paginate(a, SELECT, `${FROM} ${where}`, 'q.id desc', values, per)
  const s = (await x.one(
    `select count(*) as count, count(*) filter (where open) as open_count, sum(total) filter (where open) as open_amount, sum(total) filter (where won) as won_amount,
            count(*) filter (where won) as won, count(*) filter (where won or status = $6) as decided
       from (select total, status, status in ($2, $3) and (valid_until is null or valid_until >= $7) as open, status in ($4, $5) as won from quotations where business_id = $1) q`,
    [bid, DRAFT, SENT, ACCEPTED, INVOICED, REJECTED, today]))!
  return {
    page: 'Admin/Quotations/Index',
    props: {
      quotations: rows.map(row), pagination: meta, filters: only(request, 'q', 'customer_id', 'project_id', 'state', 'per_page'),
      states: [DRAFT, SENT, ACCEPTED, INVOICED, REJECTED, EXPIRED],
      customers: await x.q('select id, name from customers where business_id = $1 and deleted_at is null order by name asc', [bid]),
      projects: await x.q('select id, name, number from projects where business_id = $1 order by id desc', [bid]),
      stats: {
        count: s.count, open_count: s.open_count, open_amount: round3(num(s.open_amount)), won_amount: round3(num(s.won_amount)),
        win_rate: s.decided > 0 ? Math.round((s.won / s.decided) * 100) : null,
      },
    },
  }
})

async function formProps({ x, bid }: Api, quotation: Row | null): Promise<Row> {
  const products = await x.q('select id, name, sku, price from products where business_id = $1 and active = true and deleted_at is null order by name asc limit 1000', [bid])
  return {
    quotation: quotation && {
      id: quotation.id, number: quotation.number, customer_id: quotation.customer_id, project_id: quotation.project_id, issued_at: quotation.issued_at, valid_until: quotation.valid_until,
      attention_to: quotation.attention_to, subject: quotation.subject, notes: quotation.notes, terms: quotation.terms,
      items: (await itemsOf(x, quotation.id)).map((i) => ({ product_id: i.product_id, description: i.description, quantity: num(i.quantity), unit: i.unit, unit_price: num(i.unit_price), discount: num(i.discount) })),
    },
    customers: await x.q('select id, name, contact_person from customers where business_id = $1 and deleted_at is null order by name asc', [bid]),
    projects: await x.q("select id, name, number, customer_id from projects where business_id = $1 and (status not in ('مكتمل', 'ملغى') or id = $2) order by id desc", [bid, quotation?.project_id ?? 0]),
    products: products.map((p) => ({ ...p, price: num(p.price) })),
    vat: { rate: await vat.rate(x, bid), inclusive: await vat.inclusive(x, bid) },
    validity: VALIDITY,
    units: UNITS,
  }
}
export const create = action(async (a) => ({
  page: 'Admin/Quotations/Form',
  props: { ...(await formProps(a, null)), preset: { customer_id: integer(a.request, 'customer_id') || null, project_id: integer(a.request, 'project_id') || null } },
}))
export const edit = action(async (a) => {
  const quotation = await find(a)
  if (!isOpen(quotation)) throw new Abort(403, a.t('لا يُعدَّل عرض سعرٍ بُتّ فيه.'))
  return { page: 'Admin/Quotations/Form', props: await formProps(a, quotation) }
})

/** ‎Quotations::save‎ — `quotation` null للجديد */
async function save(a: Api, quotation: Row | null, customer: Row, data: Row, given: Line[]): Promise<Row> {
  const { x, bid, log } = a
  if (quotation !== null && !isOpen(quotation)) throw new Refused(x.__('لا يُعدَّل عرض سعرٍ بُتّ فيه.'))
  if (!blank(data.project_id) && !(await x.one('select 1 from projects where business_id = $1 and id = $2', [bid, key(data.project_id)])))
    throw new Refused(x.__('هذا المشروع ليس من مشاريع متجرك.'))
  // العرضُ لا يحمل إضافةً ولا بندَ طلب، وما كمّيّتُه صفرٌ بعد التقريب يسقط
  const lines = given.map(({ addon_id: _addon, order_item_id: _item, tax_rate: _rate, ...line }): Line => line).filter((l) => round3(num(l.quantity ?? 0)) > 0)
  if (!lines.length) throw new Refused(x.__('أضف بندًا واحدًا على الأقل.'))
  await assertLinesBelong(x, bid, lines)
  const rateOf = await vat.rateForEach(x, bid)
  const ids = lines.map((l) => l.product_id).filter((id) => !empty(id)).map(key)
  const products = new Map((await x.q('select id, tax from products where business_id = $1 and id = any($2) and deleted_at is null', [bid, ids])).map((r) => [r.id, r]))
  for (const line of lines) if (products.has(key(line.product_id))) line.tax_rate = rateOf(products.get(key(line.product_id))!)
  const totals = compute(lines, await vat.rate(x, bid), await vat.inclusive(x, bid))
  return x.tx(async () => {
    const issued = (data.issued_at ?? null) === null ? day(now()) : dateOf(data.issued_at)
    const attributes = {
      customer_id: customer.id,
      project_id: blank(data.project_id) ? null : key(data.project_id),
      issued_at: issued,
      valid_until: empty(data.valid_until) ? plusDays(issued, VALIDITY) : dateOf(data.valid_until),
      subtotal: totals.subtotal, discount_total: totals.discount, tax_total: totals.tax, total: totals.total,
      customer_name: empty(customer.legal_name) ? customer.name : customer.legal_name,
      attention_to: data.attention_to ?? customer.contact_person,
      subject: data.subject ?? null,
      notes: data.notes ?? null,
      terms: data.terms ?? null,
    }
    let saved: Row
    if (quotation === null) {
      const number = await x.tx(() => nextNumber(x, bid, 'quotations', 'QT-'))
      const currency = (await x.one('select code from currencies where business_id = $1 and is_base = true limit 1', [bid]))?.code ?? null
      saved = await x.insert('quotations', { ...attributes, business_id: bid, number, status: DRAFT, currency, created_by: a.c.user.id })
    } else {
      saved = quotation
      await x.update('quotations', saved, attributes, CASTS)
      await x.q('delete from quotation_items where quotation_id = $1', [saved.id])
    }
    for (const [i, item] of totals.items.entries()) {
      const unit = String(lines[i].unit ?? '').trim()
      await x.insert('quotation_items', {
        quotation_id: saved.id, product_id: item.product_id, description: item.description !== '' ? item.description : x.__('بند'), quantity: item.quantity,
        unit: unit === '' ? null : [...unit].slice(0, 30).join(''), unit_price: item.unit_price, discount: item.discount, tax_rate: item.tax_rate, tax_amount: item.tax_amount,
        line_total: item.line_total, sort_order: item.sort_order,
      })
    }
    await log('created', `${quotation === null ? 'أنشأ عرض سعر ' : 'عدّل عرض السعر '}${saved.number} — ${customer.name}`, saved.id, 'quotation')
    return saved
  })
}
async function submitted(a: Api, quotation: Row | null, message: (saved: Row) => string) {
  const { items, ...data } = await a.request.validateSet(rules.validated({ bid: a.bid }))
  return guarded('items', async () => {
    const customer = await a.x.one('select * from customers where business_id = $1 and id = $2 and deleted_at is null', [a.bid, key(data.customer_id)])
    if (!customer) throw new Missing('Customer', data.customer_id)
    const saved = await save(a, quotation, customer, data, Object.values(items as Line[]))
    return goTo(routeUrl('admin.quotations.show', { id: saved.id }), message(saved))
  })
}
export const store = action((a) => submitted(a, null, (q) => a.t('حُفظ عرض السعر :n', { n: q.number })))
export const update = action(async (a) => submitted(a, await find(a), () => a.t('حُفظت تعديلات عرض السعر')))

export const show = action(async (a) => {
  const { x } = a
  const { id } = await find(a)
  const q = (await x.one(`select ${SELECT} ${FROM} where q.id = $1`, [id]))!
  const invoice = q.customer_invoice_id === null ? null : await x.one('select id, number, status from customer_invoices where id = $1', [q.customer_invoice_id])
  return {
    page: 'Admin/Quotations/Show',
    props: {
      quotation: {
        ...row(q), attention_to: q.attention_to, notes: q.notes, terms: q.terms, subtotal: num(q.subtotal), discount_total: num(q.discount_total), tax_total: num(q.tax_total),
        open: isOpen(q), decided_at: q.decided_at?.slice(0, 16) ?? null, customer_phone: q.customer_phone, invoice,
        items: (await itemsOf(x, id)).map((i) => ({
          id: i.id, description: i.description, quantity: num(i.quantity), unit: i.unit, unit_price: num(i.unit_price), discount: num(i.discount),
          tax_rate: num(i.tax_rate), tax_amount: num(i.tax_amount), line_total: num(i.line_total),
        })),
      },
    },
  }
})

/** من أيّ حالٍ يُنقل العرضُ إلى كلّ حال */
const MOVES: Record<string, string[]> = { [SENT]: [DRAFT], [ACCEPTED]: [DRAFT, SENT], [REJECTED]: [DRAFT, SENT], [DRAFT]: [REJECTED] }
export const status = action(async (a) => {
  const { x, t } = a
  const { status: to } = await a.request.validateSet(rules.status())
  return guarded('quotation', async () => {
    const q = await find(a)
    if (!MOVES[to].includes(q.status)) throw new Refused(t('لا يُنقل عرض السعر من «:from» إلى «:to».', { from: t(q.status), to: t(to) }))
    await x.update('quotations', q, { status: to, decided_at: to === ACCEPTED || to === REJECTED ? stamp() : null }, CASTS)
    await a.log('status', `عرض السعر ${q.number}: ${to}`, q.id, 'quotation')
    return done(t('عرض السعر: :s', { s: t(to) }))
  })
})
export const destroy = action((a) =>
  guarded('quotation', async () => {
    const q = await find(a)
    if (q.status !== DRAFT) throw new Refused(a.t('لا يُحذف إلا عرضٌ مسودّة — ما أُرسل يُرفض ولا يُحذف.'))
    await a.log('deleted', 'حذف مسودّة عرض السعر ' + q.number, q.id, 'quotation')
    await a.x.q('delete from quotations where id = $1', [q.id])
    return goTo(routeUrl('admin.quotations.index'), a.t('حُذفت مسودّة عرض السعر'))
  })
)
