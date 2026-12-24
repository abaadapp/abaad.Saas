/** C6 — ‎Quotations::convert‎: العرضُ يصير فاتورةً مسودّة مرّةً واحدة، تحت قفل صفّه */
import { stamp } from '../console/clock.js'
import { routeUrl } from '../settings/http.js'
import { create } from './create.js'
import { action, empty, filled, goTo, guarded, num, Refused } from './kit.js'
import { find, INVOICED, REJECTED } from './quotations.js'

export const convert = action((a) =>
  guarded(a.t, 'quotation', async () => {
    const { x, t } = a
    const { id } = await find(a)
    const invoice = await x.tx(async () => {
      const q = (await x.one('select * from quotations where id = $1 for update', [id]))!
      if (q.customer_invoice_id !== null || q.status === INVOICED) throw new Refused(t('حُوّل هذا العرض إلى فاتورة من قبل.'))
      if (q.status === REJECTED) throw new Refused(t('لا يُحوَّل عرضٌ مرفوض إلى فاتورة.'))
      const customer = await x.one('select * from customers where id = $1 and deleted_at is null', [q.customer_id])
      if (!customer) throw new Refused(t('عميلُ هذا العرض حُذف — لا تُكتب فاتورةٌ بلا جهة.'))
      const lines = (await x.q('select * from quotation_items where quotation_id = $1 order by sort_order, id', [id])).map((i) => ({
        product_id: i.product_id,
        description: filled(i.unit) && !i.description.includes(i.unit) ? `${i.description} (${i.unit})` : i.description,
        quantity: num(i.quantity), unit_price: num(i.unit_price), discount: num(i.discount), tax_rate: num(i.tax_rate),
      }))
      const made = await create(a, customer, { external_reference: q.number, attention_to: q.attention_to, notes: q.notes }, lines)
      if (!empty(q.project_id)) await x.update('customer_invoices', made, { project_id: q.project_id })
      await x.update('quotations', q, { status: INVOICED, customer_invoice_id: made.id, decided_at: q.decided_at ?? stamp() }, { decided_at: 'datetime' })
      await a.log('updated', `حوّل عرض السعر ${q.number} إلى فاتورة مسودّة`, id, 'quotation')
      return made
    })
    return goTo(routeUrl('admin.customerInvoices.show', { id: invoice.id }), t('كُتبت فاتورة مسودّة من عرض السعر — راجعها وأصدرها.'))
  })
)
