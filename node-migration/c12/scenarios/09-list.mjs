// C12 — قائمةُ الشركات (نقلها T12): سيناريوهاتٌ تقتل طفراته العشر الباقية (c12/t12-mutants.mjs)
export default function (id) {
  const S = [], get = (q) => ({ method: 'GET', path: encodeURI('/super-admin/businesses' + q) }), add = (name, qs, before) => S.push({ name: `list/${name}`, as: 'super', t12ClearHistory: true, steps: [qs].flat().map(get), before })
  const L = id.shop_legacy, E = id.shop_expired, order = (n, shop, at, status, held) => `insert into orders (business_id, number, status, is_held, ordered_at, total, created_at, updated_at) values (${shop}, 'C12-L${n}', '${status}', ${held}, '${at}', 1, '2026-12-01', '2026-12-01')`
  add('بحثٌ ببريدِ موظّفٍ لا مالك', ['?q=clerk.c12', '?q=owner.c12'], [`update users set email = 'owner.c12@example.com' where business_id = ${L} and role = 'admin'`, `insert into users (name, email, password, role, business_id, status, created_at, updated_at) values ('موظّف', 'clerk.c12@example.com', 'x', 'sales', ${E}, 'نشط', '2026-12-01', '2026-12-01')`])
  add('بحثٌ فيه %', ['?q=C%12', '?q=C%legacy', '?q=%', '?q=%legacy%', '?q= %  '])
  add('مرشّحٌ قيمتُه صفر', ['?plan=0', '?status=0', '?type=0', '?sector=0', '?plan=0&status=نشط'])
  add('آخرُ بيعةٍ بلا معلّقةٍ ولا ملغاة', ['?q=legacy', '?q=expired'], [order(1, L, '2026-12-01 10:00:00', 'مكتمل', false), order(2, L, '2026-12-20 10:00:00', 'مكتمل', true), order(3, E, '2026-12-02 10:00:00', 'مكتمل', false), order(4, E, '2026-12-21 10:00:00', 'ملغي', false)])
  const self = (name, extra, vals) => `insert into businesses (name, type, status, registration_source, ends_at, created_at, updated_at${extra ? ', ' + extra : ''}) values ('${name}', 'كافيه', 'نشط', 'self_signup', ${vals})`
  add('المسجّلون ذاتيًّا: تجريبيٌّ ومنتهٍ مدفوعٌ ومشترك', [''], [self('ذاتيٌّ تجريبيّ', 'is_demo', `current_date + 9, '2026-12-22 10:00:00', '2026-12-22', true`), self('ذاتيٌّ دفع ثمّ انتهى', '', `current_date - 9, '2026-12-22 10:01:00', '2026-12-22'`), self('ذاتيٌّ مشترك', '', `current_date + 9, '2026-12-22 10:02:00', '2026-12-22'`), self('ذاتيٌّ يجرّب', '', `current_date + 9, '2026-12-22 10:03:00', '2026-12-22'`),
    `insert into invoices (business_id, number, amount, status, issued_at, created_at, updated_at) select id, 'C12-S' || id, 5, 'مدفوعة', '2026-12-02', '2026-12-02', '2026-12-02' from businesses where name in ('ذاتيٌّ دفع ثمّ انتهى', 'ذاتيٌّ مشترك')`])
  add('نوعٌ لا يحمله إلّا متجرٌ تجريبيّ', [''], [`insert into businesses (name, type, status, is_demo, created_at, updated_at) values ('تجريبيّ', 'نوعٌ للتجربة وحدها', 'نشط', true, '2026-12-01', '2026-12-01')`, `update businesses set type = 'نوعٌ حقيقيٌّ جديد' where id = ${L}`])
  return S
}
