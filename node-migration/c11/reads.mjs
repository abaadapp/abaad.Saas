// C11 — قراءاتٌ تكفي لبلوغ كلّ فرعٍ في الشاشات (للطفرات): الصفحةُ نفسها بلا لقطةٍ ولا استعادة
import { T } from './world.mjs'
const e = encodeURIComponent
export function reads(id) {
  const P = '/admin/purchases', INV = P + '/invoices', R = '/admin/inventory/receipts', S = '/admin/suppliers'
  const page = (as, ...paths) => paths.map((path) => ({ name: `صفحة ${as} ${path}`, as, read: true, steps: [{ path, method: 'GET' }] }))
  const at = (base, ...keys) => keys.map((k) => `${base}/${id[k]}`)
  const X = '/admin/expenses'
  return [
    ...page('admin_a', X, ...['', '&per_page=100', '&per_page=3&page=2', `&q=${e('إيجار')}`, '&q=100%25', '&q=0', `&type=${e('كهرباء')}`, '&type=0', `&status=${e('غير مدفوع')}`, '&sort=amount&dir=asc', '&sort=due_date&per_page=100', '&sort=nope', '&tab[]=1'].map((s) => `${X}?period=all${s}`), X + '?month=' + T.prev5.slice(0, 7), X + '?period=previous_month', X + '?from=' + T.old),
    ...page('admin_b', X, X + '?period=all'), ...page('admin_e', X, X + '?period=all'), ...page('c11_spender', X + '?period=all&per_page=100'), ...page('c11_spendro', X + '?period=all&per_page=100'), ...page('c11_sheets', X + '?period=all&per_page=100'), ...page('accountant_a', X + '?period=all&per_page=100'),
    ...page('admin_a', P, P + '?period=all', P + '?period=all&supplier=' + id.s1, P + '?supplier=0', P + '?period=custom&from=' + T.old + '&to=' + T.week, P + '/orders', P + '/orders?range=today', P + '/orders?q=PO', P + '/create', P + '/create?from=reorder', INV, ...['q=F-10', 'q=100%25', 'q=0', `status=${e('مدفوع')}`, 'status=0', `approval=${e('معتمد')}`, `supplier=${id.s1}`, 'sort=total&dir=asc', 'sort=reference', 'per_page=2&page=2&q=F', 'per_page=0', 'per_page=abc', 'per_page=500', 'page=99', `state=${e('معتمد')}`].map((q) => `${INV}?${q}`),
      ...at(P, 'po_draft', 'po_open', 'po_part', 'po_done', 'po_reject', 'po_ahead'), ...at(INV, 'inv_wait', 'inv_done', 'inv_free', 'inv_no', 'inv_void', 'inv_ahead'), P + '/settlements', R, ...['q=GRN-000002', 'q=0', `status=${e('معتمد')}&sort=number&dir=asc`, 'status=0', 'per_page=2&page=2', `q=${e('الجبل')}`].map((q) => `${R}?${q}`), ...at(R, 'grn_part', 'grn_wait', 'grn_reject'), S, ...[`q=${e('الجبل')}`, 'sort=name&dir=asc', 'sort=name', 'sort=orders_count', 'sort=orders_count&dir=asc', 'page=2', 'page=0', 'range=year', 'q=0'].map((q) => `${S}?${q}`)),
    ...page('admin_b', P + '?period=all', P + '/orders', P + '/create', INV, ...['مسودة', 'معتمد', 'ضمن التسوية الشهرية', 'مستحق', 'مدفوع جزئيًا', 'مدفوع بالكامل', 'ملغى', 'مرفوض', 'غيره'].map((s) => `${INV}?state=${e(s)}`), INV + '?nature=stock', INV + '?nature=nope', INV + '?branch=3', INV + '?branch=x', ...at(INV, 'm1', 'm5', 'd1', 'd3', 'd4', 'd5'), P + '/settlements', ...at(P + '/settlements', 'set_prev', 'set_more', 'set_now'), ...at(P, 'po_d1', 'po_d2'), S),
    ...page('admin_e', INV, ...at(INV, 'e1', 'e2'), P + '/settlements'), ...page('c11_blind', P + '?period=all', P + '/orders', ...at(P, 'po_done'), INV, R), ...page('c11_buyer', INV, ...at(INV, 'inv_wait'), ...at(P, 'po_open')), ...page('c11_boss2', ...at(INV, 'd3'), INV, P + '/settlements'), ...page('cashier_b', P + '/settlements'),
    { name: 'صفحة JSON', as: 'admin_b', read: true, steps: [{ path: P + '/settlements', method: 'GET', headers: { Accept: 'application/json' } }] }, { name: 'صفحة JSON تسوية', as: 'admin_b', read: true, steps: [{ path: `${P}/settlements/${id.set_prev}`, method: 'GET', headers: { Accept: 'application/json' } }] },
    ...['stockProducts', 'billSettings'].flatMap((k) => ['admin_a', 'admin_b'].map((as) => ({ name: `صفحة جزئيّة ${k} ${as}`, as, read: true, steps: [{ path: INV, method: 'GET', headers: { 'X-Inertia-Partial-Component': 'Admin/Purchases/Invoices', 'X-Inertia-Partial-Data': k } }] }))),
  ]
}
