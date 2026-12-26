// «الجرد المعتمد» كما تُشحن: السياسة غير متاحة ⇒ الأبواب الستّة تردّ 404 بعد حرّاس المجموعة وصلاحيّة المسار — لكلّ ممثّل وصيغة (HTML وXHR وJSON). لا يُكتب شيء.
const ACTORS = ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'manual_a', 'manualempty_a', 'bound_a', 'admin_b', 'super', 'psales']
const ROUTES = [
  ['GET', '/admin/inventory/stock-count', null],
  ['POST', '/admin/inventory/stock-count', { branch_id: '1' }],
  ['POST', '/admin/inventory/stock-count/1/lines', { rows: { 1: { counted: '3' } } }],
  ['POST', '/admin/inventory/stock-count/empty', { note: 'ملاحظة' }],
  ['POST', '/admin/inventory/stock-count/1/approve', { note: 'ملاحظة' }],
  ['POST', '/admin/inventory/stock-count/1/void', {}],
]
const H = (Accept, more = {}) => ({ headers: { Accept, ...more }, xhr: false }), XHR = { 'X-Requested-With': 'XMLHttpRequest' }
const FORMS = [['html', {}], ['json', { headers: { Accept: 'application/json' } }], ['vnd+json', H('application/vnd.x+json;q=1, text/html')], ['ajax any', H('*/*', XHR)], ['ajax html', H('text/html', XHR)], ['any', H('*/*')], ['ajax *', H('*', XHR)], ['ajax pjax', H('*/*', { ...XHR, 'X-PJAX': 'true' })]]
export default ACTORS.flatMap((actor) => ROUTES.flatMap(([method, path, body]) => FORMS.map(([f, extra]) => ({
  name: `stockcount/${actor} ${method} ${path.replace('/admin/inventory/stock-count', '')||'/'} ${f}`, actor, steps: [{ method, path, referer: '/admin/inventory', ...(body ? { body } : {}), ...extra }],
}))))

