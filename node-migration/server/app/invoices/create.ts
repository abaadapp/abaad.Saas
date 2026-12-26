/** C6 — كتابةُ مسودّة فاتورة: ‎CustomerInvoices::create‎ و‎attributes‎ و‎writeItems‎ */
import { day, now } from '../console/clock.js'
import { phpJson } from '../t5/php.js'
import { dateOf, empty, NotPorted, num, plusDays, Refused, type Api, type Books, type Row } from './kit.js'
import { DRAFT } from './figures.js'
import { assertLinesBelong, compute, type Item, type Line, type Totals } from './lines.js'
import { lockShelves } from './stock.js'
import * as vat from './vat.js'

export const baseCurrency = async (x: Books, bid: number): Promise<string | null> => (await x.one('select code from currencies where business_id = $1 and is_base = true limit 1', [bid]))?.code ?? null

/** ‎CustomerInvoices::attributes‎ — لقطةُ العميل على الورقة، ولا رقمَ للمسودّة */
async function attributes(x: Books, bid: number, customer: Row, data: Row, totals: Totals): Promise<Row> {
  const terms = data.payment_terms_days ?? customer.payment_terms_days
  const issued = (data.issued_at ?? null) === null ? day(now()) : dateOf(data.issued_at)
  const or = (a: unknown, b: unknown) => (empty(a) ? b : a)
  return {
    business_id: bid, customer_id: customer.id, branch_id: data.branch_id ?? null, number: null, status: DRAFT, issued_at: issued,
    due_at: data.due_at ?? (terms === null ? null : plusDays(issued, Math.trunc(num(terms)))),
    payment_terms_days: terms, currency: await baseCurrency(x, bid),
    subtotal: totals.subtotal, discount_total: totals.discount, tax_total: totals.tax, total: totals.total,
    customer_name: or(customer.legal_name, customer.name), customer_tax_number: customer.tax_number, customer_cr: customer.commercial_registration,
    customer_address: or(customer.billing_address, customer.address),
    po_number: data.po_number ?? null, contract_number: data.contract_number ?? null, external_reference: data.external_reference ?? null,
    department: data.department ?? customer.department, cost_center: data.cost_center ?? null, attention_to: data.attention_to ?? customer.contact_person,
    notes: data.notes ?? null, internal_notes: data.internal_notes ?? null,
  }
}
/** ‎writeItems‎ — التابعُ يُربط ببند أصله الذي كُتب قبله */
export async function writeItems(x: Books, invoiceId: number, items: Item[]): Promise<void> {
  const written = new Map<unknown, number>()
  for (const { group, parent, ...item } of items) {
    const row = await x.insert('customer_invoice_items', {
      ...item, details: item.details === null ? null : phpJson(item.details), customer_invoice_id: invoiceId, parent_item_id: (parent ?? null) === null ? null : (written.get(parent) ?? null),
    })
    if ((group ?? null) !== null) written.set(group, row.id)
  }
}

export async function create(a: Api, customer: Row, data: Row, lines: Line[]): Promise<Row> {
  const { x, bid } = a
  if (customer.business_id !== bid) throw new Refused(x.__('هذا العميل ليس من عملاء متجرك.'))
  if (Math.trunc(num(data.redeem_points)) > 0) throw new NotPorted('CustomerInvoices::create بنقاط ولاء')
  await assertLinesBelong(x, bid, lines)
  return x.tx(async () => {
    // الرفُّ قبل المتجر كما يأخذه البيع (وسياسةُ invoice_stock غيرُ متاحة في السجلّ، فلا مكوّنات)
    await lockShelves(x, bid, lines.map((l) => l.product_id))
    const totals = compute(lines, await vat.rate(x, bid), await vat.inclusive(x, bid))
    const invoice = await x.insert('customer_invoices', { ...(await attributes(x, bid, customer, data, totals)), created_by: a.c.user.id, loyalty_points: 0, loyalty_discount: 0 })
    await writeItems(x, invoice.id, totals.items)
    await a.log('created', 'أنشأ مسودّة فاتورة عميل — ' + customer.name, invoice.id, 'customer_invoice')
    return invoice
  })
}
