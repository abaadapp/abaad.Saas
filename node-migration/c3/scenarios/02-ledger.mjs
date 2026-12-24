// مالٌ في الدفتر: بيعاتٌ بلا قيد، وتحريرُ المصروف المقدّم
const ORDER = 'App\\Models\\Order', EXPENSE = 'App\\Models\\Expense'
const POST = 'finance:post-missing-sales', REL = 'expenses:release-prepaid'
const clean = (h) => h.q(`delete from order_items; delete from journal_lines; delete from journal_entries; delete from orders`)
let k = 0
const order = async (h, o, items = [{}]) => {
  const n = Number((await h.q('select count(*)::int n from orders'))[0].n) + 1
  const r = await h.ins('orders', { business_id: 1, number: 'T-' + n, status: 'مكتمل', payment_method: 'نقدي', payment_status: 'مدفوع', subtotal: '10.000', discount: '0', tax: '0', delivery_fee: '0', total: '10.000', is_held: false, ordered_at: '2026-03-10 14:00:00', channel: 'pos', balance_due: 0, paid_after_sale: 0, ...o })
  for (const i of items) { const { addons, ...rest } = i; const it = await h.ins('order_items', { order_id: r.id, name: 'صنف', price: '10.000', quantity: 1, total: '10.000', cost: '4.000', ...rest }); for (const a of addons ?? []) await h.ins('order_item_addons', { order_item_id: it.id, name: 'إضافة', unit_price: 1, total: 1, quantity: 1, cost: '0.500', ...a }) }
  return r
}
const acc = async (h, bid, key) => (await h.q('select id from accounts where business_id=$1 and system_key=$2', [bid, key]))[0].id
const bank = async (h, bid, o = {}, a = {}) => { const leaf = await h.ins('accounts', { business_id: bid, parent_id: await acc(h, bid, 'bank'), code: '1200-' + Math.trunc((await h.q('select count(*) n from accounts'))[0].n), name: 'بنك مسقط', type: 'أصل', normal_side: 'debit', active: true, ...a }); return h.ins('bank_accounts', { business_id: bid, account_id: leaf.id, opening_balance: 0, active: true, is_primary: false, ...o }) }
const bar = (s) => s.replace(/^.*\[[=>-]*\].*$/gm, '').replace(/\n{2,}/g, '\n')
const post = (name, setup, extra = {}) => ({ name: `${POST}/${name}`, now: '2026-03-11 01:30:00', maskOut: bar, run: [[POST], [POST]], setup: async (h) => { await clean(h); await setup(h) }, ...extra })
/** قيدٌ متوازنٌ لبيعةٍ تكتبه جلسةٌ أخرى */
const byOther = (id) => [`insert into journal_entries (id, business_id, number, entry_date, description, source, sourceable_type, sourceable_id, posted, created_at, updated_at) values (90000, 1, 'JV-000500', '2026-03-10', 'x', 'مبيعات', 'App\\Models\\Order', ${id}, true, '2026-01-01', '2026-01-01')`,
  ...[['cash', 10, 0], ['sales', 0, 10]].map(([key, d, c]) => `insert into journal_lines (journal_entry_id, account_id, debit, credit, created_at, updated_at) select 90000, id, ${d}, ${c}, '2026-01-01', '2026-01-01' from accounts where business_id = 1 and system_key = '${key}'`)]
const entries = (n) => (d) => ((d.journal_entries?.inserted.length ?? 0) === n ? null : `expected ${n} entries, got ${d.journal_entries?.inserted.length ?? 0}`)

