// سيناريوهات تصريحيّة تعيد التعبير عن حالاتٍ كُتبت يدويًّا في T2 وT3 وT5B — لإثبات أنّ المشغّل العامّ يعطي الحكم نفسه (الحكم نفسه على المشغّلين؛ طفرات في auto/scenarios/_mutants.mjs).
export default [
  { name: 'expense/نقدي-12.345', actor: 'admin_a', steps: [{ method: 'POST', path: '/admin/expenses', referer: '/admin/expenses', body: { type: 'إيجار', description: 'شهر ديسمبر', amount: '12.345', method: 'نقدي', spent_at: '2026-12-10' } }] },
  { name: 'expense/نصف-بيسة-0.0005', actor: 'admin_a', steps: [{ method: 'POST', path: '/admin/expenses', referer: '/admin/expenses', body: { type: 'تسويق', amount: '0.0005', spent_at: '2026-12-10' } }] },
  { name: 'expense/مرفوض-مبلغ-نصّي', actor: 'admin_a', steps: [{ method: 'POST', path: '/admin/expenses', referer: '/admin/expenses', body: { type: 'إيجار', amount: 'abc', spent_at: '2026-12-12' } }] },
  { name: 'expense/تزامن-خمسة-طلبات', actor: 'admin_a', steps: [{ parallel: [1, 2, 3, 4, 5].map((i) => ({ method: 'POST', path: '/admin/expenses', referer: '/admin/expenses', body: { type: 'إيجار', amount: `${i}.125`, spent_at: '2026-12-10' } })) }] },
  {
    name: 'pos/بيعة-نقديّة-صنفان', actor: 'cashier_a',
    vars: { rose: "select id from products where sku='T3-ROSE' and business_id=1", baisa: "select id from products where sku='T3-BAISA' and business_id=1" },
    steps: [{ method: 'POST', path: '/pos/checkout', referer: '/pos', xhr: false, headers: { Accept: 'application/json' }, body: { items: [{ id: '{{rose}}', name: 'x', qty: 2 }, { id: '{{baisa}}', name: 'x', qty: 3 }], payment_method: 'نقدي' } }],
  },
  {
    name: 'stock/تعديل-تلف-2', actor: 'admin_a',
    vars: { branch: 'select id from branches where business_id=1 and deleted_at is null order by id limit 1', product: "select id from products where sku='T3-ROSE' and business_id=1" },
    normalise: { mask: [{ table: 'expenses', column: 'reference', regex: '^(SHR-\\d{14}-)\\d+$', replace: '$1«rand»', reason: 'مرجع قيد التعديل = SHR-<طابع>-<عشوائيّ 3 خانات>: لاحقة rand() تختلف بين التشغيلين حتمًا (كما تفعل t5b)' }] },
    steps: [{ method: 'POST', path: '/admin/inventory/adjustments', referer: '/admin/inventory/adjustments', body: { branch_id: '{{branch}}', product_id: '{{product}}', quantity_delta: -2, reason: 'تلف', adjusted_at: '2026-12-10' } }],
  },
]
