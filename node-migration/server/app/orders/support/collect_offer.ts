/** C8 — app/Support/CollectOnDelivery.php: متى يُعرض القبضُ عند التسليم، ولمن، وبكم. القبضُ نفسُه (collect) يكتب فاتورةً وسندًا وليس هنا */
import { C } from '../constants.js'
import { C as R } from '../../reports/constants.js'
import { fl, r3 } from '../../reports/php.js'
import { raw, sql, type Row } from '../../reports/sql.js'
import * as P from '../../settings/permissions.js'
import { all, scalar } from '../../settings/rows.js'
import { row, type Reading } from './ctx.js'
import { ISSUED, JOIN_COVER, OUTSTANDING_SQL } from './invoice_sql.js'
import type { PayState } from './payment_state.js'
import { restricted, worksAt } from './scope.js'

type Facts = { id: number; number: string; orders: number; status: string; due: number }
async function cover(r: Reading, o: Row): Promise<Facts | null> {
  const x = await row(
    r,
    sql`select customer_invoices.id, customer_invoices.number, customer_invoices.status, ${raw(OUTSTANDING_SQL)} as outstanding,
        (select count(*) from customer_invoice_orders l join orders mo on mo.id = l.order_id
          where l.customer_invoice_id = customer_invoices.id and mo.status <> ${R.STR.CANCELLED}) as orders
      from orders as o ${raw(JOIN_COVER)} where o.business_id = ${r.bid} and o.id = ${o.id}`
  )
  if (!x || x.id === null) return null
  return {
    id: x.id,
    number: String(x.number),
    orders: x.orders,
    status: x.status,
    due: r3(Math.max(0, fl(x.outstanding))),
  }
}
async function refusal(r: Reading, o: Row, invoice: Facts | null): Promise<string | null> {
  const c = r.http
  if (!P.may(c.user, 'customerPayment.create'))
    return c.t('تسجيل التحصيل يحتاج صلاحية «تسجيل تحصيل من عميل».')
  if (o.customer_id === null)
    return c.t('الطلب :n بلا عميل — لا تُصدر له فاتورةٌ ولا يُحصَّل عليه.', { n: o.number })
  const branch =
    o.branch_id ??
    (invoice &&
      (await scalar('select branch_id from customer_invoices where id = $1', [invoice.id])))
  if (branch !== null && (await restricted(c)) && !(await worksAt(c, Number(branch))))
    return c.t('هذا الطلب على فرعٍ لست مُسنَدًا إليه — لا يُقبض منك.')
  if (invoice === null)
    return P.may(c.user, 'customerInvoice.issue')
      ? null
      : c.t(
          'لا فاتورة لهذا الطلب بعد، وإصدارُها يحتاج صلاحية «إصدار فاتورة عميل» — اطلبها ممّن يملكها أو أصدرها من «الذمم».'
        )
  if (invoice.status !== ISSUED)
    return c.t('فاتورة هذا الطلب :n لم تُصدر بعد — أصدرها ثمّ حصّلها.', { n: invoice.number })
  return invoice.orders > 1
    ? c.t('هذا الطلب على الفاتورة :n مع طلباتٍ أخرى — حصّلها من صفحة الفاتورة.', {
        n: invoice.number,
      })
    : null
}
export async function offer(r: Reading, o: Row, pay: PayState | null) {
  if (o.status === R.STR.CANCELLED || o.payment_status !== 'غير مدفوع') return null
  const invoice = await cover(r, o)
  const due = invoice === null ? r3(fl(o.total)) : invoice.due
  if (pay?.state === C.REGISTER.PAID || due <= 0.0005) return null
  const why = await refusal(r, o, invoice)
  const may = P.may(r.http.user, 'customerPayment.create')
  return {
    may: why === null,
    refusal: why,
    due: may ? due : null,
    invoice: may ? (invoice?.number ?? null) : null,
    issues_invoice: invoice === null,
  }
}
export async function options(r: Reading) {
  const accounts = await all(
    'select * from bank_accounts where business_id = $1 and active = true order by is_primary desc, id',
    [r.bid]
  )
  return {
    methods: C.COLLECT.METHODS,
    bank_methods: C.COLLECT.BANK,
    cheque: C.COLLECT.CHEQUE,
    accounts: accounts.map((a) => ({
      id: Number(a.id),
      name:
        a.label ||
        (a.bank_name
          ? a.iban
            ? `${a.bank_name} ••${String(a.iban).slice(-4)}`
            : a.bank_name
          : a.account_name || r.http.t('حساب بنكي')),
      is_primary: Boolean(a.is_primary),
    })),
  }
}