const prepaid = async (h, o = {}, months = ['2026-01-01', '2026-02-01', '2026-03-01', '2026-04-01'], amt = '25.000', live = true) => {
  const e = await h.ins('expenses', { business_id: 1, type: 'إيجار', description: 'إيجار ربع سنة', amount: '100.000', method: 'نقدي', spent_at: '2026-01-05', prepaid_months: months.length, status: 'مدفوع', ...o })
  if (live) { const n = (await h.q('select count(*)::int n from journal_entries'))[0].n; const j = await h.ins('journal_entries', { business_id: e.business_id, number: 'JV-' + String(900 + n).padStart(6, '0'), entry_date: '2026-01-05', description: ('مصروف: ' + e.type).slice(0, 255), source: 'مصروف', sourceable_type: EXPENSE, sourceable_id: e.id, posted: true, posted_at: '2026-01-05 10:00:00' })
    await h.ins('journal_lines', { journal_entry_id: j.id, account_id: await acc(h, e.business_id, 'prepaid_expenses'), debit: '100.000', credit: 0 }); await h.ins('journal_lines', { journal_entry_id: j.id, account_id: await acc(h, e.business_id, 'cash'), debit: 0, credit: '100.000' }) }
  for (const m of months) await h.ins('expense_prepaid_releases', { business_id: e.business_id, expense_id: e.id, month: m, amount: amt })
  return e
}
const rel = (name, setup, extra = {}) => ({ name: `${REL}/${name}`, now: '2026-03-01 05:30:00', run: [[REL], [REL]], setup, allow: [/doc≠entry expenses/], ...extra })

