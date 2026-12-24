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
const FORMS = [['html', {}], ['json', { headers: { Accept: 'application/json' } }]]
export default ACTORS.flatMap((actor) => ROUTES.flatMap(([method, path, body]) => FORMS.map(([f, extra]) => ({
  name: `stockcount/${actor} ${method} ${path.replace('/admin/inventory/stock-count', '')||'/'} ${f}`, actor, steps: [{ method, path, referer: '/admin/inventory', ...(body ? { body } : {}), ...extra }],
}))))

