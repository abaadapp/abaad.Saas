// مستحقُّ الرواتب في المصروفات، وفتحُ المسودّات، ونقاطُ روابط الدفع
const ACC = 'payroll:accrue-expenses', OPEN = 'payroll:open-drafts', LOY = 'customer-invoices:reconcile-loyalty'
const user = async (h, o = {}) => { const n = (await h.q('select count(*)::int n from users'))[0].n; return h.ins('users', { business_id: 1, name: 'موظف ' + n, email: `e${n}@poc.test`, role: 'cashier', status: 'نشط', password: 'x', basic_salary: '300.000', allowances: '50.000', permissions: null, ...o }) }
const quiet = (h) => h.q('update users set basic_salary=0, allowances=0')
const run = (h, o = {}) => h.ins('payroll_runs', { business_id: 1, number: 'PR-00001', period: '2026-03-01', status: 'مسودة', ...o })
const line = (h, r, u, o = {}) => h.ins('payroll_lines', { payroll_run_id: r.id, user_id: u.id, employee_name: u.name, basic: '300.000', allowances: '50.000', overtime: 0, deductions: 0, net: '350.000', paid: false, paid_amount: 0, ...o })
const acc = (name, setup, extra = {}) => ({ name: `${ACC}/${name}`, now: '2026-03-15 06:20:00', run: [[ACC], [ACC]], setup: async (h) => { await quiet(h); await setup(h) }, allow: [/expenses/], ...extra })
const made = (n) => (d) => ((d.expenses?.inserted.length ?? 0) === n ? null : `expected ${n} expenses, got ${d.expenses?.inserted.length ?? 0}`)
const policy = (h, key, bid = 1) => h.setting(bid, 'accounting_policy.' + key, '2026-01-01T00:00:00+04:00')
const PRO = { policies: ['payroll_proration', 'payroll_auto_draft'] }
const open = (name, setup, extra = {}) => ({ name: `${OPEN}/${name}`, now: '2026-03-01 06:00:00', run: [[OPEN], [OPEN]], ...PRO, setup: async (h) => { await quiet(h); await setup(h) }, allow: [/expenses/], ...extra })

const link = async (h, o = {}, inv = {}, pay = {}, alloc = '10.000') => {
  const bid = o.business_id ?? 1; const c = o.customer_id ? { id: o.customer_id } : await h.customer(bid, { points: 7 }); const n = (await h.q('select count(*)::int n from customer_payment_links'))[0].n
  const i = inv === null ? null : await h.ins('customer_invoices', { business_id: bid, customer_id: c.id, number: 'CI-' + n, status: 'صادرة', total: '10.000', subtotal: '10.000', ...inv })
  const p = await h.ins('customer_payments', { business_id: bid, customer_id: c.id, number: 'RC-' + n, amount: '10.000', method: 'رابط دفع', occurred_at: '2026-03-10', ...pay })
  if (i && alloc !== null) await h.ins('customer_payment_allocations', { customer_payment_id: p.id, customer_invoice_id: i.id, amount: alloc })
  const l = await h.ins('customer_payment_links', { business_id: bid, customer_id: c.id, customer_invoice_id: i?.id ?? null, customer_payment_id: p.id, reference: 'L' + n, amount: '10.000', currency: 'OMR', status: 'paid', paid_at: '2026-03-10 10:00:00', meta: { loyalty: 'pending', state: 'x/y', 'مفتاح': 'قيمة' }, ...o })
  return { c, i, p, l }
}
const loy = (name, setup, extra = {}) => ({ name: `${LOY}/${name}`, now: '2026-03-11 10:10:00', run: [[LOY], [LOY]], setup, ...extra })
const points = (n) => (d) => { const got = (d.point_transactions?.inserted ?? []).reduce((s, r) => s + r.points, 0); return got === n ? null : `expected ${n} points, got ${got}` }

