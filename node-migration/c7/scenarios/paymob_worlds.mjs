// C7 — أين مالُ المدفوعة في الدفتر، وما تبدّل منذ حُجزت: مدفوعاتٌ تُجهَّز على الجانبين بقيودها، كلُّ واحدةٍ لفرعٍ أو لحدٍّ من classify وstaleItems وsettle
const lit = (v) => (v === null ? 'null' : typeof v === 'string' && v.startsWith('@') ? v.slice(1) : typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : String(v))
const ins = (table, ...rows) => rows.map((o) => `insert into ${table} (${Object.keys(o).join(', ')}) values (${Object.values(o).map(lit).join(', ')})`)
const PAID = '2026-12-15 09:00:00', OLD = '2026-12-16 10:00:00', acc = (key) => `@(select id from accounts where business_id = 1 and system_key = '${key}')`, leaf = (b) => `@(select account_id from bank_accounts where id = ${b})`
const ORDER = 'App\\Models\\Order', TRANSACTION = 'App\\Models\\Transaction', PAYMENT = 'App\\Models\\CustomerPayment', dates = (at) => ({ created_at: at, updated_at: at })
/** قيدٌ متوازن: كلُّ سطرٍ [حساب، مدين، دائن] */
const entry = (id, type, source_id, source, lines, o = {}) => [...ins('journal_entries', { id, business_id: 1, number: `W-J${id}`, entry_date: '2026-12-15', description: 'ق', posted: true, source, sourceable_type: type, sourceable_id: source_id, reversed_at: null, reverses_id: null, ...dates(OLD), ...o }), ...ins('journal_lines', ...lines.map(([account_id, debit, credit]) => ({ journal_entry_id: id, account_id, debit, credit, ...dates(OLD) })))]
const sale = (n, amount, into = [[acc('paymob_clearing'), amount]], o) => entry(20000 + n * 10, ORDER, 2000 + n, 'مبيعات', [...into.map(([a, v]) => [a, v, 0]), [acc('sales'), 0, amount]], o)
/** دفعُ موقعٍ بطلبه وقيده */
const intent = (n, amount, { order = {}, pay = {}, entries = sale(n, amount) } = {}) => [
  ...ins('orders', { id: 2000 + n, business_id: 1, number: `W-${n}`, customer_id: null, branch_id: 1, status: 'مكتمل', payment_status: 'مدفوع', payment_method: 'بطاقة', channel: 'website', subtotal: amount, total: amount, is_held: false, balance_due: 0, ordered_at: PAID, ...dates(OLD), ...order }),
  ...ins('store_payment_intents', { id: 2000 + n, business_id: 1, reference: `W-I${n}`, payload: '[]', amount, status: 'paid', order_id: 2000 + n, paid_at: PAID, ...dates(OLD), ...pay }), ...entries]
const refund = (n, amount, o = {}, e = {}) => [...ins('transactions', { id: 20000 + n, business_id: 1, reference: `W-R${n}`, kind: 'order_refund', type: 'مصروف', method: 'بطاقة', amount, order_id: 2000 + n, occurred_at: PAID, deleted_at: null, ...dates(OLD), ...o }), ...(e === null ? [] : entry(20001 + n * 10, TRANSACTION, 20000 + n, 'مردود', [[acc('sales_returns'), amount, 0], [acc(e.from ?? 'paymob_clearing'), 0, amount]], e.o))]
/** رابطُ دفعٍ بتحصيله وقيده */
const link = (n, amount, { key = {}, pay = {}, e = {} } = {}) => [
  ...ins('customer_payments', { id: 3000 + n, business_id: 1, customer_id: 2, number: `W-P${n}`, amount, method: 'Paymob', occurred_at: '2026-12-15', cancelled_at: null, ...dates(OLD), ...pay }), ...entry(30000 + n, PAYMENT, 3000 + n, 'تحصيل عميل', [[acc('paymob_clearing'), amount, 0], [acc('receivable'), 0, amount]], e),
  ...ins('customer_payment_links', { id: 3000 + n, business_id: 1, customer_id: 2, reference: `W-L${n}`, amount, currency: 'OMR', status: 'paid', is_live: true, paid_at: PAID, customer_payment_id: 3000 + n, ...dates(OLD), ...key })]
