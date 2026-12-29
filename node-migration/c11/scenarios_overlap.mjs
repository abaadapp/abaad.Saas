// C11 — الثمنُ الواحد لا يُكتب مرّتين (SupplierBillOverlap): المصروفُ بعد السند من كلّ باب، والسندُ بعد المصروف في اعتماده وسداده وتسويته، والإقرارُ وسببُه وصلاحيّتُه.
// السنداتُ والمصروفاتُ هنا تُكتب باليد بمبالغَ تُختار، وما في البذرة من سنداتٍ يُبعَد إلى سنةٍ مضت فلا يدخل مجموعًا.
import { T } from './world.mjs'
const X = '/admin/expenses', FT = '/admin/finance/transactions', TILL = '/pos/movements', INV = '/admin/purchases/invoices', SET = '/admin/purchases/settlements'
const PURCHASES = 'مشتريات', ACK = { acknowledge_overlap: 1, overlap_reason: 'عمليّةٌ أخرى' }, YES = { acknowledge_overlap: '1' }
const APPROVED = 'معتمد', PENDING = 'بانتظار الاعتماد', JSON_ = { Accept: 'application/json' }
const text = (v) => (v === null || v === undefined ? 'null' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`)
const month = (day, n) => { const [y, m] = day.split('-').map(Number), at = y * 12 + m - 1 + n; return `${Math.floor(at / 12)}-${String((at % 12) + 1).padStart(2, '0')}` }
const last = (day, n, d) => `${month(day, n)}-${String(d).padStart(2, '0')}`

export default function overlap(id, { one, seq, set, mode, closed }) {
  const bills = (bid, sid) => {
    let n = 0
    return (amount, o = {}) => {
      const { ref = `OV-${++n}`, key = 990000 + bid * 100 + n, at = T.today, tax = 0, status = APPROVED, nature = null, type = null, paid = 0, settlement = null, branch = null, po = null } = o, total = (Number(amount) + Number(tax)).toFixed(3)
      return `insert into supplier_invoices (id, business_id, supplier_id, purchase_order_id, supplier_ref, issued_at, subtotal, tax, total, paid, status, approval_status, approved_at, purchase_nature, expense_type, settlement_id, branch_id, match_status, match_notes, created_at, updated_at) values (${key}, ${bid}, ${o.supplier ?? sid}, ${text(po)}, '${ref}', '${at}', ${amount}, ${tax}, ${total}, ${paid}, '${paid > 0 ? 'جزئي' : 'غير مدفوع'}', '${status}', ${status === APPROVED ? `'${at} 10:00:00'` : 'null'}, ${text(nature)}, ${text(type)}, ${text(settlement)}, ${text(branch)}, 'مطابق', '', '${at} 10:00:00', '${at} 10:00:00')`
    }
  }
  const spent = (key, bid, amount, o = {}) => `insert into expenses (id, business_id, type, amount, method, spent_at, status, reference, overlap_ack, payroll_key, deleted_at, created_at, updated_at) values (${key}, ${bid}, '${o.type ?? PURCHASES}', ${amount}, 'نقدي', ${text(o.at ?? T.today)}, '${o.status ?? 'مدفوع'}', ${text(o.ref === undefined ? 'EXP-9' + key : o.ref)}, ${text(o.ack ? JSON.stringify(o.ack) : null)}, ${text(o.payroll)}, ${o.gone ? `'${T.yesterday} 08:00:00'` : 'null'}, '${o.made ?? o.at ?? T.today} 09:00:00', '${T.today} 09:00:00')`
  const clean = (bid) => [`update supplier_invoices set issued_at = '2025-01-05' where business_id = ${bid}`, `update expenses set spent_at = '2025-01-05', created_at = '2025-01-05 09:00:00' where business_id = ${bid}`,
    `delete from expense_types where business_id = ${bid} and name = '${PURCHASES}'`, `insert into expense_types (business_id, name, account_key, created_at, updated_at) values (${bid}, '${PURCHASES}', 'direct_purchases', now(), now())`, // «مشتريات» بحسابها لا باسمها
    ...['كهرباء', 'إيجار'].map((t) => `insert into expense_types (business_id, name, created_at, updated_at) select ${bid}, '${t}', now(), now() where not exists (select 1 from expense_types where business_id = ${bid} and name = '${t}')`)]
  const A = bills(1, id.s1 ?? 0), key = (n) => 990100 + n, inv = (n, what) => `${INV}/${key(n)}/${what}`
  const start = (m, ...sql) => [...clean(1), ...mode(1, m), ...sql]
  const expense = (amount, o = {}) => ({ type: PURCHASES, description: 'شهر', amount, method: 'نقدي', ...o })
  const move = (amount, o = {}) => ({ kind: 'expense', amount, side: 'cash', expense_type: PURCHASES, description: 'حركة', ...o })
  const till = (amount, o = {}) => ({ kind: 'expense', amount, expense_type: PURCHASES, description: 'من الدرج', ...o })
  const pay = (amount, o = {}) => ({ amount, paid_at: T.today, from: 'cash', request_key: 'ov-1', ...o })
  const three = () => [A('10.500', { key: key(1) }), A('20', { key: key(2), tax: 1, supplier: id.s2 }), A('5.125', { key: key(3), nature: 'operating', type: 'كهرباء' })] // إجماليُّها 36.625، وصافيها 35.625
  const out = []
  const doors = (name, m, before, amount, o = {}) => {
    const { as = 'admin_a', more = {}, type = PURCHASES, at, says } = o
    out.push(one(`overlap/مصروف: ${name}`, as, X, { ...expense(amount, { type, ...(at ? { spent_at: at } : {}) }), ...more }, { before: start(m, ...before), says }))
    out.push(one(`overlap/حركة: ${name}`, as, FT, { ...move(amount, { expense_type: type, ...(at ? { occurred_at: at } : {}) }), ...more }, { before: start(m, ...before), says }))
    if (!at || at === T.today) out.push(one(`overlap/درج: ${name}`, as, TILL, { ...till(amount, { expense_type: type }), ...more }, { before: start(m, ...before), says }))
  }
  // ── المصروفُ بعد السند: كلُّ طريقةٍ، بلا إقرارٍ وبإقرارٍ بلا سببٍ وبإقرارٍ وسبب
  for (const m of [null, 'monthly', 'direct'])
    for (const [how, more] of [['بلا إقرار', {}], ['إقرارٌ بلا سبب', YES], ['إقرارٌ وسبب', ACK], ['سببٌ بلا إقرار', { overlap_reason: 'س' }], ['سببٌ فراغ', { ...YES, overlap_reason: '  ' }]])
      doors(`سندٌ بعينه (${m ?? 'لم يختر'}) ${how}`, m, three(), '10.5', { more })
  // ── أسبابُ المطابقة
  for (const [name, amount, o] of [['صافي سند', '20'], ['إجماليُّ سند', '21'], ['مجموعُ الشهر', '36.625'], ['صافي مجموع الشهر', '35.625'], ['مجموعٌ بنوعٍ آخر', '36.625', { type: 'إيجار' }], ['تشغيليٌّ بنوعه', '5.125', { type: 'كهرباء' }], ['تشغيليٌّ بنوعٍ آخر', '5.125', { type: 'إيجار' }], ['لا يتجاوز المجموع', '7'], ['لا يتجاوز بنوعٍ آخر', '7', { type: 'إيجار' }], ['أكبرُ من المجموع', '36.626'], ['يزيد نصفَ بيسة', '10.5004']])
    for (const m of [null, 'monthly']) for (const more of [{}, ACK]) doors(`${name}${m ? ' monthly' : ''}${more === ACK ? ' بإقرار' : ''}`, m, three(), amount, { ...o, more })
  const two = [A('4', { key: key(1), supplier: id.s1 }), A('6', { key: key(2), supplier: id.s1 }), A('9', { key: key(3), supplier: id.s2, nature: 'stock' }), A('1', { key: key(4), supplier: id.s2, nature: 'operating', type: 'كهرباء' })]
  doors('مجموعُ مورّدٍ واحد', 'direct', two, '10', { more: ACK }); doors('مجموعُ مورّدٍ آخر', 'direct', two, '10.000')
  doors('مجموعُ طبيعةٍ واحدة', 'monthly', [...two, A('3', { key: key(5), supplier: id.s3 ?? id.s1, nature: 'operating', type: 'ماء' })], '4', { more: ACK })
  // ── نوعُ المصروف: بحسابه، أو باسمه إن لم يُربط، أو لا يُعرف ما هو فيُنبَّه
  const typed = (name, account = null) => [`delete from expense_types where business_id = 1 and name = '${name}'`, `insert into expense_types (business_id, name, account_key, created_at, updated_at) values (1, '${name}', ${text(account)}, now(), now())`]
  for (const [name, account] of [['مشتريات الورد'], ['بضاعة'], ['فواتير الموردين'], ['دفعة لمورّد'], ['Flower PURCHASES'], ['Suppliers'], ['مشتريات مكتب', 'rent'], ['ورد', 'direct_purchases'], ['متفرّقات'], ['إيجار'], ['نثريّات', 'other_expenses'], ['مورِد']])
    for (const m of [null, 'monthly']) { doors(`نوعُه ${name}${account ? '←' + account : ''} ${m}`, m, [...three(), ...typed(name, account)], '10.5', { type: name }); doors(`نوعُه ${name}${account ? '←' + account : ''} ${m} بإقرار`, m, [...three(), ...typed(name, account)], '10.5', { type: name, more: YES }) }
  doors('بلا نوع', 'monthly', three(), '10.5', { type: '' }); doors('لا يُعرف في الشهر السابق، السابع', null, [A('10.5', { key: key(1), at: last(T.old, 0, 20) })], '10.5', { type: 'إيجار', at: last(T.old, 1, 7) }); doors('لا يُعرف في الشهر السابق، الثامن', null, [A('10.5', { key: key(1), at: last(T.old, 0, 20) }), ...typed('متفرّقات')], '10.5', { type: 'متفرّقات', at: last(T.old, 1, 8) })
  // ── الشهرُ الذي قبله: المجموعُ طوالَه، والمفردُ في أيّامه الأولى
  const before = (d) => [A('10.500', { key: key(1), at: last(T.old, 0, 20) }), A('4', { key: key(2), at: last(T.old, 0, d) })]
  for (const [name, amount, d] of [['مفردٌ في السابع', '10.5', 7], ['مفردٌ في الثامن', '10.5', 8], ['مجموعٌ في العشرين', '14.5', 20], ['لا يتجاوز', '3', 3]]) for (const more of [{}, ACK]) doors(`شهرٌ سبق، ${name}${more === ACK ? ' بإقرار' : ''}`, 'monthly', before(2), amount, { at: last(T.old, 1, d), more })
  doors('شهران سبقا', 'monthly', before(2), '14.5', { at: last(T.old, 2, 3) }); doors('السنةُ دارت', 'direct', [A('10.5', { key: key(1), at: '2025-12-31' })], '10.5', { at: '2026-01-01' })
  doors('آخرُ يومٍ في الشهر', null, [A('10.5', { key: key(1), at: '2026-02-28' })], '10.5', { at: '2026-02-01', more: ACK })
  // ── ما لا يُسأل عنه
  doors('سندٌ معلَّق', 'monthly', [A('10.5', { key: key(1), status: PENDING })], '10.5'); doors('سندٌ ملغًى', 'monthly', [A('10.5', { key: key(1), status: 'ملغاة' })], '10.5'); doors('سندُ الجار', 'monthly', [bills(2, id.s2b ?? 0)('10.5')], '10.5')
  out.push(one('overlap/حركةٌ ليست مصروفًا', 'admin_a', FT, { ...move('10.5'), kind: 'owner_withdrawal' }, { before: start('monthly', ...three()) }))
  // ── صورُ الردّ وصلاحيّتُه
  for (const m of [null, 'monthly']) for (const more of [{}, YES, ACK]) out.push(one(`overlap/JSON ${m} ${Object.keys(more).length}`, 'admin_a', X, { ...expense('10.5'), ...more }, { before: start(m, ...three()), headers: JSON_ }))
  for (const more of [{}, ACK]) for (const m of [null, 'direct']) {
    out.push(one(`overlap/بلا صلاحية التجاوز ${m} ${Object.keys(more).length}`, 'c11_spender', X, { ...expense('10.5'), ...more }, { before: start(m, ...three()) }))
    out.push(one(`overlap/كاشيرٌ في الدرج ${m} ${Object.keys(more).length}`, 'cashier_a', TILL, { ...till('10.5'), ...more }, { before: [...start(m, ...three()), "update users set permissions = '[\"pos\",\"pos.movement\"]' where email = 'cashier_a@poc.test'"] }))
    out.push(seq(`overlap/صاحبُ الحساب والكاشيرُ على الصندوق ${m} ${Object.keys(more).length}`, 'admin_a', [{ path: '/pos/cashier', body: { employee_id: 4 } }, { path: TILL, body: { ...till('10.5'), ...more } }], { before: start(m, ...three()) }))
  }
  out.push(one('overlap/إنجليزيّة', 'admin_a', X, expense('10.5'), { before: [...start('monthly', ...three()), "update users set locale = 'en' where id = 3"] }))
  for (const [k, more] of [['إقرارٌ باطل', { acknowledge_overlap: 'x' }], ['سببٌ طويل', { ...YES, overlap_reason: 'ا'.repeat(256) }], ['سببٌ مصفوفة', { ...YES, overlap_reason: ['x'] }]])
    out.push(one('overlap/' + k + ' مصروف', 'admin_a', X, { ...expense('10.5'), ...more }, { before: start('monthly', ...three()) }), one('overlap/' + k + ' حركة', 'admin_a', FT, { ...move('10.5'), ...more }, { before: start('monthly', ...three()) }), one('overlap/' + k + ' درج', 'admin_a', TILL, { ...till('10.5'), ...more }, { before: start('monthly', ...three()) }),
      one('overlap/' + k + ' اعتماد', 'admin_a', inv(1, 'approve'), more, { before: start(null, A('10.5', { key: key(1), status: PENDING })) }), one('overlap/' + k + ' سداد', 'admin_a', inv(1, 'pay'), { ...pay('5'), ...more }, { before: start(null, A('10.5', { key: key(1) })) }))
  out.push(one('overlap/ثلاثون سندًا', 'admin_a', X, { ...expense('30'), ...ACK }, { before: start('monthly', ...Array.from({ length: 30 }, (_, i) => A('1', { key: 991000 + i, ref: 'T-' + i }))) }), one('overlap/ثلاثون سندًا JSON', 'admin_a', X, expense('30'), { before: start('monthly', ...Array.from({ length: 30 }, (_, i) => A('1', { key: 991000 + i, ref: 'T-' + i }))), headers: JSON_ }))
  // ── المفتاح: المردودُ لا يُحرقه، والإقرارُ يُكتب به مرّةً
  for (const m of [null, 'monthly']) {
    const K = { request_key: 'overlap-key-1' }, U = { client_uuid: 'overlap-uuid-1' }, thrice = (path, b) => [{ path, body: b }, { path, body: { ...b, ...ACK } }, { path, body: { ...b, ...ACK } }]
    out.push(seq(`overlap/مفتاحُ المصروف ${m}`, 'admin_a', thrice(X, { ...expense('10.5'), ...K }), { before: start(m, ...three()) }), seq(`overlap/مفتاحُ الحركة ${m}`, 'admin_a', thrice(FT, { ...move('10.5'), ...U }), { before: start(m, ...three()) }), seq(`overlap/مفتاحُ الدرج ${m}`, 'admin_a', thrice(TILL, { ...till('10.5'), ...U }), { before: start(m, ...three()) }))
  }
  // ── سدادُ الآجل والاستعادة
  const E1 = 990501
  for (const m of [null, 'monthly']) for (const [k, more] of [['بلا إقرار', {}], ['بإقرار', ACK], ['بلا سبب', YES]]) out.push(one(`overlap/سدادُ آجل ${m} ${k}`, 'admin_a', `${X}/${E1}/paid`, more, { before: start(m, ...three(), spent(E1, 1, '10.5', { status: 'غير مدفوع' })) }))
  out.push(one('overlap/سدادُ آجلٍ أُقرّ عنه', 'admin_a', `${X}/${E1}/paid`, {}, { before: start('monthly', ...three(), spent(E1, 1, '10.5', { status: 'غير مدفوع', ack: { invoices: [key(1)], reason: 'single', by: 3, at: 'x', note: null } })) }), one('overlap/سدادُ آجلٍ بلا تاريخ', 'admin_a', `${X}/${E1}/paid`, {}, { before: [...start('monthly', ...three(), spent(E1, 1, '10.5', { status: 'غير مدفوع' })), `update expenses set spent_at = null where id = ${E1}`] }))
  for (const [k, m, ack] of [['يطابق', 'monthly', null], ['يطابق ولم يختر', null, null], ['أُقرّ عنه', 'monthly', { invoices: [key(1)], reason: 'single' }]])
    out.push(seq(`overlap/استعادةُ مصروفٍ ${k}`, 'admin_a', [{ path: X, body: expense('10.5') }, { path: `${X}/«new»/restore`, body: {} }].slice(1).map((s) => ({ ...s, path: `${X}/${E1}/restore` })), { before: start(m, ...three(), spent(E1, 1, '10.5', { gone: true, ack })) }))
  // ── السندُ بعد المصروف: اعتمادٌ، واعتمادٌ عند التسجيل، وسداد
  const drafts = (o = {}) => A('10.5', { key: key(1), status: PENDING, ...o })
  for (const m of [null, 'monthly', 'direct'])
    for (const [k, more] of [['بلا إقرار', {}], ['بلا سبب', YES], ['بإقرار', ACK]]) {
      const N = m ? { nature: 'direct_nonstock' } : {}
      out.push(one(`overlap/اعتماد ${m} ${k}`, 'admin_a', inv(1, 'approve'), more, { before: start(m, drafts(N), spent(E1, 1, '10.5')) }))
      out.push(one(`overlap/اعتمادٌ وسداد ${m} ${k}`, 'admin_a', inv(1, 'approve'), { pay_now: true, pay_from: 'cash', request_key: 'ov-a', ...more }, { before: start(m, drafts(N), spent(E1, 1, '10.5')) }))
      out.push(one(`overlap/تسجيلٌ واعتماد ${m} ${k}`, 'admin_a', INV, { supplier_id: id.s1, supplier_ref: 'OV-N', issued_at: T.today, subtotal: '10.5', approve_now: 1, ...(m ? { purchase_nature: 'direct_nonstock' } : {}), ...more }, { before: start(m, spent(E1, 1, '10.5')) }))
      out.push(one(`overlap/سداد ${m} ${k}`, 'admin_a', inv(1, 'pay'), { ...pay('3'), ...more }, { before: start(m, A('10.5', { key: key(1), ...N }), spent(E1, 1, '10.5')) }))
    }
  const covered = (name, m, sql, body = {}, path = inv(1, 'approve'), as = 'admin_a') => out.push(one('overlap/سندٌ غُطّي: ' + name, as, path, body, { before: start(m, ...sql) }))
  const DN = { nature: 'direct_nonstock' }
  covered('بلا صلاحية التجاوز', 'monthly', [drafts(DN), spent(E1, 1, '10.5')], ACK, inv(1, 'approve'), 'c11_approver'); covered('ينبَّه من لا يملكها', null, [drafts(), spent(E1, 1, '10.5')], ACK, inv(1, 'approve'), 'c11_approver'); covered('مسدِّدٌ بلا تجاوز', 'direct', [A('10.5', { key: key(1), ...DN }), spent(E1, 1, '10.5')], { ...pay('3'), ...ACK }, inv(1, 'pay'), 'c11_payer')
  covered('مجموعٌ يكتمل به', 'monthly', [A('4', { key: key(2), ...DN }), drafts(DN), spent(E1, 1, '14.5')], ACK); covered('مجموعٌ لا يكتمل', 'monthly', [A('4', { key: key(2), ...DN }), drafts(DN), spent(E1, 1, '15')])
  covered('مصروفان', 'monthly', [drafts(DN), spent(E1, 1, '10.5'), spent(E1 + 1, 1, '10.5', { ref: null })], ACK); covered('مصروفان بلا إقرار', null, [drafts(), spent(E1, 1, '10.5', { ref: null }), spent(E1 + 1, 1, '10.5')])
  covered('إقرارٌ مطابقٌ سبق', 'monthly', [A('4', { key: key(2), ...DN }), drafts(DN), spent(E1, 1, '14.5', { ack: { invoices: [key(2)], reason: 'sum', by: 3, at: 'x', note: 'n' } })], ACK); covered('إقرارٌ مطابقٌ يشمله', 'monthly', [drafts(DN), spent(E1, 1, '10.5', { ack: { invoices: [key(1)], reason: 'single' } })])
  covered('إقرارُ اشتباهٍ لا يُعفي', 'monthly', [drafts(DN), spent(E1, 1, '10.5', { ack: { invoices: [key(1), key(2)], reason: 'purchases_type' } })], ACK); covered('إقرارُ اشتباهٍ بلا جواب', null, [drafts(), spent(E1, 1, '10.5', { ack: { invoices: [key(1)], reason: 'purchases_type' } })])
  for (const [k, more] of [['بلا إقرار', {}], ['بإقرار', YES]]) covered('نوعٌ لا يُعرف ' + k, 'monthly', [drafts(DN), ...typed('متفرّقات'), spent(E1, 1, '10.5', { type: 'متفرّقات' })], more)
  covered('إقرارٌ عن نوعٍ لا يُعرف يشمله', 'monthly', [drafts(DN), ...typed('متفرّقات'), spent(E1, 1, '10.5', { type: 'متفرّقات', ack: { invoices: [key(1)], reason: 'unsorted' } })]); covered('باسمه وحده', 'monthly', [drafts(DN), ...typed('بضاعة'), spent(E1, 1, '10.5', { type: 'بضاعة' })], YES)
  covered('مصروفٌ محذوف', 'monthly', [drafts(DN), spent(E1, 1, '10.5', { gone: true })]); covered('راتب', 'monthly', [drafts(DN), spent(E1, 1, '10.5', { payroll: 'p-1' })]); covered('مصروفُ الجار', 'monthly', [drafts(DN), spent(E1, 2, '10.5')])
  covered('تشغيليٌّ بنوعه', 'monthly', [drafts({ nature: 'operating', type: 'كهرباء' }), spent(E1, 1, '10.5', { type: 'كهرباء' })], ACK); covered('تشغيليٌّ بنوعٍ آخر', 'monthly', [drafts({ nature: 'operating', type: 'كهرباء' }), spent(E1, 1, '10.5', { type: 'إيجار' })]); covered('اشتباهٌ لا يُسأل عنه', 'monthly', [drafts(DN), spent(E1, 1, '7')])
  const old = (o = {}) => drafts({ ...DN, at: last(T.old, 0, 20), ...o })
  for (const [k, d, n] of [['السابع', 7, 1], ['الثامن', 8, 1], ['قبله بشهر', 20, -1], ['بعده بشهرين', 3, 2]]) covered(`مصروفٌ بعده: ${k}`, 'monthly', [old(), spent(E1, 1, '10.5', { at: last(T.old, n, d) })])
  covered('آجلٌ سُدّد بعد أشهر', 'monthly', [old(), spent(E1, 1, '10.5', { at: T.today, made: last(T.old, 0, 21) })]); covered('آجلٌ سُدّد بعد أشهرٍ وكُتب في الثامن بعده', 'monthly', [old(), spent(E1, 1, '10.5', { at: T.today, made: last(T.old, 1, 8) })]); covered('آجلٌ سُدّد وكُتب في الثالث بعده', 'monthly', [old(), spent(E1, 1, '10.5', { at: T.today, made: last(T.old, 1, 3) })])
  // ── الطبيعةُ واجبةٌ لمن اختار طريقتَه
  for (const m of [null, 'monthly', 'direct']) { covered(`طبيعةٌ غابت عند الاعتماد ${m}`, m, [drafts()]); covered(`طبيعةٌ سُمّيت عند الاعتماد ${m}`, m, [drafts()], { purchase_nature: 'operating', expense_type: 'كهرباء' }); out.push(one(`overlap/طبيعةٌ غابت عند التسجيل ${m}`, 'admin_a', INV, { supplier_id: id.s1, supplier_ref: 'OV-N', issued_at: T.today, subtotal: '9' }, { before: start(m) })); out.push(one(`overlap/صفحةُ سندٍ معلَّق ${m}`, 'admin_a', `${INV}/${key(1)}`, undefined, { method: 'GET', xhr: false, before: start(m, drafts()) })) }
  covered('معتمدٌ يُعاد اعتمادُه بلا طبيعة', 'monthly', [A('10.5', { key: key(1) })])
  // ── سدادُ التسوية الشهريّة
  const settle = (name, sql, body) => out.push(one('overlap/تسوية: ' + name, 'admin_a', `${SET}/990701/pay`, { amount: '14.5', from: 'cash', request_key: 'ov-s', paid_at: T.today, ...body }, { before: start('monthly', `insert into supplier_settlements (id, business_id, month, sequence, status, created_at, updated_at) values (990701, 1, '${T.old.slice(0, 7)}', 1, 'معتمدة', now(), now())`, A('10.5', { key: key(1), at: T.old, settlement: 990701, ...DN }), A('4', { key: key(2), at: T.old, settlement: 990701, paid: 1, ...DN }), ...sql) }))
  for (const [k, more] of [['بلا إقرار', {}], ['بلا سبب', YES], ['بإقرار', ACK]]) { settle('إجماليُّها ' + k, [spent(E1, 1, '14.5', { at: last(T.old, 0, 25) })], { amount: '13.5', ...more }); settle('متبقّيها ' + k, [spent(E1, 1, '13.5', { at: last(T.old, 1, 25) })], { amount: '5', ...more }); settle('مدفوعُها ' + k, [spent(E1, 1, '1', { at: last(T.old, 0, 25) })], { amount: '5', ...more }) }
  settle('لا مصروف', [], { amount: '5' })
  for (const a of ['14.5', '13.5', '1']) doors('رقمُ تسويةٍ ' + a, 'monthly', [`insert into supplier_settlements (id, business_id, month, sequence, status, created_at, updated_at) values (990701, 1, '${T.old.slice(0, 7)}', 1, 'معتمدة', now(), now())`, A('14.5', { key: key(1), at: T.old, settlement: 990701, paid: 1, ...DN })], a, { at: last(T.old, 0, 26), more: ACK })
  // ── معًا: يدٌ تكتب المصروفَ وأخرى تعتمد السند أو تسدّده
  const both = (name, m, a, b, sql) => out.push(seq('overlap/معًا: ' + name, 'admin_a', [{ parallel: [{ as: 'admin_a', ...a }, { as: 'second:admin_a', ...b }] }], { held: 'select id from businesses where id = 1 for update', before: start(m, ...sql) }))
  both('مصروفٌ ثمّ اعتماد', 'monthly', { path: X, body: expense('10.5') }, { path: inv(1, 'approve'), body: {} }, [drafts(DN)]); both('اعتمادٌ ثمّ مصروف', 'monthly', { path: inv(1, 'approve'), body: {} }, { path: X, body: expense('10.5') }, [drafts(DN)]); both('اعتمادٌ ثمّ حركة', null, { path: inv(1, 'approve'), body: {} }, { path: FT, body: move('10.5') }, [drafts()])
  // ── سعودُ القائمة: لم يختر، ويُمنع
  const S = bills(5, id.s5 ?? 0), saud = [...clean(5), S('10.5', { key: 990801 })]
  for (const [k, more] of [['بلا إقرار', {}], ['بإقرار', ACK]]) out.push(one('overlap/سعود مصروف ' + k, 'admin_e', X, { ...expense('10.5'), ...more }, { before: saud }), one('overlap/سعود سداد ' + k, 'admin_e', `${INV}/990801/pay`, { ...pay('3'), ...more }, { before: [...saud, spent(E1, 5, '10.5')] }), one('overlap/سعود اعتماد ' + k, 'admin_e', `${INV}/990802/approve`, { pay_now: 1, pay_from: 'cash', request_key: 'q', ...more }, { before: [...saud, S('8', { key: 990802, status: PENDING }), spent(E1, 5, '8')] }))
  // ── شهرٌ مضى ما زال مفتوحًا: سدادُ سندٍ وقيدٌ يدويٌّ بتاريخه، ثمّ وهو مقفل
  for (const [k, sql] of [['مفتوح', []], ['مقفل', closed(1, last(T.old, 0, 28))]]) {
    for (const m of [null, 'direct', 'monthly']) out.push(one(`past/سدادٌ بتاريخ شهرٍ ${k} ${m}`, 'admin_a', inv(1, 'pay'), pay('3', { paid_at: last(T.old, 0, 25) }), { before: start(m, A('10.5', { key: key(1), at: last(T.old, 0, 20), ...(m ? DN : {}) }), ...[sql].flat()) }))
  }
  return out
}