export default [
  acc('nothing', async () => {}, { writes: false }),
  acc('two-shops', async (h) => { await user(h); await user(h, { allowances: 0, basic_salary: '210.125' }); await user(h, { business_id: 2 }) }, { expect: made(3) }),
  acc('arabic', async (h) => { await user(h) }, { locale: 'ar' }),
  acc('only-allowance-inactive-deleted-disabled-shop', async (h) => { await user(h, { basic_salary: 0 }); await user(h, { status: 'معطل' }); await user(h, { deleted_at: '2026-01-01' }); await user(h, { business_id: 4 }) }, { expect: made(1) }),
  acc('salary-changed-and-employee-left', async (h) => { const a = await user(h, { basic_salary: '400.000' }); const b = await user(h, { status: 'معطل' }); for (const [u, st] of [[a, 'غير مدفوع'], [b, 'غير مدفوع']]) await h.ins('expenses', { business_id: 1, type: 'رواتب', amount: '350.000', payroll_key: `1:${u.id}:2026-03`, payroll_user_id: u.id, payroll_period: '2026-03-01', payroll_basic: 300, payroll_allowances: 50, payroll_deductions: 0, status: st, reference: 'EXP-77', employee_name: u.name, description: 'قديم', spent_at: '2026-03-01' }) }),
  acc('row-in-trash-or-partly-paid-untouched', async (h) => { const a = await user(h), b = await user(h), c = await user(h, { status: 'معطل' }); const row = (u, o) => h.ins('expenses', { business_id: 1, type: 'رواتب', amount: '1.000', payroll_key: `1:${u.id}:2026-03`, payroll_user_id: u.id, payroll_period: '2026-03-01', status: 'غير مدفوع', spent_at: '2026-03-01', ...o }); await row(a, { deleted_at: '2026-03-02' }); await row(b, { payroll_paid: 5 }); await row(c, { payroll_paid: 5 }) }, { writes: false }),
  acc('reference-continues', async (h) => { await h.ins('expenses', { business_id: 1, type: 'x', amount: 1, reference: 'EXP-2099', spent_at: '2026-01-01', deleted_at: '2026-01-02' }); await user(h); await user(h) }),
  acc('reference-without-digits', async (h) => { await h.ins('expenses', { business_id: 1, type: 'x', amount: 1, reference: 'ABC', spent_at: '2026-01-01' }); await user(h) }),
  acc('run-lines', async (h) => { const r = await run(h); const u = [await user(h), await user(h), await user(h), await user(h, { status: 'معطل' })]; await line(h, r, u[0], { overtime: '20.500', deductions: '10.250', net: '360.250' }); await line(h, r, u[1], { paid_amount: '100.000' }); await line(h, r, u[2], { paid: true, payment_method: 'تحويل بنكي' }); await line(h, r, u[3], { net: 0, basic: 0, allowances: 0 }); }, { expect: made(4) }),
  acc('run-line-payments', async (h) => { const r = await run(h, { status: 'معتمدة' }); const u = await user(h); const l = await line(h, r, u, { paid_amount: '349.9996' }); const b = await h.ins('bank_accounts', { business_id: 1, opening_balance: 0, active: true, is_primary: true }); await h.ins('payroll_payments', { business_id: 1, payroll_run_id: r.id, payroll_line_id: l.id, amount: 100, paid_on: '2026-03-10', method: 'نقدي' }); await h.ins('payroll_payments', { business_id: 1, payroll_run_id: r.id, payroll_line_id: l.id, amount: 100, paid_on: '2026-03-12', method: 'تحويل بنكي', bank_account_id: b.id }) }),
  acc('run-replaces-expected', async (h) => { const u = await user(h); const gone = await user(h); for (const x of [u, gone]) await h.ins('expenses', { business_id: 1, type: 'رواتب', amount: '350.000', payroll_key: `1:${x.id}:2026-03`, payroll_user_id: x.id, payroll_period: '2026-03-01', payroll_basic: '300', payroll_allowances: '50', payroll_deductions: 0, status: 'غير مدفوع', reference: 'EXP-9', employee_name: x.name, spent_at: '2026-03-01' }); await line(h, await run(h), u, { net: '300.000', deductions: '50.000' }) }),
  acc('open-runs-of-other-months', async (h) => { const u = await user(h); await line(h, await run(h, { period: '2026-01-01', number: 'PR-00001', status: 'معتمدة' }), u); await line(h, await run(h, { period: '2026-02-01', number: 'PR-00002', status: 'مصروفة' }), u); await line(h, await run(h, { period: '2026-04-01', number: 'PR-00003' }), u) }, { expect: made(3) }),
  acc('empty-run', async (h) => { await user(h); await run(h) }, { writes: false }),
  acc('switched-off', async (h) => { await user(h); await h.setting(null, 'payroll_expense_mirror', '0') }, { writes: false }),
  acc('switched-back-on', async (h) => { await user(h); await h.setting(null, 'payroll_expense_mirror', '0'); await h.setting(null, 'payroll_expense_mirror', '1') }),
  acc('dry', async (h) => { await user(h) }, { run: [[ACC, '--dry']], writes: false }),
  acc('past-period-without-run', async (h) => { await user(h) }, { run: [[ACC, '--period=2026-02']], writes: false }),
  acc('next-period', async (h) => { await user(h) }, { run: [[ACC, '--period=2026-04'], [ACC, '--period=2026-4']] }),
  acc('month-end-by-local-clock', async (h) => { await user(h) }, { now: '2026-04-01 00:30:00' }),
  acc('leap-february', async (h) => { await user(h) }, { now: '2028-02-29 06:20:00' }),
  acc('proration', async (h) => { await policy(h, 'payroll_proration'); await user(h, { hired_on: '2026-03-11' }); await user(h, { left_on: '2026-03-10', status: 'معطل' }); await user(h, { hired_on: '2026-03-31' }); await user(h, { hired_on: '2026-04-01' }); await user(h, { left_on: '2026-02-28' }); await user(h, { hired_on: '2026-03-05', left_on: '2026-03-05', basic_salary: '333.333' }); await user(h, { hired_on: '2020-01-01', left_on: '2026-03-31' }) }, PRO),
  acc('proration-policy-killed-or-malformed', async (h) => { await h.setting(1, 'accounting_policy.payroll_proration', '2026-02-30T00:00:00+04:00'); await policy(h, 'payroll_proration', 2); await h.setting(null, 'accounting_policy_kill.payroll_proration', '0'); await user(h, { hired_on: '2026-03-11' }); await user(h, { business_id: 2, hired_on: '2026-03-11' }) }, PRO),
  acc('one-shop-fails-rest-continue', async (h) => { await user(h, { name: 'ن'.repeat(250) }); await user(h, { business_id: 2 }) }),
  acc('two-at-once', async (h) => { for (let i = 0; i < 6; i++) await user(h) }, { run: [{ parallel: [[ACC], [ACC]] }], unordered: true, maskOut: () => '', expect: made(6) }),

  open('policy-not-available', async (h) => { await policy(h, 'payroll_auto_draft'); await user(h) }, { policies: [], writes: false }),
  open('not-asked', async (h) => { await user(h) }, { writes: false }),
  open('typical', async (h) => { await policy(h, 'payroll_auto_draft'); await user(h); await user(h, { basic_salary: '123.456' }); await user(h, { business_id: 2 }) }),
  open('arabic-prorated', async (h) => { await policy(h, 'payroll_auto_draft'); await policy(h, 'payroll_proration'); await user(h, { hired_on: '2026-03-20' }); await user(h, { hired_on: '2025-03-20' }) }, { locale: 'ar' }),
  open('month-has-run', async (h) => { await policy(h, 'payroll_auto_draft'); await user(h); await run(h) }, { writes: false }),
  open('no-employees', async (h) => { await policy(h, 'payroll_auto_draft') }, { writes: false }),
  open('number-continues', async (h) => { await policy(h, 'payroll_auto_draft'); await user(h); await run(h, { period: '2026-02-01', number: 'PR-00041' }) }),
  open('mirror-off', async (h) => { await policy(h, 'payroll_auto_draft'); await user(h); await h.setting(null, 'payroll_expense_mirror', '0') }),
  open('dry-and-period', async (h) => { await policy(h, 'payroll_auto_draft'); await user(h) }, { run: [[OPEN, '--dry'], [OPEN, '--period=2026-02'], [OPEN, '--period=2026-02']] }),
  open('two-at-once', async (h) => { await policy(h, 'payroll_auto_draft'); await user(h) }, { run: [{ parallel: [[OPEN], [OPEN]] }], unordered: true, maskOut: () => '', expect: (d) => (d.payroll_runs.inserted.length === 1 ? null : 'one run') }),

  loy('nothing', async (h) => { await link(h, { status: 'pending' }); await link(h, { meta: { loyalty: 'awarded' } }); await link(h, { meta: {} }) }, { writes: false }),
  loy('typical', async (h) => { await link(h) }, { expect: points(50) }),
  loy('fractions-floor', async (h) => { await h.setting(1, 'loyalty_earn_rate', '1.35'); await link(h, {}, {}, {}, '7.499') }, { expect: points(10) }),
  loy('second-payment-adds-the-difference', async (h) => { await h.setting(1, 'loyalty_earn_rate', '0.5'); const a = await link(h, { meta: { loyalty: 'awarded' } }, { total: '30.000' }, {}, '3.000'); await h.ins('point_transactions', { business_id: 1, customer_id: a.c.id, customer_invoice_id: a.i.id, customer_payment_id: a.p.id, type: 'earn', points: 1, balance_after: 1, source_key: 'link:' + a.l.id }); const p = await h.ins('customer_payments', { business_id: 1, customer_id: a.c.id, number: 'RC-B', amount: 5, method: 'رابط دفع', occurred_at: '2026-03-10' }); await h.ins('customer_payment_allocations', { customer_payment_id: p.id, customer_invoice_id: a.i.id, amount: '5.000' }); await h.ins('customer_payment_links', { business_id: 1, customer_id: a.c.id, customer_invoice_id: a.i.id, customer_payment_id: p.id, reference: 'LB', amount: 5, currency: 'OMR', status: 'paid', meta: { loyalty: 'pending' } }) }, { expect: points(3) }),
  loy('orders-that-earned-at-sale', async (h) => { const a = await link(h, {}, { total: '20.000' }, {}, '20.000'); for (const [n, o] of [['O1', { points_earned: 5, total: '5.000' }], ['O2', { points_earned: 0, total: '8.000' }]]) { const r = await h.ins('orders', { business_id: 1, number: n, status: 'مكتمل', ...o }); await h.ins('customer_invoice_orders', { customer_invoice_id: a.i.id, order_id: r.id }) } }),
  loy('all-reasons-for-none', async (h) => {
    await link(h, {}, {}, { cancelled_at: '2026-03-11' }); await link(h, {}, null); await link(h, {}, {}, {}, null); await link(h, {}, {}, {}, '0.100')
    const other = await h.customer(1); await link(h, { customer_id: other.id }, { customer_id: (await h.customer(1)).id }); await link(h, {}, {}, { customer_id: other.id })
    const a = await link(h); const r = await h.ins('orders', { business_id: 1, number: 'O9', status: 'مكتمل', points_earned: 50, total: '10.000' }); await h.ins('customer_invoice_orders', { customer_invoice_id: a.i.id, order_id: r.id })
    await h.setting(2, 'loyalty_enabled', '0'); await link(h, { business_id: 2 }); await h.setting(5, 'loyalty_earn_rate', '0'); await link(h, { business_id: 5 })
  }, { expect: points(0) }),
  loy('meta-keeps-its-shape', async (h) => { const a = await link(h); await h.q(`update customer_payment_links set meta = '{"a":1.50,"b":2.0,"loyalty_error":"قديم","loyalty":"pending","n":null,"l":[1,{"x":[]}]}' where id=$1`, [a.l.id]) }),
  loy('customer-in-trash', async (h) => { const a = await link(h); await h.q(`update customers set deleted_at='2026-03-11' where id=$1`, [a.c.id]) }, { expect: points(50) }),
  loy('customer-of-another-shop-is-remembered', async (h) => { const c = await h.customer(2); await link(h, { customer_id: c.id }); await link(h) }, { expect: points(50) }),
  ...Object.entries({
    'plan-without-loyalty': async (h) => { const p = await h.ins('plans', { name: 'أساسيّة', capabilities: ['website'], code: 'p1' }); await h.q('update businesses set plan_id=$1 where id=1', [p.id]) },
    'plan-with-loyalty': async (h) => { const p = await h.ins('plans', { name: 'أساسيّة', capabilities: ['loyalty'], code: 'p1' }); await h.q('update businesses set plan_id=$1 where id=1', [p.id]) },
    'addon-active': async (h) => { const p = await h.ins('plans', { name: 'أ', capabilities: [], code: 'p1' }); await h.q('update businesses set plan_id=$1 where id=1', [p.id]); const a = (await h.q(`select id from subscription_addons where capability='loyalty'`))[0]; await h.ins('business_addons', { business_id: 1, subscription_addon_id: a.id, source: 'grant', starts_at: '2026-03-11', ends_at: '2026-03-11', quantity: 1 }) },
    'addon-ended': async (h) => { const p = await h.ins('plans', { name: 'أ', capabilities: [], code: 'p1' }); await h.q('update businesses set plan_id=$1 where id=1', [p.id]); const a = (await h.q(`select id from subscription_addons where capability='loyalty'`))[0]; await h.ins('business_addons', { business_id: 1, subscription_addon_id: a.id, source: 'grant', starts_at: '2026-01-01', ends_at: '2026-03-10', quantity: 1 }) },
    'addons-policy-not-included': async (h) => { const p = await h.ins('plans', { name: 'أ', capabilities: ['loyalty'], code: 'p1' }); await h.q(`update businesses set plan_id=$1, pricing_policy='addons_v1' where id=1`, [p.id]) },
    'addons-policy-included': async (h) => { const p = await h.ins('plans', { name: 'أ', capabilities: [], code: 'p1' }); await h.q(`update businesses set plan_id=$1, pricing_policy='addons_v1' where id=1`, [p.id]); const a = (await h.q(`select id from subscription_addons where capability='loyalty'`))[0]; await h.ins('subscription_addon_plans', { subscription_addon_id: a.id, plan_id: p.id, mode: 'included' }) },
    'agreement-refuses': async (h) => { await h.ins('subscription_agreements', { business_id: 1, features: { loyalty: false } }) },
    'agreement-from-an-older-plan': async (h) => { const p = await h.ins('plans', { name: 'أ', capabilities: ['loyalty'], code: 'p1' }), o = await h.ins('plans', { name: 'ب', capabilities: [], code: 'p2' }); await h.q('update businesses set plan_id=$1 where id=1', [p.id]); await h.ins('subscription_agreements', { business_id: 1, reference_plan_id: o.id, features: { loyalty: false }, terms: { sources: { loyalty: 'plan' } } }) },
  }).map(([n, s]) => loy('feature-' + n, async (h) => { await s(h); await link(h) })),
  loy('over-a-hundred', async (h) => { for (let i = 0; i < 104; i++) await link(h) }, { expect: points(5200) }),
  loy('two-at-once', async (h) => { for (let i = 0; i < 6; i++) await link(h) }, { run: [{ parallel: [[LOY], [LOY]] }], unordered: true, maskOut: () => '', expect: points(300) }),
]