const settlement = (o) => ins('paymob_settlements', { id: 901, business_id: 1, bank_account_id: 1, gross: 0, fee: 1, net: 9, settled_on: '2026-12-18', status: 'draft', created_by: 3, ...dates('2026-12-20 10:00:05'), ...o })
const item = (type, id, amount, o = {}) => ins('paymob_settlement_items', { business_id: 1, paymob_settlement_id: 901, [type === 'intent' ? 'store_payment_intent_id' : 'customer_payment_link_id']: id, source: `${type}:${id}`, amount, booked: 'clearing', account_id: acc('paymob_clearing'), reason: 'قديم', ...dates('2026-12-20 10:00:05'), ...o })
// ما في البذور يُزاح: مدفوعاتُها وتحويلُها القديم
const none = ['delete from paymob_settlement_items', 'delete from paymob_settlements', 'delete from customer_payment_links', 'delete from store_payment_intents']
const P = '/admin/finance/paymob-settlements', SCREEN = '/admin/finance/payment-links', api = { xhr: false, headers: { Accept: 'application/json' } }
const step = (method, path, body, o = {}) => ({ method, path, body, referer: SCREEN, ...o }), screen = step('GET', SCREEN)
const settle = (items, fee, net, more = {}) => step('POST', P, { items, fee, net, settled_on: '2026-12-18', ...more }), post = (path, body = {}, o) => step('POST', path, body, o)
const S = (name, prep, ...steps) => ({ name: 'paymob/عالَم/' + name, actor: 'admin_a', prep: [...none, ...prep.flat(Infinity)], steps })

// ── كلُّ فرعٍ في «أين مالُها؟»
const where = [
  intent(1, 10), [intent(2, 10), refund(2, 4)], [intent(3, 10), refund(3, 4, { method: 'نقدي' }, { from: 'cash' })], [intent(4, 10), refund(4, 4, { deleted_at: OLD }, null)], [intent(5, 10), refund(5, 10)], [intent(6, 10), refund(6, 4, { kind: 'expense' }, null)],
  intent(7, 10, { entries: sale(7, 10, [[leaf(1), 10]]) }), intent(8, 10, { entries: sale(8, 10, [[leaf(1), 6], [acc('cash'), 4]]) }), intent(9, 10, { entries: sale(9, 10, [[acc('cash'), 10]]) }), intent(10, 10, { entries: sale(10, 8, [[leaf(1), 8]]) }), intent(11, 10, { entries: sale(11, 10, [[leaf(1), 10]], { reversed_at: OLD }) }),
  intent(12, 10, { entries: [...sale(12, 10, [[leaf(1), 10]]), ...entry(20125, ORDER, 2012, 'مبيعات', [[leaf(2), 10, 0], [acc('sales'), 0, 10]])] }), intent(13, 10, { entries: [] }), intent(14, 10, { entries: sale(14, 10, undefined, { posted: false }) }), intent(15, 10, { entries: sale(15, 10, [[leaf(1), 10]], { posted: false }) }),
  [intent(16, 10, { entries: sale(16, 10, [[leaf(1), 10]]) }), refund(16, 2, {}, { from: 'cash' })], intent(17, 10, { entries: sale(17, 10, [[leaf(1), 10]], { source: 'تكلفة' }) }), intent(18, 10, { entries: sale(18, 10, [[leaf(2), 10]]) }), intent(19, 10, { entries: [...sale(19, 10, [[leaf(1), 10]]), ...ins('journal_lines', { journal_entry_id: 20190, account_id: acc('cash'), debit: 0, credit: 0, ...dates(OLD) })] }),
  link(1, 7), link(2, 7, { pay: { amount: 6 } }), link(3, 7, { pay: { cancelled_at: OLD } }), link(4, 7, { key: { customer_payment_id: null } }), link(5, 7, { key: { is_live: false } }),
]
// ── ما تبدّل منذ فُتحت المسوّدة: ‎10:00:00‎ حدُّ «منذ» (قبل فتحها بخمس ثوانٍ)، وقبله بثانية لا يُعاد تصنيفُه. مبلغُ البند خطأٌ عمدًا فيُرى من أُعيد
const T = '2026-12-20 10:00:00', B = '2026-12-20 09:59:59'
const touched = [
  ...[B, T].flatMap((t, k) => [
    intent(21 + k, 10, { pay: { updated_at: t } }), intent(23 + k, 10, { order: { updated_at: t } }), [intent(25 + k, 10), refund(25 + k, 1, dates(t))], [intent(27 + k, 10), refund(27 + k, 1, { updated_at: t })], [intent(29 + k, 10), refund(29 + k, 1, { deleted_at: t }, null)],
    intent(31 + k, 10, { entries: sale(31 + k, 10, undefined, dates(t)) }), intent(33 + k, 10, { entries: sale(33 + k, 10, undefined, { reversed_at: t }) }), [intent(35 + k, 10), refund(35 + k, 1, {}, { o: dates(t) })], [intent(37 + k, 10), refund(37 + k, 1, {}, { o: { reversed_at: t } })],
    link(11 + k, 7, { key: { updated_at: t } }), link(13 + k, 7, { pay: { updated_at: t } }), link(15 + k, 7, { e: dates(t) }), link(17 + k, 7, { e: { reversed_at: t } }),
  ]),
  [intent(46, 10), refund(46, 1, { created_at: T, updated_at: B })],
  intent(40, 10, { order: { status: 'ملغي' } }), intent(41, 10, { pay: { refund_status: 'sent' } }), intent(42, 10, { pay: { status: 'failed' } }), intent(43, 10), intent(44, 10, { entries: sale(44, 10, [[leaf(1), 10]]) }), intent(45, 10, { entries: sale(45, 10, [[leaf(1), 10]]) }), link(19, 7, { key: { status: 'cancelled' } }), link(20, 7, { key: { is_live: false } }), link(21, 7, { pay: { cancelled_at: OLD } }), link(22, 7),
]
const items = [
  ...Array.from({ length: 18 }, (_, k) => item('intent', 2021 + k, 9)), ...Array.from({ length: 8 }, (_, k) => item('link', 3011 + k, 7)), ...[2040, 2041, 2042].map((id) => item('intent', id, 9)), item('intent', 2046, 9), item('intent', 2043, 9, { booked: 'unknown', account_id: null }), item('intent', 2044, 9, { booked: 'bank', account_id: leaf(1) }), item('intent', 2045, 9, { booked: 'bank', account_id: acc('cash') }), ...[3019, 3020, 3021].map((id) => item('link', id, 7)), item('link', 3022, 6),
]
const legacy = (o = {}) => settlement({ id: 902, status: 'legacy', gross: 30, settled_on: '2026-12-01', ...dates('2026-12-15 09:00:00'), ...o })
const drain = (amount) => entry(40000, null, null, 'x', [[acc('cash'), amount, 0], [acc('paymob_clearing'), 0, amount]])
const held = `@(select sum(l.debit - l.credit) from journal_lines l join accounts a on a.id = l.account_id where a.business_id = 1 and a.system_key = 'paymob_clearing')`, clear = entry(40001, null, null, 'x', [[acc('cash'), held, 0], [acc('paymob_clearing'), 0, held]]) // يُصفَّر حسابُ التسوية
const many = (n) => `insert into customer_payment_links (business_id, customer_id, reference, amount, currency, status, is_live, paid_at, created_at, updated_at) select 1, 2, 'W-M' || i, i, 'OMR', 'paid', true, timestamp '2026-12-01 00:00:00' + i * interval '1 minute', '${OLD}', '${OLD}' from generate_series(1, ${n}) i`
const attribute = (items, note = 'كشف رقم 7') => post(`${P}/902/attribute`, { items, note })

