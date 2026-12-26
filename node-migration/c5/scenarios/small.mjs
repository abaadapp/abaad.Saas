// C5 — الكتاباتُ غيرُ البيع
const T1 = 'cashier_a@till1', FIN = 'c5_fin@till1'
export default (id) => {
  const out = [], add = (name, as, steps, x = {}) => out.push({ name, as, steps: [steps].flat(), ...x })
  const post = (path, body = {}, x = {}) => ({ path, body, ...x })
  // ── مَن على الصندوق
  add('cashier/select', T1, [post('/pos/cashier', { employee_id: id.c5_other }), { method: 'GET', path: '/pos/cashier' }, post('/pos/till-ticket', {}, { json: true })])
  for (const [k, v] of Object.entries({ owner: id.admin_a, off: id.c5_off, other: id.cashier_b, nope: 99999, text: 'abc', none: null, float: '1.5', big: '99999999999999999999' })) add(`cashier/select-${k}`, T1, post('/pos/cashier', { employee_id: v }))
  add('cashier/leave', T1, [post('/pos/till-ticket', {}, { json: true }), post('/pos/cashier/leave'), post('/pos/till-ticket', {}, { json: true })], { session: { pos_cashier_id: id.c5_other } })
  add('cashier/gone', T1, [{ method: 'GET', path: '/pos/cashier' }], { session: { pos_cashier_id: id.c5_off } })
  add('cashier/csrf', T1, post('/pos/cashier', { employee_id: id.c5_other }, { csrf: false }))
  add('cashier/nopos', 'c5_nopos', post('/pos/cashier', { employee_id: id.c5_other }))
  add('cashier/plan', 'cashier_h', post('/pos/cashier', { employee_id: 1 }))
  add('cashier/support', 'support:admin_a', post('/pos/cashier', { employee_id: id.c5_other }))
  // ── التذكرة
  add('ticket/issue', T1, [post('/pos/till-ticket', {}, { json: true }), post('/pos/till-ticket', {}, { json: true })])
  add('ticket/owner', 'admin_a@till2', post('/pos/till-ticket', {}, { json: true }))
  add('ticket/nodevice', 'cashier_a', post('/pos/till-ticket', {}, { json: true }))
  add('ticket/xhr', 'cashier_a', post('/pos/till-ticket'))
  add('ticket/super', 'super', post('/pos/till-ticket', {}, { json: true }))
  add('ticket/shared', T1, [post('/pos/till-ticket', {}, { json: true }), post('/pos/till-ticket', {}, { json: true, as: 'cashier_a@till1b' })])
  add('throttle/ticket', T1, Array.from({ length: 32 }, () => post('/pos/till-ticket', {}, { json: true })))
  add('throttle/html', T1, [...Array.from({ length: 30 }, () => post('/pos/till-ticket', {}, { json: true })), post('/pos/till-ticket', undefined, { form: { a: '1' }, csrf: true })])
  // ── العملةُ واللغة
  add('currency/unknown', T1, { method: 'GET', path: '/pos/currency/usd/switch', from: '/pos/receipts' })
  add('currency/base', T1, { method: 'GET', path: '/pos/currency/base/switch' }, { session: { display_currency: 'USD' } })
  add('language/en', T1, post('/pos/language', { locale: 'en' })); add('language/bad', T1, post('/pos/language', { locale: 'fr' }))
  // ── الجهاز
  const v = { version: 'x' }
  const setup = (name, as, body, x) => add(`setup/${name}`, as, post('/pos/setup', body, { from: '/pos/setup' }), x)
  setup('new', 'admin_a', { branch_id: 1, name: 'صندوق جديد', mode: 'new' }); setup('plain', 'admin_a', { branch_id: 2, name: ' جهازي ' })
  setup('needs-manager', 'cashier_f', { branch_id: id.b_f, name: 'أوّل' }); setup('no-right', 'cashier_a', { branch_id: 1, name: 'x' }); setup('no-right-json', 'cashier_a', { branch_id: 1, name: 'x' })
  setup('single-printer', 'cashier_f', { branch_id: id.b_f, name: 'ثانٍ', mode: 'new' }, { before: [`insert into pos_devices (business_id, branch_id, name, token_hash, status) values (${id.shop_f}, ${id.b_f}, 'قائم', 'z', 'نشط')`, `insert into pos_peripherals (business_id, pos_device_id, name, type, active) select ${id.shop_f}, max(id), 'ط', 'طابعة', true from pos_devices`] })
  setup('foreign-branch', 'admin_a', { branch_id: 3, name: 'x' }); setup('invalid', 'admin_a', { name: 'x'.repeat(61), mode: 'zzz', confirm_active: 'نعم' }); setup('replace-missing', 'admin_a', { branch_id: 1, name: 'x', mode: 'replace' })
  setup('same-browser', 'c5_set@tilloff', { branch_id: 1, name: 'عاد' }); setup('same-browser-branch', 'admin_a@tilloff2', { branch_id: 1, name: 'عاد' }); setup('same-browser-active', 'admin_a@bad', { branch_id: 1, name: 'عاد' })
  const replaceStep = (dev, extra = {}, as = 'admin_a') => async () => {
    const { q } = await import('../world.mjs'); const { createHash } = await import('node:crypto')
    const [d] = await q('select * from pos_devices where id = $1', [id[dev]])
    return post('/pos/setup', { branch_id: d.branch_id, name: 'البديل', mode: 'replace', replaces: d.id, version: createHash('sha256').update(`till-version|${d.token_hash}|${d.status}|${d.branch_id}`).digest('hex').slice(0, 16), ...extra }, { from: '/pos/setup', as })
  }
  add('setup/replace', 'admin_a', [replaceStep('till1', { confirm_active: true })]); add('setup/replace-unconfirmed', 'admin_a', [replaceStep('till1')]); add('setup/replace-off', 'admin_a', [replaceStep('tilloff')])
  add('setup/replace-branch', 'admin_a', [replaceStep('till1', { branch_id: 2, confirm_active: true })]); add('setup/replace-stale', 'admin_a', [replaceStep('till1', { ...v, confirm_active: true })]); add('setup/replace-other', 'admin_a', [replaceStep('till1', { replaces: id.tillb })])
  add('setup/replace-noright', 'cashier_f', post('/pos/setup', { branch_id: id.b_f, name: 'x', mode: 'replace', replaces: 1, version: 'x' })); add('setup/support', 'support:admin_a', post('/pos/setup', { branch_id: 1, name: 'x', mode: 'new' }))
  add('setup/plan', 'admin_g', post('/pos/setup', { branch_id: id.b_g, name: 'x' }))
  // ── العملاء
  const cust = (name, body, x = {}, as = T1) => add(`customer/${name}`, as, post('/pos/customers', body, x))
  cust('store', { name: '  زبونة جديدة ', phone: '92223344', language: 'ar' }, { json: true }); cust('store-inertia', { name: 'New', language: 'en', email: 'a@b.test', tax_number: 'OM1' }, { from: '/pos/customers' })
  cust('dup', { name: 'x', phone: '+96891234567', language: 'ar' }, { json: true }); cust('dup-exact', { name: 'x', phone: '91234567', language: 'ar' }, { json: true }); cust('dup-deleted', { name: 'x', phone: '90000001', language: 'ar' }, { json: true }); cust('bad', { phone: '123', email: 'zz', language: 'fr' }, { json: true }); cust('digits', { name: 'أرقام', phone: '٩٨٧٦٥٤٣٢', language: 'ar' }, { json: true }); cust('other-shop', { name: 'x', phone: '91234567', language: 'ar' }, { json: true }, 'cashier_b@tillb')
  // ── المناسبات
  const occ = (name, label, x) => add(`occasion/${name}`, T1, post('/pos/occasions', { label }, { json: true }), x)
  occ('new', 'حفل   تخرّج/2'); occ('builtin', 'زواج'); occ('builtin-key', 'WEDDING'); occ('existing', 'افتتاح'); occ('short', 'x'); occ('empty', ''); occ('long', 'م'.repeat(41))
  occ('full', 'واحدة أخرى', { before: `update settings set value = '${JSON.stringify(Array.from({ length: 20 }, (_, i) => 'م' + i))}' where business_id = 1 and key = 'custom_occasions'` })
  occ('garbage', 'جديدة', { before: `update settings set value = 'not json' where business_id = 1 and key = 'custom_occasions'` }); occ('missing', 'جديدة', { before: `delete from settings where business_id = 1 and key = 'custom_occasions'` })
  // ── الكوبون (معاينة)
  const cp = (name, body, x = {}, as = T1) => add(`coupon/${name}`, as, post('/pos/coupon', { subtotal: 20, ...body }, { json: true }), x)
  for (const code of ['C5PCT', 'c5fix', ' C5pct ', 'C5MIN', 'C5OFF', 'C5OLD', 'C5TODAY', 'C5USED', 'NOPE']) cp(code.trim() + (code !== code.trim() ? '-sp' : ''), { code })
  cp('min-ok', { code: 'C5MIN', subtotal: '٥٠٫٠٠٠' }); cp('baisa', { code: 'C5PCT', subtotal: 0.335 }); cp('cap', { code: 'C5FIX', subtotal: 1 }); cp('zero', { code: 'C5PCT', subtotal: 0 })
  cp('once-anon', { code: 'C5ONCE' }); cp('once-phone', { code: 'C5ONCE', customer_phone: '91234567' }); cp('once-id', { code: 'C5ONCE', customer_id: id.cu_nophone }); cp('once-name', { code: 'C5ONCE', customer: 'بلا هاتف' }); cp('once-twins', { code: 'C5ONCE', customer: 'متشابهان' })
  const spent = (key, cust) => `insert into coupon_redemptions (business_id, coupon_id, order_id, customer_id, customer_key, redeemed_at) values (1, ${id.C5ONCE}, (select min(id) from orders), ${cust}, '${key}', now())`
  cp('once-spent', { code: 'C5ONCE', customer: 'سالم العبري' }, { before: spent('phone:96891234567', 'null') }); cp('once-spent-id', { code: 'C5ONCE', customer_id: id.cu_nophone }, { before: spent('x', id.cu_nophone) })
  cp('once-reserved', { code: 'C5ONCE', customer_id: id.cu_nophone }, { before: `insert into coupon_redemptions (business_id, coupon_id, customer_id, customer_key, redeemed_at, reserved_until) values (1, ${id.C5ONCE}, ${id.cu_nophone}, 'y', now(), now() + interval '1 day')` })
  cp('once-before', { code: 'C5ONCE', customer_id: id.cu_nophone }, { before: [spent('x', id.cu_nophone), `update coupons set per_customer_since = now() + interval '1 day' where id = ${id.C5ONCE}`] })
  cp('max-reserved', { code: 'C5USED' }, { before: [`update coupons set used_count = 1 where id = ${id.C5USED}`, `insert into coupon_redemptions (business_id, coupon_id, customer_key, redeemed_at, reserved_until) values (1, ${id.C5USED}, 'z', now(), now() + interval '1 day')`] })
  cp('invalid', { code: '', subtotal: -1, customer_id: 'x' }); cp('usd', { code: 'C5MIN' }, { before: `insert into currencies (business_id, code, name, symbol, rate, is_base, active) values (1, 'USD', 'دولار', '$', 2.6, false, true)`, session: { display_currency: 'USD' } }); cp('other-shop', { code: 'C5PCT' }, {}, 'cashier_b@tillb')
  // ── المعلَّقات
  const del = (name, as, n, x = {}) => add(`discard/${name}`, as, { method: 'DELETE', path: `/pos/orders/${n}`, from: '/pos/orders', ...x })
  del('held', T1, id.held); del('saved', T1, id.saved); del('other-branch', T1, id.held2); del('all-branches', 'admin_a', id.held2); del('nope', T1, 999999); del('sold', T1, 1); del('json', T1, 999999, { json: true })
  // ── الدرج
  const mv = (name, body, x = {}, as = FIN) => add(`movement/${name}`, as, post('/pos/movements', body), x)
  for (const kind of ['expense', 'other_income', 'owner_deposit', 'owner_withdrawal', 'cash_to_bank', 'bank_to_cash']) mv(kind, { kind, amount: '12.345' })
  mv('expense-type', { kind: 'expense', amount: 5, expense_type: 'إيجار', description: ' إيجار المحلّ ', client_uuid: 'u-1' }); mv('expense-mapped', { kind: 'expense', amount: '٣٫٥', expense_type: 'ضيافة' }); mv('expense-badtype', { kind: 'expense', amount: 5, expense_type: 'غيره' })
  mv('zero', { kind: 'expense', amount: 0 }); mv('tiny', { kind: 'expense', amount: 0.0014 }); mv('kind', { kind: 'steal', amount: 1 }); mv('denied', { kind: 'expense', amount: 1 }, {}, T1); mv('owner', { kind: 'expense', amount: 1.0005 }, {}, 'admin_a')
  mv('closed', { kind: 'expense', amount: 5 }, { before: `insert into settings (business_id, key, value) values (1, 'books_closed_through', '2027-01-31')` })
  mv('bank-leaf', { kind: 'cash_to_bank', amount: 7 }, { before: `insert into bank_accounts (business_id, bank_name, account_name, account_id, is_primary, active) select 1, 'ب', 'ح', (select id from accounts where business_id = 1 and system_key = 'bank'), true, true` })
  mv('cashier', { kind: 'expense', amount: 2 }, { session: { pos_cashier_id: id.c5_other } }); mv('b2', { kind: 'owner_deposit', amount: 2 }, {}, 'c5_b2m@till2')
  mv('twice', { kind: 'expense', amount: 5, client_uuid: 'dup' }); out.at(-1).steps.push(out.at(-1).steps[0])
  mv('twice-other', { kind: 'expense', amount: 5, client_uuid: 'dup' }); out.at(-1).steps.push(post('/pos/movements', { kind: 'expense', amount: 6, client_uuid: 'dup' }))
  mv('twice-income', { kind: 'other_income', amount: 5, client_uuid: 'dup' }); out.at(-1).steps.push(out.at(-1).steps[0])
  add('movement/parallel', FIN, { parallel: Array.from({ length: 4 }, () => post('/pos/movements', { kind: 'expense', amount: 9, client_uuid: 'par' })) })
  add('movement/parallel-two', FIN, { parallel: [1, 2, 3].map((i) => post('/pos/movements', { kind: 'expense', amount: i, client_uuid: 'p' + i })) }, { ignore: ['number', 'reference', 'subject_id'] })
  // ── ورقُ الطباعة
  const J = (name, as, steps, x) => add(`print/${name}`, as, steps, x)
  const claim = { path: '/pos/print-jobs/claim', json: true, body: {} }, index = { method: 'GET', path: '/pos/print-jobs', json: true }
  J('index', T1, index); J('claim-all', T1, [claim, claim, claim, claim, index]); J('claim-b2', 'c5_b2@till2', claim); J('claim-noprinter', 'cashier_a@till1c', claim); J('claim-nodevice', 'cashier_a', claim); J('claim-support', 'support:admin_a', claim)
  J('claim-off', T1, [claim, index], { before: 'update businesses set customer_invoice_preparation_enabled = false where id = 1' }); J('claim-parallel', T1, [index, { parallel: [claim, claim, { ...claim, as: 'cashier_a@till1b' }, { ...claim, as: 'cashier_a@till1b' }] }], { ignore: ['description', 'subject_id', 'claimed_by_device_id', 'pos_device_id'] })
  const ack = (k, body, x = {}) => ({ path: `/pos/print-jobs/${id['j_' + k]}/ack`, body, json: true, ...x }), confirm = (k, printed, x = {}) => ({ path: `/pos/print-jobs/${id['j_' + k]}/confirm`, body: { printed }, json: true, ...x })
  J('ack-native', T1, ack('claimed', { ok: true, via: 'native' })); J('ack-browser', T1, ack('claimed', { ok: true, via: 'browser' })); J('ack-unknown-via', T1, ack('claimed', { ok: 1, via: 'carrier' })); J('ack-fail', T1, ack('claimed', { ok: false, error: 'ورقٌ نفد/x' })); J('ack-fail-silent', T1, ack('claimed', { ok: '0' })); J('ack-maybe', T1, ack('claimed', { ok: false, may_have_printed: true }))
  J('ack-third', T1, ack('claimed', { ok: false }), { before: `update print_jobs set attempts = 3 where id = ${id.j_claimed}` }); J('ack-closed', T1, ack('claimed', { ok: false }), { before: 'update businesses set customer_invoice_preparation_enabled = false where id = 1' })
  J('ack-other', 'cashier_a@till1b', ack('claimed', { ok: true })); J('ack-pending', T1, ack('wait', { ok: true })); J('ack-nope', T1, { path: '/pos/print-jobs/999999/ack', body: { ok: true }, json: true }); J('ack-nodevice', 'cashier_a', ack('claimed', { ok: true })); J('ack-invalid', T1, ack('claimed', { via: 'x'.repeat(21) })); J('ack-shop', 'cashier_b@tillb', ack('claimed', { ok: true }))
  J('ack-twice', T1, { parallel: [ack('claimed', { ok: true, via: 'native' }), ack('claimed', { ok: true, via: 'native' })] })
  J('confirm-yes', T1, confirm('asked', true)); J('confirm-no', T1, confirm('asked', false)); J('confirm-other', 'cashier_a@till1b', confirm('asked', true)); J('confirm-claimed', T1, confirm('claimed', true)); J('confirm-off', T1, confirm('asked', true), { before: 'update businesses set customer_invoice_preparation_enabled = false where id = 1' }); J('confirm-invalid', T1, confirm('asked', 'ربّما')); J('confirm-no-target', T1, confirm('asked', false), { before: 'update pos_peripherals set auto_print_customer_invoices = false' })
  // ── ما يقرؤه الجهاز بـPOST
  add('outbox/status', T1, [post('/pos/outbox/status', { uuids: ['a', 'b', 'a'] }, { json: true }), post('/pos/outbox/status', { uuids: [] }, { json: true }), post('/pos/outbox/status', { uuids: { x: 'seed-uuid', y: 7 } }, { json: true })])
  add('customers/sync', T1, [post('/pos/till-customers/sync', { have: {} }, { json: true }), (r) => post('/pos/till-customers/sync', { have: r[0].json.buckets }, { json: true }), (r) => post('/pos/till-customers/sync', { have: { ...r[0].json.buckets, [Object.keys(r[0].json.buckets)[0]]: 'x', 300: 'z', '-1': 'q', abc: 'w' } }, { json: true }), post('/pos/till-customers/sync', {}, { json: true }), post('/pos/till-customers/sync', { have: 'x' }, { json: true })])
  add('customers/sync-list', T1, post('/pos/till-customers/sync', { have: ['a', 'b'] }, { json: true }), { before: `insert into customers (business_id, name, points, language) select 1, 'ز ' || g, g % 3, 'ar' from generate_series(1, 600) g` })
  add('customers/flags-off', T1, post('/pos/till-customers/sync', { have: {} }, { json: true }), { before: `insert into settings (business_id, key, value) values (1, 'customer_sale_blocking_enabled', '0'), (1, 'show_customer_notes_in_pos', '0'), (1, 'customer_birthday_reminder_days', '3')` })
  add('customers/flags-off2', T1, post('/pos/till-customers/sync', { have: {} }, { json: true }), { before: `insert into settings (business_id, key, value) values (1, 'customer_alerts_enabled', '0'), (1, 'customer_birthdays_enabled', '0')` })
  const feed = (body) => post('/pos/stock-feed', body, { json: true })
  add('stock/feed', T1, [feed({}), (r) => feed({ v: r[0].json.v, b: r[0].json.b, h: r[0].json.h, scope: r[0].json.scope }), { sql: 'update products set quantity = quantity - 1 where id = ' + id.p_rose }, (r) => feed({ v: r[0].json.v, b: r[0].json.b, h: r[0].json.h, scope: r[0].json.scope }), feed({ scope: '2:1' }), feed({ v: 'x', b: 1, h: 'zz' }), feed({ v: 'x', b: '1', h: '0'.repeat(16) })])
  add('stock/feed-branches', 'c5_b2@till2', [feed({}), (r) => feed({ v: 'old', b: r[0].json.b, h: 'f'.repeat(16 * r[0].json.b) })], { before: [`delete from branch_stocks where product_id in (${id.p_rose}, ${id.p_vase})`, `insert into branch_stocks (business_id, branch_id, product_id, quantity) values (1, 1, ${id.p_rose}, 60), (1, 2, ${id.p_rose}, 3), (1, 1, ${id.p_vase}, 5)`, `insert into products (business_id, name, price, quantity) select 1, 'ص ' || g, 1, g from generate_series(1, 90) g`] })
  // ── بابُ المجموعة: الجهازُ والفرعُ والمتجر
  add('door/foreign-device', 'admin_a@tillb', post('/pos/language', { locale: 'en' })); add('door/foreign-cashier', 'cashier_a@tillb', post('/pos/language', { locale: 'en' }), { node: 409 }); add('door/not-my-branch', 'c5_b2m@till1', post('/pos/language', { locale: 'en' })); add('door/not-my-branch-cashier', 'c5_b2@till1', post('/pos/language', { locale: 'en' }), { node: 409 })
  add('door/guest', null, post('/pos/language', { locale: 'en' })); add('door/expired', 'admin_c', post('/pos/language', { locale: 'en' })); add('door/expired-json', 'admin_c', post('/pos/customers', {}, { json: true })); add('door/touch', 'cashier_a@till2', index)
  add('door/support-view', 'support:admin_c', post('/pos/customers', { name: 'x', language: 'ar' })); add('door/super', 'super', post('/pos/language', { locale: 'en' })); add('door/maintenance', T1, [post('/pos/language', { locale: 'en' }), post('/pos/customers', {}, { json: true })], { before: `insert into settings (business_id, key, value) values (null, 'maintenance_mode', '1')` })
  return out
}
