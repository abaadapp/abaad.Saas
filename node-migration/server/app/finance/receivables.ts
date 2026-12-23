/** C7 — ذممُ العملاء وكشفُهم وائتمانُهم: Admin\ReceivablesController */
import * as rules from '../core/validation/generated/admin_receivables_controller.js'
import { cachePrefix, num, type Row } from '../console/ctx.js'
import { now } from '../console/clock.js'
import { str } from '../core/validation/php.js'
import { Abort, type Reply } from '../settings/http.js'
import { CREDIT_OVERRIDE, INVOICE_ISSUE } from './constants.js'
import { carbon, query, toast, type F } from './core.js'
import * as R from './support/receivables.js'

export async function index(f: F): Promise<Reply> {
  const { x, bid } = f
  return {
    page: 'Admin/Finance/Receivables',
    props: {
      totals: await R.totals(x, bid),
      aging: await R.aging(x, bid),
      invoices: (await R.openInvoices(x, bid)).map((i) => ({
        id: i.id,
        number: i.number,
        customer: i.customer ?? '—',
        due_at: i.due_at,
        total: num(i.total),
        outstanding: i.outstanding,
        days_overdue: i.overdue,
        state: R.paymentState(i),
      })),
      reconciliation: await R.reconcile(x, bid),
    },
  }
}
/** ‎whereKey($customer)->firstOrFail()‎ */
async function customerOf(f: F): Promise<Row> {
  const c = await f.x.one('select * from customers where business_id = $1 and id = $2 and deleted_at is null limit 1', [f.bid, f.c.http.params.customer])
  if (!c) throw new Abort(404, 'No query results for model [App\\Models\\Customer].')
  return c
}
export async function statement(f: F): Promise<Reply> {
  const { x, bid } = f
  const c = await customerOf(f)
  const on = (key: string) => {
    const v = query(f, key)
    return v === null || v === '' ? null : carbon(v)
  }
  const from = on('from') ?? now().startOf('year')
  const to = on('to') ?? now().endOf('day')
  return {
    page: 'Admin/Finance/CustomerStatement',
    props: {
      customer: {
        id: c.id,
        name: c.name,
        type: c.customer_type,
        allow_credit_sales: Boolean(c.allow_credit_sales),
        monthly_billing: Boolean(c.monthly_billing),
        credit_limit: c.credit_limit === null ? null : num(c.credit_limit),
        payment_terms_days: c.payment_terms_days,
      },
      statement: await R.statement(x, bid, c.id, from, to),
      uninvoiced: (await R.uninvoicedOrders(x, bid, { customer: c.id })).map((o) => ({
        id: o.id,
        number: o.number,
        at: (o.ordered_at ?? o.created_at)?.slice(0, 10) ?? null,
        total: num(o.total),
      })),
      summary: {
        outstanding: await R.customerOutstanding(x, bid, c.id),
        credit: await R.credit(x, bid, c.id),
        headroom: await R.creditHeadroom(x, c),
      },
      range: { from: from.toFormat('yyyy-MM-dd'), to: to.toFormat('yyyy-MM-dd') },
      may: { credit: f.may(CREDIT_OVERRIDE), bill: f.may(INVOICE_ISSUE) },
    },
  }
}
export async function credit(f: F): Promise<Reply> {
  if (!f.may(CREDIT_OVERRIDE)) throw new Abort(403)
  const data = await f.r.validateSet(rules.credit())
  const c = await customerOf(f)
  await f.x.update('customers', c, data)
  // عدّادُ «أرقامٍ تحتاج مراجعة» يُمحى بكلّ حفظ (CustomerPhone::forget)
  await f.x.q('delete from cache where key = $1', [`${cachePrefix()}customer-phone-review-ids:${f.bid}`])
  const on = data.allow_credit_sales && data.allow_credit_sales !== '0'
  await f.x.log('updated', `عدّل إعدادات ائتمان «${c.name}»: ${on ? 'آجل مسموح' : 'آجل ممنوع'}، حدّ ${data.credit_limit === null || data.credit_limit === undefined ? '—' : str(data.credit_limit)}`, {
    subjectId: c.id,
    subjectType: 'customer',
  })
  return toast(f.t('حُفظت إعدادات الائتمان'))
}