export default [
  S('أين-مالُها', where, screen), S('أين-مالُها/بلا-حسابِ-تسوية', [where, `update accounts set system_key = null where business_id = 1 and system_key = 'paymob_clearing'`], settle(['intent:2001'], '1', '9')),
  S('تسوية/من-التسوية-والبنكين', where, settle(['intent:2001', 'intent:2007', 'intent:2018', 'intent:2012', 'link:3001'], '2', '45'), screen), S('تسوية/كلُّها-في-بنكها', where, settle(['intent:2007'], '0', '10')), S('تسوية/بنكٌ-آخر', where, settle(['intent:2007'], '0', '10', { bank_account_id: 2 })), S('تسوية/مردودٌ-بعضُه', where, settle(['intent:2002'], '1', '5')),
  S('تسوية/صافٍ-يُقرَّب-صفرًا', where, settle(['intent:2001'], '10', '0.0004'), post(P + '/drafts', { fee: '1', net: '0.0004', settled_on: '2026-12-18' }, api)), S('تسوية/حسابُ-التسوية-ينقص', [where, clear, drain(5), intent(50, 10)], settle(['intent:2050'], '1', '9')), S('تسوية/حسابُ-التسوية-بقدرها', [clear, intent(50, 10)], settle(['intent:2050'], '1', '9')),
  S('مسوّدة/ما-تبدّل', [touched, settlement(), items], post(`${P}/901/post`)), S('مسوّدة/ما-تبدّل-وتحويلٌ-قديمٌ-مفتوح', [touched, settlement(), items, legacy()], post(`${P}/901/post`)), S('مسوّدة/ما-تبدّل-والقديمُ-محدَّدٌ-كلُّه', [touched, settlement(), items, legacy({ gross: 0 })], post(`${P}/901/post`)),
  S('مسوّدة/بنكان', [where, settlement({ net: 39 }), item('intent', 2001, 10), item('intent', 2007, 10, { booked: 'bank', account_id: leaf(1) }), item('intent', 2018, 10, { booked: 'bank', account_id: leaf(2) }), item('intent', 2012, 10, { booked: 'bank', account_id: leaf(2) })], post(`${P}/901/post`)),
  S('مسوّدة/المنتظرُ-إلى-آخر-اليوم', [intent(51, 10, { pay: { paid_at: '2026-12-12 23:59:59' } }), intent(52, 10, { pay: { paid_at: '2026-12-13 00:00:00' } }), settlement()], post(`${P}/901/waiting`, { through: '2026-12-12' }, api), post(`${P}/901/drop-unsure`), post(`${P}/901/items`, { items: ['intent:2052'] }, api)),
  S('مسوّدة/رقمُها-يُجمع-من-جديد', [where, settlement({ gross: 99, hold_reason: 'قديم' }), item('intent', 2001, 10), item('intent', 2003, 10, { booked: 'unknown', account_id: null })], post(`${P}/901/drop-unsure`), post(`${P}/901/items/remove`, { items: ['intent:2001'] }, api)),
  S('مسوّدة/إخراجُ-غير-المؤكّد-وحدَه', [where, settlement({ gross: 99 }), item('intent', 2001, 10), item('intent', 2003, 10, { booked: 'unknown', account_id: null })], post(`${P}/901/drop-unsure`)),
  S('مسوّدة/المنتظرُ-فوق-الدفعة', [many(500), link(30, 7, { key: { paid_at: '2026-12-01 23:59:59' } }), settlement()], post(`${P}/901/waiting`, { through: '2026-12-01' }, api)),
  S('معلّقة/إعادةٌ-وقد-تبدّلت', [where, settlement({ status: 'held', hold_reason: 'قديم', gross: 18, net: 16, fee: 1 }), item('intent', 2001, 9), item('link', 3001, 9)], post(`${P}/901/retry`)), S('معلّقة/إعادةٌ-ومبلغُها-تبدّل', [where, settlement({ status: 'held', gross: 18, net: 17, fee: 1 }), item('intent', 2001, 9), item('link', 3001, 9)], post(`${P}/901/retry`)),
  S('معلّقة/إعادةٌ-ولم-تعد-مدفوعة', [where, `update customer_payment_links set status = 'cancelled' where id = 3001`, settlement({ status: 'held', gross: 7, net: 6, fee: 1 }), item('link', 3001, 7)], post(`${P}/901/retry`)),
  S('قديم/شاشتُه', [where, legacy(), settlement({ id: 903, status: 'legacy', gross: 7, settled_on: '2026-12-01', ...dates('2026-12-15 09:00:00') }), item('intent', 2001, 10, { paymob_settlement_id: 902, booked: 'legacy', account_id: null, decided_by: 3 }), item('link', 3001, 7, { paymob_settlement_id: 903, booked: 'legacy', account_id: null, decided_by: null }), item('intent', 999999, 2, { paymob_settlement_id: 902, booked: 'legacy', account_id: null, decided_by: 15, store_payment_intent_id: null })], screen),
  S('قديم/لحظةُ-الدفع-لحظتُه', [where, legacy()], screen, attribute(['intent:2001', 'link:3001']), attribute(['intent:2001']), attribute(['intent:2007', 'intent:2008']), screen), S('قديم/قبل-لحظته-بثانية', [where, legacy(dates('2026-12-15 08:59:59'))], screen, attribute(['intent:2001'])), S('قديم/بقدر-ما-بقي', [where, legacy({ gross: 17 })], attribute(['intent:2001', 'link:3001']), screen), S('قديم/محجوزةٌ-لغيره', [where, legacy(), settlement(), item('intent', 2001, 10)], attribute(['intent:2001'])),
  S('قديم/بلا-تاريخ-كتابة', [where, legacy({ created_at: null })], screen, attribute(['intent:2001'])),
  S('القائمة/أكثرُ-من-خمسين', [`insert into paymob_settlements (business_id, gross, fee, net, settled_on, status, created_at, updated_at) select 1, i, 0, i, date '2026-12-01' + (i / 20), 'cancelled', '${OLD}', '${OLD}' from generate_series(1, 60) i`], screen), S('القائمة/300', [many(300)], screen), S('القائمة/301', [many(301)], screen, { ...step('GET', P + '/candidates?after=' + encodeURIComponent('2026-12-01 05:00:00|link|999999999')), ...api }),
]
