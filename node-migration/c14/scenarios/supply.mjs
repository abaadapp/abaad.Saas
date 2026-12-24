// C14 — طلباتُ التزويد بين الفروع: الشاشتان بكلّ دور، والطلبُ والاعتمادُ (سندُ نقلٍ لكلّ فرعٍ مزوِّد) والرفضُ والإلغاء، وكلُّ منعٍ، والضغطتان
import { readFileSync } from 'node:fs'
const { ACTION_ROLES, SECTIONS } = JSON.parse(readFileSync(new URL('../../t4/data/constants.json', import.meta.url), 'utf8'))
const manager = [...new Set([...SECTIONS, ...Object.entries(ACTION_ROLES).filter(([, r]) => r.includes('manager')).map(([a]) => a)])]
const ALL = ['reports_advanced', 'custom_permissions', 'loyalty', 'whatsapp', 'website', 'marketing_tools', 'integrations', 'enterprise_transfers', 'enterprise_replenishment', 'enterprise_branch_analytics', 'enterprise_weekly_report', 'enterprise_alerts']

export default function ({ id, add, get, post, json, en }) {
  const U = '/admin/inventory/supply', at = (n, verb = '') => `${U}/${n}${verb && '/' + verb}`, when = "'2026-12-22 11:00:00'"
  const plan = (without = []) => `update plans set capabilities = '${JSON.stringify(ALL.filter((k) => !without.includes(k)))}'`
  /** طلبٌ مكتوب: ‎[صنف، مطلوب]‎ */
  const ask = (n, status, by, lines, o = {}) => { const m = { shop: 1, branch: id.b2, ...o }; return [
    `insert into branch_supply_requests (id, business_id, number, branch_id, branch_name, status, notes, requested_by, requested_by_name, decided_by, decided_by_name, decided_at, decision_reason, created_at, updated_at) values (${n}, ${m.shop}, 'SUP-${String(n).padStart(6, '0')}', ${m.branch}, 'فرعٌ طالب', '${status}', ${m.notes ? `'${m.notes}'` : 'null'}, ${by}, 'طالب ${by}', ${status === 'pending' ? 'null, null, null, null' : `3, 'معتمد', ${when}, 'سبب'`}, ${when}, ${when})`,
    ...lines.map(([p, qty], i) => `insert into branch_supply_request_lines (id, business_id, branch_supply_request_id, product_id, product_name, sku, requested_qty, created_at, updated_at) values (${n * 10 + i}, ${m.shop}, ${n}, ${p}, 'صنف ${i}', 'SKU-${i}', ${qty}, ${when}, ${when})`)] }
  const move = (n, supply, status) => `insert into branch_transfers (id, business_id, number, status, from_branch_id, to_branch_id, from_branch_name, to_branch_name, branch_supply_request_id, requested_by, created_at, updated_at) values (${n}, 1, 'TRF-00${n}', '${status}', ${id.b1}, ${id.b2}, 'من', 'إلى', ${supply}, 4, ${when}, ${when})`
  const two = [[id.rose, 5], [id.ribbon, 3]]
  const base = [plan(), "insert into branches (id, business_id, name, created_at, updated_at) values (9301, 1, 'فرعٌ ثالث', now(), now()), (9302, 1, 'فرعٌ محذوف', now(), now())", "update branches set deleted_at = now() where id = 9302",
    ...ask(9001, 'pending', 4, two, { notes: 'عاجل' }), ...ask(9002, 'pending', 3, two), ...ask(9003, 'approved', 4, two), ...ask(9004, 'approved', 4, two), ...ask(9005, 'approved', 4, two), ...ask(9006, 'rejected', 4, two), ...ask(9007, 'cancelled', 6, two),
    ...ask(9008, 'pending', 4, [[id.rose, 2], ['null', 4]], { branch: id.b1 }), ...ask(9009, 'pending', 4, [], { branch: 'null' }), ...ask(9010, 'pending', 1, [[id.other, 1]], { shop: 2, branch: 3 }),
    move(9101, 9003, 'received'), move(9102, 9003, 'cancelled'), move(9103, 9004, 'received'), move(9104, 9004, 'in_transit'),
    `insert into branch_operation_events (id, business_id, subject_type, subject_id, action, from_status, to_status, user_id, user_name, note, data, created_at) values (9201, 1, 'supply', 9003, 'requested', null, 'pending', 4, 'x', null, null, ${when}), (9202, 1, 'supply', 9003, 'approved', 'pending', 'approved', 3, 'y', 'نصّ', '{"transfers":["TRF-009101","TRF-009102"]}', ${when}), (9203, 1, 'transfer', 9003, 'x', null, null, 3, 'y', null, null, ${when})`,
    ...['branch_supply_requests', 'branch_transfers'].map((t) => `select setval(pg_get_serial_sequence('${t}', 'id'), 9500)`)]
  /** المديرُ بأفعالٍ زائدة أو ناقصة، ومسنَدًا إلى فروع */
  const role = (user, more = [], less = [], branches = []) => [...base, `update users set permissions = '${JSON.stringify([...manager.filter((a) => !less.includes(a)), ...more])}', permissions_known = '2027-01' where id = ${user}`, ...branches.map((b) => `insert into branch_user (user_id, branch_id, created_at, updated_at) values (${user}, ${b}, now(), now())`)]
  const approver = (...branches) => role(4, ['transfer.approve'], [], branches), M = (n, i) => n * 10 + i
  const give = (n, ...lines) => ({ supply: Object.fromEntries(lines.map(([source_branch_id, quantity], i) => [M(n, i), { source_branch_id, quantity }])) })
  const items = (...l) => l.map(([product_id, quantity]) => ({ product_id, quantity })), S = (name, as, steps, before = base, more = {}) => add('supply/' + name, as, steps, { before, ...more })
  const send = (body, more) => post(U, { branch_id: id.b2, ...body }, more), reason = { reason: ' لا حاجة إليه ' }

  // ── القراءة ──
  for (const who of ['admin_a', 'manager_a', 'inventory_a', 'accountant_a', 'cashier_a', 'admin_b']) S(`الشاشتان ${who}`, who, [get(U), get(at(9001)), get(at(9003))])
  S('الشاشتان بالإنجليزيّة', 'admin_a', [get(U), get(at(9004))], [...base, en])
  S('كلُّ حال', 'admin_a', [9002, 9003, 9004, 9005, 9006, 9007, 9008, 9009].map((n) => get(at(n))))
  S('المرشّحات', 'admin_a', ['status=approved', 'status=0', 'status[]=pending', `branch=${id.b1}`, 'branch=x', 'branch[]=1', 'branch=99999999999999999999', 'q=SUP-009003', 'q=%25', 'q=0', 'q=صنف 1', 'q=SKU-1', 'per_page=2', 'per_page=2&page=2&status=pending', 'per_page=500', 'per_page=-1', 'per_page=x', 'page=99', 'page=0', `q=صنف&status=pending&branch=${id.b2}&per_page=1&page=2`].map((s) => get(`${U}?${s}`)))
  S('أكثرُ من مئة طلب', 'admin_a', [get(`${U}?per_page=500`), get(`${U}?per_page=100&page=2`)], [plan(), `insert into branch_supply_requests (business_id, number, branch_name, status, created_at, updated_at) select 1, 'SUP-' || n, 'ف', 'pending', ${when}, ${when} from generate_series(100001, 100120) n`])
  S('ما ليس له', 'admin_a', [get(at(9010)), get(at(9999)), get(at('999999999999999999')), get(at('x')), post(at(9010, 'cancel'), reason, json), post(at(9999, 'approve'), give(9999, [id.b1, 1]), json)])
  S('مسنَدٌ إلى الفرع الطالب', 'manager_a', [get(U), get(at(9001)), get(at(9008)), get(at(9007)), get(at(9002))], role(4, [], [], [id.b2]))
  S('مسنَدٌ إلى فرعٍ آخر يرى طلبَه وحده', 'manager_a', [get(U), get(at(9001)), get(at(9002)), get(at(9007))], role(4, [], ['transfer.viewAll'], [9301]))
  S('إسنادُه إلى فرعٍ محذوف', 'manager_a', [get(U), get(at(9002)), get(at(9011))], [...role(4, [], ['transfer.viewAll'], [9302]), ...ask(9011, 'pending', 6, two, { branch: 9302 })])
  S('المعتمدُ يرى كلَّ فرع', 'manager_a', [get(U), get(at(9002))], role(4, ['transfer.approve'], ['transfer.viewAll'], [9301]))
  S('يرى الكلَّ بفعله', 'manager_a', [get(U), get(at(9002))], role(4, ['transfer.viewAll'], [], [9301]))
  const none = ['transfer.view', 'transfer.viewAll', 'transfer.create', 'transfer.approve', 'transfer.dispatch', 'transfer.receive', 'transfer.resolve', 'supply.create']
  S('بلا أيّ فعل', 'manager_a', [get(U, undefined, json), get(at(9001), undefined, json), send({ items: items([id.rose, 1]) }, json)], role(4, [], none))
  for (const [name, off] of [['التزويد', ['enterprise_replenishment']], ['النقل', ['enterprise_transfers']], ['الاثنين', ['enterprise_replenishment', 'enterprise_transfers']]])
    S(`باقةٌ بلا ${name}`, 'admin_a', [get(U), get(at(9001)), send({ items: items([id.rose, 1]) }), post(at(9001, 'approve'), give(9001, [id.b1, 1], [null, 0])), post(at(9001, 'reject'), reason)], [...base, plan(off)])
  S('باقةٌ بلا التزويد ولا سجلَّ له', 'admin_a', [get(U, undefined, json), send({ items: items([id.rose, 1]) }, json)], plan(['enterprise_replenishment']))
  // ── الطلب ──
  S('طلب', 'manager_a', [send({ items: items([id.rose, 4], [id.ribbon, 2]), notes: ' قبل العيد ' }), get(U)])
  S('أوّلُ طلبٍ للمتجر', 'admin_a', send({ items: items([id.rose, '4'], [id.rose, 3]), notes: '  ' }), plan())
  S('مفتاحٌ مكرّر', 'manager_a', [send({ items: items([id.rose, 4]), client_key: ' k1 ' }), send({ items: items([id.ribbon, 9]), client_key: 'k1' }), send({ items: items([id.rose, 1]), client_key: 'k2' })])
  S('ضغطتان متزامنتان بمفتاح', 'manager_a', { parallel: [send({ items: items([id.rose, 4]), client_key: 'k' }), send({ items: items([id.rose, 4]), client_key: 'k' })] }, base, { anyOrder: true })
  S('طلبان متزامنان', 'manager_a', { parallel: [send({ items: items([id.rose, 4]) }), send({ items: items([id.rose, 4]) })] }, base, { anyOrder: true, ignore: ['number'] })
  for (const [name, p] of [['خدمة', id.service], ['مركّب', id.bouquet], ['محذوف', id.dead], ['من متجرٍ آخر', id.other], ['رقمٌ فوق السعة', '9223372036854775807'], ['سالب', -1]]) S(`صنفٌ ${name}`, 'manager_a', send({ items: items([id.rose, 1], [p, 1]) }))
  S('فرعٌ ليس له', 'manager_a', [3, 9302, 0, '9223372036854775807'].map((branch_id) => send({ branch_id, items: items([id.rose, 1]) })))
  S('فرعٌ غير مسنَدٍ إليه', 'manager_a', [send({ items: items([id.rose, 1]) }), send({ branch_id: id.b1, items: items([id.rose, 1]) })], role(4, [], [], [id.b1]))
  S('مسنَدٌ إلى فرعٍ محذوف لا يطلب', 'manager_a', send({ items: items([id.rose, 1]) }), role(4, [], [], [9302]))
  S('بلا صلاحيّة الطلب', 'manager_a', send({ items: items([id.rose, 1]) }), role(4, [], ['supply.create']))
  S('بيانُ الخطأ', 'admin_a', [send({}, json), send({ branch_id: 'x', items: [{ product_id: 'x', quantity: 0 }, { quantity: 1000001 }], notes: 'x'.repeat(1001), client_key: 'k'.repeat(65) }, json), send({ items: 'x' }), send({ items: [] }), send({ items: items([id.service, 1]) }, json)], [...base, en])
  S('أكثرُ من مئتي سطر', 'admin_a', send({ items: Array.from({ length: 201 }, () => ({ product_id: id.rose, quantity: 1 })) }, json))
  // ── الاعتماد ──
  S('اعتمادٌ من فرعٍ واحد', 'admin_a', [post(at(9001, 'approve'), give(9001, [id.b1, 5], [id.b1, 1])), post(at(9001, 'approve'), give(9001, [id.b1, 5], [id.b1, 1])), get(at(9001)), get(U)])
  S('اعتمادٌ من فرعين', 'admin_a', [post(at(9001, 'approve'), give(9001, [9301, 2], [id.b1, 3])), get(at(9001))], [...base, en])
  S('اعتمادُ بعضه', 'admin_a', post(at(9001, 'approve'), { supply: { [M(9001, 0)]: { source_branch_id: String(id.b1), quantity: '3' }, [M(9001, 1)]: { source_branch_id: id.b1, quantity: 0 }, 77: { source_branch_id: id.b1, quantity: 9 } } }))
  S('سطرٌ لم يُذكر صفر', 'admin_a', post(at(9001, 'approve'), { supply: { [M(9001, 1)]: { source_branch_id: id.b1, quantity: 1 } } }))
  S('المالكُ يعتمد طلبَه', 'admin_a', [post(at(9002, 'approve'), give(9002, [id.b1, 1], [null, 0])), post(at(9002, 'approve'), { ...give(9002, [id.b1, 1], [null, 0]), self_approve: '1' })])
  S('صاحبُه غيرُ المالك لا يعتمده', 'manager_a', post(at(9001, 'approve'), { ...give(9001, [id.b1, 1], [null, 0]), self_approve: true }), approver())
  S('معتمدٌ مسنَدٌ إلى المزوِّد', 'manager_a', post(at(9002, 'approve'), give(9002, [id.b1, 1], [id.b1, 1])), approver(id.b1))
  S('معتمدٌ غيرُ مسنَدٍ إلى المزوِّد', 'manager_a', post(at(9002, 'approve'), give(9002, [id.b1, 1], [id.b1, 1])), approver(id.b2))
  S('بلا صلاحيّة المراجعة', 'manager_a', [post(at(9002, 'approve'), give(9002, [id.b1, 1])), post(at(9002, 'reject'), reason), post(at(9002, 'cancel'), reason)])
  for (const [name, ...lines] of [['أكثرُ من المطلوب', [id.b1, 6], [id.b1, 1]], ['كلُّه صفر', [id.b1, 0], [null, 0]], ['الفرعُ يزوّد نفسَه', [id.b1, 1], [id.b2, 1]], ['بلا فرعٍ مزوِّد', [id.b1, 1], [null, 1]], ['فرعٌ لمتجرٍ آخر', [3, 1], [id.b1, 1]], ['فرعٌ محذوف', [9302, 1], [id.b1, 1]], ['فرعٌ فوق السعة', ['9223372036854775807', 1], [id.b1, 1]]]) S(`اعتماد: ${name}`, 'admin_a', post(at(9001, 'approve'), give(9001, ...lines)))
  S('اعتماد: صنفٌ حُذف', 'admin_a', [post(at(9008, 'approve'), give(9008, [id.b2, 1], [id.b2, 1])), post(at(9008, 'approve'), give(9008, [id.b2, 1], [null, 0]))])
  S('اعتماد: صار صنفُه خدمةً', 'admin_a', post(at(9001, 'approve'), give(9001, [id.b1, 1], [id.b1, 1])), [...base, `update products set tracks_stock = false where id = ${id.ribbon}`])
  S('اعتماد: حُذف الفرعُ الطالب', 'admin_a', post(at(9009, 'approve'), { supply: { 1: { source_branch_id: id.b1, quantity: 1 } } }))
  S('اعتماد: الطالبُ محذوف', 'admin_a', post(at(9001, 'approve'), give(9001, [id.b1, 1], [null, 0])), [...base, 'update users set deleted_at = now() where id = 4'])
  S('اعتماد: بيانُ الخطأ', 'admin_a', [post(at(9001, 'approve'), {}, json), post(at(9001, 'approve'), { supply: { x: { source_branch_id: 'y', quantity: -1 } }, self_approve: 'ربّما' }, json), post(at(9001, 'approve'), { supply: { 5: {} } })])
  S('اعتمادان متزامنان', 'admin_a', { parallel: [post(at(9001, 'approve'), give(9001, [id.b1, 1], [null, 0])), post(at(9001, 'approve'), give(9001, [id.b1, 1], [null, 0]))] }, base, { anyOrder: true })
  S('اعتمادُ طلبين معًا', 'admin_a', { parallel: [post(at(9001, 'approve'), give(9001, [id.b1, 1], [null, 0])), post(at(9002, 'approve'), { ...give(9002, [id.b1, 1], [null, 0]), self_approve: true })] }, base, { anyOrder: true, ignore: ['number', 'notes', 'data'] })
  // ── الرفض والإلغاء ──
  S('رفض', 'admin_a', [post(at(9001, 'reject'), reason), post(at(9001, 'reject'), reason), post(at(9001, 'cancel'), reason), get(at(9001))])
  S('إلغاءُ صاحبه', 'manager_a', [post(at(9001, 'cancel'), reason), get(at(9001))])
  S('إلغاءُ المعتمد طلبَ غيره', 'manager_a', post(at(9002, 'cancel'), reason), approver())
  S('رفضُ المعتمد', 'manager_a', post(at(9002, 'reject'), reason), approver())
  S('السبب', 'admin_a', [post(at(9001, 'reject'), {}, json), post(at(9001, 'cancel'), { reason: 'ab' }), post(at(9001, 'cancel'), { reason: 'س'.repeat(501) }, json), post(at(9001, 'cancel'), { reason: 'س'.repeat(500) })], [...base, en])
  S('ما فات أوانُه', 'admin_a', [9003, 9006, 9007].flatMap((n) => [post(at(n, 'approve'), give(n, [id.b1, 1])), post(at(n, 'reject'), reason), post(at(n, 'cancel'), reason)]))
  S('جارُه', 'admin_b', [post(at(9001, 'reject'), reason, json), post(at(9001, 'cancel'), reason, json)])
}