const V = '2026-03-10 15:00:00', WEB = { channel: 'website', payment_method: 'بطاقة' }
const sold = async (h, o, key, e = {}) => { const n = (await h.q('select count(*)::int n from journal_entries'))[0].n; const j = await h.ins('journal_entries', { business_id: 1, number: 'JV-' + String(300 + n).padStart(6, '0'), entry_date: '2026-03-10', description: 'x', source: 'مبيعات', sourceable_type: ORDER, sourceable_id: o.id, posted: true, ...e }); const b = e.business_id ?? 1; await h.ins('journal_lines', { journal_entry_id: j.id, account_id: await acc(h, b, 'sales'), debit: 0, credit: '10.000' }); await h.ins('journal_lines', { journal_entry_id: j.id, account_id: await acc(h, b, key), debit: '10.000', credit: 0 }); return j }
const intent = async (h, o, i = {}) => h.ins('store_payment_intents', { business_id: 1, reference: 'I' + (await h.q('select count(*)::int n from store_payment_intents'))[0].n, order_id: o.id, status: 'paid', payload: {}, ...i })
const sale = (name, setup, o = {}, extra = {}) => ({ name: 'books:record-sale/' + name, now: '2026-03-11 01:30:00', run: [{ call: ['record-sale', 900] }], setup: async (h) => { await clean(h); await setup(h, await order(h, { id: 900, ...o })) }, allow: [/unbalanced|doc≠entry|غير موجود/], ...extra })
export default [
  { name: POST + '/nothing', now: '2026-03-11 01:30:00', writes: false, setup: clean, run: [[POST]] },
  post('cash', async (h) => { await order(h, {}) }, { expect: entries(2) }),
  post('cash-word-kash-and-tax-discount-delivery', async (h) => { await order(h, { payment_method: 'كاش', subtotal: '20.500', discount: '1.250', delivery_fee: '2.000', tax: '1.063', total: '22.313' }, [{ quantity: 3, cost: '1.333' }, { quantity: 2, cost: '0.777', addons: [{ quantity: 2, cost: '0.125' }, { cost: '0.010' }] }]) }, { expect: entries(2) }),
  post('credit', async (h) => { await order(h, { payment_status: 'غير مدفوع', balance_due: '10.000' }) }, { expect: entries(2) }),
  post('part-paid', async (h) => { await order(h, { balance_due: '3.500', paid_after_sale: '1.250' }) }, { expect: entries(2) }),
  post('paid-more-than-total', async (h) => { await order(h, { balance_due: '-2.000' }) }, { expect: entries(2) }),
  post('nothing-paid-yet', async (h) => { await order(h, { balance_due: '10.000' }) }),
  post('card-without-bank', async (h) => { await order(h, { payment_method: 'بطاقة' }) }),
  post('card-primary-bank', async (h) => { await bank(h, 1); await bank(h, 1, { is_primary: true }); await order(h, { payment_method: 'تحويل بنكي' }) }),
  post('named-bank', async (h) => { await bank(h, 1, { is_primary: true }); const b = await bank(h, 1); await order(h, { payment_method: 'بطاقة', bank_account_id: b.id }) }),
  post('bank-leaf-closed-and-parent-has-child', async (h) => { const b = await bank(h, 1, {}, { active: false }); await order(h, { payment_method: 'بطاقة', bank_account_id: b.id }) }, { writes: false }),
  post('bank-of-another-shop', async (h) => { const b = await bank(h, 2); await order(h, { payment_method: 'بطاقة', bank_account_id: b.id }) }),
  post('website-card-goes-to-clearing', async (h) => { await order(h, { payment_method: 'بطاقة', channel: 'website' }) }),
  post('website-cash', async (h) => { await order(h, { channel: 'website' }) }),
  post('zero-total-with-cost', async (h) => { await order(h, { subtotal: '10.000', discount: '10.000', total: '0' }) }, { expect: entries(1) }),
  post('zero-total-zero-cost', async (h) => { await order(h, { subtotal: 0, total: 0 }, [{ cost: 0 }]) }, { writes: false }),
  post('cost-from-card', async (h) => { const p = await h.ins('products', { business_id: 1, name: 'ورد', cost: '2.345', price: 5, quantity: 0 }); const gone = await h.ins('products', { business_id: 1, name: 'محذوف', cost: '9.000', price: 5, quantity: 0, deleted_at: '2026-01-01' }); const other = await h.ins('products', { business_id: 2, name: 'لغيره', cost: '7.000', price: 5, quantity: 0 }); await order(h, {}, [{ product_id: p.id, cost: 0, quantity: 3 }, { product_id: gone.id, cost: 0 }, { product_id: other.id, cost: 0 }]) }),
  post('boutique-component-dues', async (h) => { const o = await order(h, {}, [{ cost: '6.000' }]); const b = await h.ins('boutiques', { business_id: 1, name: 'بوتيك' }); const p = await h.ins('products', { business_id: 1, name: 'قطعة', price: 1, cost: 1, quantity: 0 }); await h.ins('boutique_component_dues', { business_id: 1, order_id: o.id, boutique_id: b.id, source: 'recipe', product_id: p.id, product_name: 'قطعة', unit_price: 1, unit_quantity: 1, quantity: 1, amount: '2.250', occurred_at: '2026-03-10 14:00:00' }) }),
  post('tax-only-order', async (h) => { await order(h, { subtotal: 0, tax: '1.000', total: '1.000' }, []) }),
  post('all-cost-is-owed-to-the-boutique', async (h) => { const o = await order(h, {}, [{ cost: '6.000' }]); const b = await h.ins('boutiques', { business_id: 1, name: 'بوتيك' }); const p = await h.ins('products', { business_id: 1, name: 'قطعة', price: 1, cost: 1, quantity: 0 }); await h.ins('boutique_component_dues', { business_id: 1, order_id: o.id, boutique_id: b.id, source: 'recipe', product_id: p.id, product_name: 'قطعة', unit_price: 1, unit_quantity: 1, quantity: 1, amount: '6.000', occurred_at: '2026-03-10 14:00:00' }) }),
  post('boutique-item-policy-closed', async (h) => { const b = await h.ins('boutiques', { business_id: 1, name: 'بوتيك' }); await order(h, {}, [{ boutique_id: b.id, boutique_name: 'بوتيك', boutique_rate: 10, cost: 0 }]) }),
  post('held-and-cancelled-skipped', async (h) => { await order(h, { is_held: true }); await order(h, { status: 'ملغي' }); await order(h, {}) }, { expect: entries(2) }),
  post('reversed-entry-counts-as-posted', async (h) => { const o = await order(h, {}); await h.ins('journal_entries', { business_id: 1, number: 'JV-000001', entry_date: '2026-03-10', description: 'x', source: 'مبيعات', sourceable_type: ORDER, sourceable_id: o.id, posted: true, reversed_at: '2026-03-10 15:00:00' }) }, { writes: false }),
  ...[[], ['--force']].map((f) => post('summarised-shop' + (f.length ? '-forced' : ''), async (h) => { await h.ins('journal_entries', { business_id: 1, number: 'JV-000007', entry_date: '2026-02-28', description: 'مبيعات فبراير', source: 'مبيعات', posted: true }); await order(h, {}); await order(h, { business_id: 2 }) }, { run: [[POST, ...f], [POST, ...f]] })),
  post('one-shop-only', async (h) => { await order(h, {}); await order(h, { business_id: 2 }) }, { run: [[POST, '--business=2']], expect: entries(2) }),
  post('dry', async (h) => { await order(h, {}) }, { run: [[POST, '--dry-run']], writes: false }),
  post('books-closed-refuses-old', async (h) => { await h.setting(1, 'books_closed_through', '2026-02-28'); await order(h, { ordered_at: '2026-02-28 23:59:59' }); await order(h, { ordered_at: '2026-03-01 00:00:00' }); await order(h, { ordered_at: '2026-01-01 00:00:00' }) }, { expect: entries(2) }),
  post('vat-filed-refuses', async (h) => { await h.setting(1, 'vat_filed_through', '2026-03-31'); await h.setting(1, 'books_closed_through', '2026-01-31'); await order(h, {}) }, { writes: false }),
  post('books-later-than-vat', async (h) => { await h.setting(1, 'vat_filed_through', '2026-01-31'); await h.setting(1, 'books_closed_through', '2026-02-28'); await order(h, { ordered_at: '2026-02-10 10:00:00' }); await order(h, { ordered_at: '2026-01-10 10:00:00' }) }, { writes: false }),
  post('vat-and-books-closed-on-the-same-day', async (h) => { await h.setting(1, 'vat_filed_through', '2026-03-31'); await h.setting(1, 'books_closed_through', '2026-03-31'); await order(h, {}) }, { writes: false }),
  post('two-banks-none-primary', async (h) => { await bank(h, 1); await bank(h, 1); await order(h, { payment_method: 'بطاقة' }) }),
  post('vat-filed-refuses-ar', async (h) => { await h.setting(1, 'vat_filed_through', '2026-03-31'); await order(h, {}) }, { writes: false, locale: 'ar' }),
  post('arabic-descriptions', async (h) => { await order(h, {}) }, { locale: 'ar' }),
  post('closed-account-refused-others-continue', async (h) => { await h.q(`update accounts set active=false where business_id=1 and system_key='sales'`); await order(h, {}); await order(h, { channel: 'website' }); await order(h, { business_id: 2 }) }, { expect: entries(4) }),
  post('unbalanced-order-rolls-back', async (h) => { await order(h, { subtotal: '9.000' }); await order(h, {}) }, { expect: entries(2) }),
  post('same-account-both-sides', async (h) => { await h.q(`update accounts set system_key='x-sales' where business_id=1 and system_key='sales'`); await h.q(`update accounts set system_key='sales' where business_id=1 and system_key='cash'`); await order(h, {}) }),
  post('missing-accounts-are-added', async (h) => { await h.q(`delete from accounts where business_id=1 and system_key in ('cogs','inventory','sales')`); await h.q(`update accounts set code='4100' where business_id=1 and system_key='other_income'`); await order(h, {}) }),
  post('shop-without-chart', async (h) => { await order(h, { business_id: 5 }) }),
  post('chart-without-parents', async (h) => { await h.q('delete from accounts where business_id=1'); await h.ins('accounts', { business_id: 1, code: '9', name: 'يدوي', type: 'أصل', normal_side: 'debit', active: true }); await order(h, {}) }),
  post('number-continues-and-ignores-odd', async (h) => { for (const n of ['JV-000041', 'JV-12a', 'JV-', 'X-99999', 'JV-0000050']) await h.ins('journal_entries', { business_id: 1, number: n, entry_date: '2026-01-01', description: 'x', source: 'يدوي', posted: true }); await order(h, {}) }),
  post('ordered-at-null-uses-created', async (h) => { await order(h, { ordered_at: null, created_at: '2026-03-09 23:30:00' }) }),
  post('utc-day-differs', async (h) => { await order(h, { ordered_at: '2026-03-01 01:00:00' }) }),
  post('branch-and-seller', async (h) => { const b = (await h.q('select id from branches where business_id=1 limit 1'))[0]; const u = (await h.q('select id from users where business_id=1 limit 1'))[0]; await order(h, { branch_id: b?.id ?? null, user_id: u.id }) }),
  post('many', async (h) => { for (let i = 0; i < 25; i++) await order(h, { subtotal: (i * 1.111 + 0.5).toFixed(3), total: (i * 1.111 + 0.5).toFixed(3), payment_method: i % 2 ? 'نقدي' : 'بطاقة' }, [{ cost: (i * 0.337).toFixed(3), quantity: (i % 4) + 1 }]) }, { expect: entries(50 - 1) }),
  // #472: «أله قيد؟» تحت قفل المتجر، والطلبُ يُقرأ ثانيةً تحته — بيعةٌ واحدةٌ في الدفتر ولو رحّلتها أيدٍ معًا
  post('two-at-once', async (h) => { for (let i = 0; i < 12; i++) await order(h, {}) }, { run: [{ parallel: [[POST], [POST]] }], unordered: true, maskOut: () => '', expect: (d) => { const s = d.journal_entries.inserted.map((e) => e.sourceable_id + e.source); return s.length === 24 && new Set(s).size === 24 ? null : 'each sale once, got ' + s.length } }),
  ...Object.entries({
    'posted-by-another-hand': [byOther(900), 1],
    'cancelled': [["update orders set status = 'ملغي' where id = 900"], 2],
    'put-on-hold': [['update orders set is_held = true where id = 900'], 2],
    'corrected': [["update orders set subtotal = 7, total = 7 where id = 900"], 4],
  }).map(([n, [sql, want]]) => post('while-we-wait-' + n, async (h) => { await order(h, { id: 900 }); await order(h, { id: 901 }) }, { allow: [/unbalanced|empty|no lines/], run: [{ held: ['select id from businesses where id = 1 for update', ...sql], run: [POST] }], expect: (d, o) => (d.journal_entries.inserted.length === (n === 'posted-by-another-hand' ? 3 : want) ? null : 'entries: ' + d.journal_entries.inserted.length + o[0].out) })),

  // والبابُ نفسُه بلا الأمر: قيدٌ كتبته يدٌ أخرى ونحن ننتظر القفل
  { ...sale('posted-while-we-wait', async () => {}), run: [{ held: ['select id from businesses where id = 1 for update', ...byOther(900)], run: { call: ['record-sale', 900] } }], expect: entries(1) },
  // ما لا يبلغه الأمر (بيعةٌ لها قيودٌ سابقة لا يختارها): Books::recordSale مباشرةً
  sale('again-does-nothing', async (h, o) => { await sold(h, o, 'cash') }, {}, { writes: false }),
  sale('after-a-reversal', async (h, o) => { await sold(h, o, 'cash', { reversed_at: V }) }),
  sale('only-a-boutique-share-is-live', async (h, o) => { await sold(h, o, 'cash', { source: 'حصة بوتيك يوم البيع' }) }),
  sale('reversing-entry-is-not-a-live-one', async (h, o) => { const e = await sold(h, o, 'cash', { reversed_at: V }); await sold(h, o, 'cash', { reverses_id: e.id }) }),
  sale('website-card-was-in-clearing', async (h, o) => { await intent(h, o); await sold(h, o, 'paymob_clearing', { reversed_at: V }) }, WEB),
  sale('website-card-was-in-a-bank', async (h, o) => { await intent(h, o); await sold(h, o, 'bank', { reversed_at: V }) }, WEB),
  sale('website-card-first-entry-decides', async (h, o) => { await intent(h, o); await sold(h, o, 'cash', { reversed_at: V }); await sold(h, o, 'bank', { reversed_at: V }) }, WEB),
  sale('website-card-other-entries-are-not-it', async (h, o) => { await intent(h, o); const x = await order(h, {}); await sold(h, x, 'cash', { reversed_at: V }); await sold(h, o, 'cash', { reversed_at: V, source: 'تكلفة مبيعات' }); await sold(h, o, 'cash', { reversed_at: V, sourceable_type: 'App\\Models\\Other' }); await sold(h, o, 'cash', { reversed_at: V, business_id: 2 }); const e = await sold(h, x, 'cash', { reversed_at: V }); await sold(h, o, 'cash', { reversed_at: V, reverses_id: e.id }) }, WEB),
  sale('website-card-on-credit-first', async (h, o) => { await intent(h, o); await sold(h, o, 'receivable', { reversed_at: V }) }, WEB),
  sale('website-card-its-account-closed-since', async (h, o) => { await intent(h, o); await bank(h, 1, { is_primary: true }); await sold(h, o, 'cash', { reversed_at: V }); await h.q(`update accounts set active=false where business_id=1 and system_key='cash'`) }, WEB),
  sale('website-card-closed-and-no-bank', async (h, o) => { await intent(h, o); await sold(h, o, 'cash', { reversed_at: V }); await h.q(`update accounts set active=false where business_id=1 and system_key='cash'`) }, WEB),
  sale('website-card-paid-by-hand', async (h, o) => { await bank(h, 1, { is_primary: true }); await sold(h, o, 'cash', { reversed_at: V }); await intent(h, o, { status: 'pending' }); await intent(h, await order(h, {})); await intent(h, o, { business_id: 2 }) }, WEB),
  sale('website-card-paid-by-hand-no-bank', async (h, o) => { await sold(h, o, 'cash', { reversed_at: V }) }, WEB),
  sale('addon-of-another-line', async (h, o) => { await h.q('delete from order_items'); const a = await h.ins('order_items', { order_id: o.id, name: 'أ', quantity: 1, cost: '1.000' }), b = await h.ins('order_items', { order_id: o.id, name: 'ب', quantity: 1, cost: '2.000', product_id: null }); await h.ins('order_items', { order_id: o.id, name: 'ج', quantity: 1, cost: '0.300' }); await h.ins('order_item_addons', { order_item_id: a.id, name: 'إ', unit_price: 1, total: 1, quantity: 2, cost: '0.700' }) }),

  rel('nothing', async () => {}, { writes: false, run: [[REL]] }),
  rel('three-due-one-waits', async (h) => { await prepaid(h) }, { expect: entries(3) }),
  rel('only-this-month', async (h) => { await prepaid(h, {}, ['2026-03-01']); await prepaid(h, {}, ['2026-04-01']) }, { expect: entries(1) }),
  rel('last-day-of-previous-month', async (h) => { await prepaid(h) }, { now: '2026-02-28 23:59:59', expect: entries(2) }),
  rel('leap-february', async (h) => { await prepaid(h, {}, ['2028-01-01', '2028-02-01', '2028-03-01']) }, { now: '2028-02-29 05:30:00', expect: entries(2) }),
  rel('dry', async (h) => { await prepaid(h); await prepaid(h, { business_id: 2 }) }, { run: [[REL, '--dry']], writes: false }),
  rel('dry-names-only-what-is-due', async (h) => { const e = await prepaid(h); await h.q('update expense_prepaid_releases set journal_entry_id=(select max(id) from journal_entries) where expense_id=$1', [e.id]); await prepaid(h, {}, ['2026-04-01']); await prepaid(h) }, { run: [[REL, '--dry']], writes: false }),
  rel('closed-month-moves-to-today', async (h) => { await h.setting(1, 'books_closed_through', '2026-02-28'); await prepaid(h) }),
  rel('mid-month-run-keeps-open-months-on-their-day', async (h) => { await h.setting(1, 'books_closed_through', '2026-01-31'); await prepaid(h) }, { now: '2026-03-15 05:30:00' }),
  // قفلُ المتجر في الترحيل: أمران يرقّمان قيودَ متجرٍ واحد معًا — بلا القفل يتكرّر رقمُ القيد فيسقط أحدُهما
  { ...rel('numbering-together-with-another-poster', async (h) => { await clean(h); for (let i = 0; i < 15; i++) { await order(h, {}); if (i < 8) await prepaid(h) } }), run: [{ parallel: [[POST], [REL]] }], maskOut: (s) => (/تعذّر [1-9]|duplicate|JV-/.test(s) ? 'a refusal' : ''), race: (d) => d.journal_entries.inserted.map((e) => e.sourceable_type + e.sourceable_id + e.source).sort(), expect: entries(54) },
  rel('vat-later-than-books', async (h) => { await h.setting(1, 'books_closed_through', '2026-01-31'); await h.setting(1, 'vat_filed_through', '2026-02-28'); await prepaid(h) }),
  rel('today-closed-too-fails', async (h) => { await h.setting(1, 'books_closed_through', '2026-03-31'); await prepaid(h); await prepaid(h, { business_id: 2 }) }, { expect: (d, o) => (o[0].code === 1 ? null : 'exit 1') }),
  rel('expense-deleted-drops-shares', async (h) => { await prepaid(h, { deleted_at: '2026-02-01 00:00:00' }) }, { expect: (d) => (d.expense_prepaid_releases.deleted.length === 4 ? null : 'four') }),
  rel('no-prepaid-entry-drops-shares', async (h) => { await prepaid(h, {}, undefined, undefined, false) }),
  rel('prepaid-account-on-the-credit-side-is-not-prepaid', async (h) => { await prepaid(h); const e = await prepaid(h, {}, undefined, undefined, false); const j = await h.ins('journal_entries', { business_id: 1, number: 'JV-000999', entry_date: '2026-01-05', description: 'x', source: 'مصروف', sourceable_type: EXPENSE, sourceable_id: e.id, posted: true }); await h.ins('journal_lines', { journal_entry_id: j.id, account_id: await acc(h, 1, 'cash'), debit: '100.000', credit: 0 }); await h.ins('journal_lines', { journal_entry_id: j.id, account_id: await acc(h, 1, 'prepaid_expenses'), debit: 0, credit: '100.000' }) }, { expect: entries(3) }),
  rel('entry-reversed-drops-shares', async (h) => { await prepaid(h); await h.q(`update journal_entries set reversed_at='2026-02-02' where sourceable_type=$1`, [EXPENSE]) }),
  rel('accrual-entry-is-not-payment', async (h) => { await prepaid(h); await h.q(`update journal_entries set source='مصروف مستحق' where sourceable_type=$1`, [EXPENSE]) }),
  rel('type-account-chosen-and-fallbacks', async (h) => { await h.ins('expense_types', { business_id: 1, name: 'اشتراكات', account_key: 'marketing' }); await h.ins('expense_types', { business_id: 1, name: 'غريب', account_key: 'cash' }); for (const t of ['اشتراكات', 'غريب', ' صيانة ', 'كهرباء وماء', 'شيء آخر']) await prepaid(h, { type: t }) }),
  rel('branch-expense-ar', async (h) => { const b = (await h.q('select id from branches where business_id=1 limit 1'))[0] ?? (await h.ins('branches', { business_id: 1, name: 'فرع' })); await prepaid(h, { branch_id: b.id }) }, { locale: 'ar' }),
  rel('long-type-is-cut', async (h) => { await prepaid(h, { type: 'ن'.repeat(255) }) }),
  rel('closed-expense-account-fails-rest-continue', async (h) => { await h.q(`update accounts set active=false where business_id=1 and system_key='rent'`); await prepaid(h); await prepaid(h, { type: 'تسويق' }) }),
  rel('two-at-once', async (h) => { for (let i = 0; i < 4; i++) await prepaid(h) }, { run: [{ parallel: [[REL], [REL]] }], unordered: true, maskOut: () => '', expect: entries(12) }),
]
