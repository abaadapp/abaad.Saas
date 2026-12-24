// C11 — قائمةُ صفحات القراءة وفاعليها: لـpages.mjs، ولطفرات الشاشات (mutate.mjs --pages)
import { T } from './world.mjs'
/** حيث البيانات: كلُّ الاستعلامات */
export const DEEP = ['admin_a', 'admin_b', 'admin_e', 'accountant_a', 'c11_buyer', 'c11_blind', 'c11_payer', 'c11_boss2', 'support:admin_a']
export const WIDE = ['super', 'psales', 'manager_a', 'inventory_a', 'sales_a', 'cashier_a', 'manual_a', 'manualempty_a', 'c11_hidden', 'c11_approver', 'c11_reverser', 'admin_c', 'admin_d', 'support:admin_c']
const enc = encodeURIComponent
/** من يقرأ المصروفات بصلاحيةٍ يدويّة: صفحاتُها وحدها */
export const SPEND = ['c11_spender', 'c11_spendro', 'c11_sheets']
const X = '/admin/expenses'
export const visits = (who, path) => !SPEND.includes(who) || path.startsWith(X)
export function pages(id, only = /./) {
  const plain = [X, X + '?period=all&per_page=100', '/admin/purchases', '/admin/purchases/orders', '/admin/purchases/create', '/admin/purchases/invoices', '/admin/purchases/settlements', '/admin/suppliers', '/admin/suppliers/import/preview',
    ...['po_draft', 'po_open', 'po_part', 'po_done', 'po_reject', 'po_ahead', 'po_d1', 'po_d2', 'po_e'].map((k) => `/admin/purchases/${id[k]}`),
    ...['inv_wait', 'inv_done', 'inv_free', 'inv_no', 'inv_void', 'inv_ahead', 'm1', 'm5', 'd1', 'd3', 'd4', 'd5', 'e1', 'e2'].map((k) => `/admin/purchases/invoices/${id[k]}`),
    ...['set_prev', 'set_more', 'set_now'].map((k) => `/admin/purchases/settlements/${id[k]}`),
    '/admin/inventory/receipts', ...['grn_part', 'grn_wait', 'grn_done', 'grn_reject', 'grn_ahead', 'grn_d2', 'grn_e'].map((k) => `/admin/inventory/receipts/${id[k]}`), '/admin/inventory/receipts/999999',
    '/admin/purchases/999999', '/admin/purchases/invoices/999999', '/admin/purchases/settlements/999999',
    `/admin/purchases/${id.po_open}/attachment`, `/admin/purchases/${id.po_draft}/attachment`, `/admin/purchases/${id.po_done}/receipt-file`, `/admin/purchases/invoices/${id.inv_wait}/attachment`, `/admin/inventory/receipts/${id.grn_part}/attachment`, '/admin/purchases/999999/attachment',
    ...['?expected_business_id=1', '?expected_business_id=2', '?expected_business_id=5', '', '?expected_business_id=x'].map((s) => '/admin/suppliers/export/xlsx' + s),
    ...['1', '2', '5', 'x', '0', ''].map((b) => `/admin/purchases/${id.po_open}/attachment?expected_business_id=${b}`)]
  const queries = [
    ...['month=all', 'month=' + T.prev5.slice(0, 7), 'month=' + T.old.slice(0, 7), 'month=nope', 'period=previous_month', 'period=year&year=2026', 'period=nope', 'period=month', 'range=today', 'range=year', 'from=' + T.old, 'from=' + T.old + '&to=' + T.today, 'period=custom&from=' + T.prev5 + '&to=' + T.today, `period=month_range&month_from=${T.old.slice(0, 7)}&month_to=${T.today.slice(0, 7)}`,
      ...[`q=${enc('إيجار')}`, 'q=100%25', 'q=EXP-', 'q=0', `type=${enc('كهرباء')}`, 'type=0', `status=${enc('غير مدفوع')}`, `status=${enc('مدفوع')}&type=${enc('رواتب')}`, 'tab=types', 'tab[]=1', 'sort=amount', 'sort=amount&dir=asc', 'sort=reference&dir=asc&per_page=100', 'sort=due_date&dir=asc&per_page=100', 'sort=type&per_page=100', 'sort=status&dir=asc&per_page=100', 'sort=spent_at', 'per_page=3&page=2', 'per_page=3&page=99', 'per_page=x'].map((s) => 'period=all&' + s)].map((s) => X + '?' + s),
    ...['period=all', 'period=month&month=' + T.old.slice(0, 7), 'range=year', 'range=today', 'month=all', 'month=' + T.today.slice(0, 7), 'period=custom&from=' + T.old + '&to=' + T.today, 'period=nope', 'supplier=' + id.s1, 'supplier=' + id.s2b, 'supplier=0', 'supplier=', 'period=all&supplier=' + id.s1, 'period=previous_month'].map((s) => '/admin/purchases?' + s),
    ...['period=all', 'range=week', 'range=today', 'period=year&year=2026', 'period=custom&from=2026-13-01', 'q=PO-000002', 'q=%25%25', 'period=previous_year'].map((s) => '/admin/purchases/orders?' + s),
    '/admin/purchases/create?from=reorder', '/admin/purchases/create?from=x',
    ...['q=F-10', 'q=100%25', `q=${enc('مزارع')}`, `q=${enc('جزئي')}`, `status=${enc('مدفوع')}`, `status=${enc('جزئي')}`, 'status=0', `approval=${enc('معتمد')}`, `approval=${enc('بانتظار الاعتماد')}`, `supplier=${id.s1}`, `supplier=${id.s2b}`, 'sort=total&dir=asc', 'sort=total', 'sort=reference&dir=asc', 'sort=issued_at', 'sort=nope', 'sort=status&dir=asc&per_page=100', 'per_page=2', 'per_page=2&page=2&q=F', 'per_page=2&page=3', 'per_page=0', 'per_page=abc', 'per_page=500', 'page=99', 'page=-1', 'page=1.5', 'per_page=2&a[]=1&a[]=2&z=&b=%20x', `nature=stock`, 'nature=operating', 'nature=nope', 'branch=3', 'branch=x', 'branch=0',
      ...['مسودة', 'معتمد', 'ضمن التسوية الشهرية', 'مستحق', 'مدفوع جزئيًا', 'مدفوع بالكامل', 'ملغى', 'مرفوض', 'غيره'].map((s) => 'state=' + enc(s))].map((s) => '/admin/purchases/invoices?' + s),
    ...['q=GRN-000002', 'q=PO-', `q=${enc('أمين')}`, `q=${enc('سعود')}`, `status=${enc('معتمد')}`, `status=${enc('مرفوض')}&sort=number&dir=asc`, 'sort=receiver', 'sort=date&dir=asc', 'sort=number&per_page=2&page=2', 'status=0'].map((s) => '/admin/inventory/receipts?' + s),
    ...['&q=' + enc('الجبل'), '&sort=orders_count', '&sort=name&dir=asc'].flatMap((s) => [1, 2, 5].map((b) => `/admin/suppliers/export/xlsx?expected_business_id=${b}${s}`)),
    ...[`q=${enc('الجبل')}`, 'q=9123', 'q=ahmed', 'sort=name&dir=asc', 'sort=name', 'sort=orders_count', 'sort=orders_count&dir=asc', 'sort=x', 'page=2', 'page=0', 'range=year', 'range=today', 'period=all', 'q=&sort='].map((s) => '/admin/suppliers?' + s),
  ]
  return { plain: plain.filter((p) => only.test(p)), queries: queries.filter((p) => only.test(p)) }
}
/** الصفحاتُ نفسها تعريفاتٍ لـrunner.mjs. و«super» جلستُه تُقسم على الجانبين في pages.mjs وحده */
export function everyPage(id) {
  const { plain, queries } = pages(id)
  return ['guest', ...DEEP, ...SPEND, ...WIDE.filter((a) => a !== 'super')].flatMap((as) => (DEEP.includes(as) || SPEND.includes(as) ? [...plain, ...queries] : plain).filter((p) => visits(as, p)).map((path) => ({ name: `${as} ${path}`, as: as === 'guest' ? null : as, read: true, steps: [{ path, method: 'GET', xhr: false }] })))
}
