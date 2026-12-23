// مهامُّ تجهيز فواتيرَ سُدّدت ولم تظهر في اللوحة
const RP = 'customer-invoices:reconcile-preparations', NOW = '2026-06-10 12:00:00', FRESH = '2026-06-10 11:00:00', OLD = '2026-05-01 09:00:00'
const open = (h, bid = 1, at = null) => h.q('update businesses set customer_invoice_preparation_enabled=true, customer_invoice_preparation_enabled_at=$2 where id=$1', [bid, at])
let seq = 0
const inv = async (h, { bid = 1, i = {}, prep = {}, pay = {}, link = null, amount = '10.000' } = {}) => {
  const n = ++seq + '-' + (await h.q('select count(*)::int n from customer_invoices'))[0].n; const c = await h.customer(bid)
  const r = await h.ins('customer_invoices', { business_id: bid, customer_id: c.id, number: 'CI-' + n.split('-')[1], status: 'صادرة', total: '10.000', issued_by_at: OLD, ...i })
  const p = pay === null ? null : await h.ins('customer_payments', { business_id: bid, customer_id: c.id, number: 'RC-' + n.split('-')[1], amount: '10.000', method: 'نقدي', occurred_at: '2026-06-10', created_at: FRESH, ...pay })
  if (p) await h.ins('customer_payment_allocations', { customer_payment_id: p.id, customer_invoice_id: r.id, amount })
  if (link) await h.ins('customer_payment_links', { business_id: bid, customer_id: c.id, customer_invoice_id: r.id, customer_payment_id: p?.id, reference: 'L' + n.split('-')[1], amount: '10.000', currency: 'OMR', status: 'paid', paid_at: FRESH, meta: {}, ...link })
  const x = prep === null ? null : await h.ins('customer_invoice_preparations', { business_id: bid, customer_invoice_id: r.id, fulfillment_type: 'delivery', scheduled_for: '2026-06-01 10:00:00', ...prep })
  return { c, r, p, x }
}
const t = (name, setup, extra = {}) => ({ name: `${RP}/${name}`, now: NOW, run: [[RP], [RP]], setup, ...extra })
const up = (n) => (d) => { const got = (d.customer_invoice_preparations?.updated ?? []).filter((u) => u.after.activated_at).length; return got === n ? null : `expected ${n} activated, got ${got}` }
export default [
  t('nothing', async (h) => { await inv(h) }, { writes: false }),
  t('cash-payment-fresh', async (h) => { await open(h); await inv(h) }, { expect: (d) => up(1)(d) ?? (d.print_jobs?.inserted.length === 1 ? null : 'one paper') }),
  t('arabic', async (h) => { await open(h); await inv(h) }, { locale: 'ar' }),
  t('fresh-boundary-and-old-with-coming-date', async (h) => { await open(h); await inv(h, { pay: { created_at: '2026-06-10 10:00:00' } }); await inv(h, { pay: { created_at: '2026-06-10 10:00:01' } }); await inv(h, { pay: { created_at: OLD }, prep: { scheduled_for: '2026-06-10 00:00:00' } }); await inv(h, { pay: { created_at: OLD }, prep: { scheduled_for: '2026-06-09 23:59:59' } }) }, { expect: up(2) }),
  t('history', async (h) => { await open(h); await inv(h, { pay: { created_at: OLD } }) }, { run: [[RP], [RP, '--history'], [RP, '--history']], expect: (d) => up(1)(d) ?? (d.print_jobs ? 'quiet: no paper' : null) }),
  t('dry-run', async (h) => { await open(h); await open(h, 2); await inv(h); await inv(h, { pay: { created_at: OLD } }); await inv(h, { bid: 2 }) }, { run: [[RP, '--dry-run']], writes: false }),
  t('paid-link', async (h) => { await open(h); await inv(h, { pay: { method: 'Paymob', created_at: OLD }, link: { paid_at: OLD } }); await inv(h, { pay: { method: 'Paymob' }, link: {} }) }, { expect: up(2) }),
  t('link-that-does-not-count', async (h) => { await open(h, 1, '2026-06-01 00:00:00'); for (const link of [{ expires_at: '2026-06-10 10:59:59' }, { cancelled_at: FRESH }, { paid_at: null }, { paid_at: '2026-05-31 23:59:59' }, { customer_payment_id: null }, { status: 'pending' }]) await inv(h, { pay: { method: 'Paymob' }, link }) }, { writes: false }),
  t('link-paid-exactly-at-expiry-and-at-opening', async (h) => { await open(h, 1, FRESH); await inv(h, { pay: { method: 'Paymob' }, link: { expires_at: FRESH } }) }, { expect: up(1) }),
  t('link-older-than-cash', async (h) => { await open(h); const a = await inv(h, { amount: '5.000', pay: { created_at: '2026-06-10 11:30:00' }, link: { paid_at: FRESH } }); const p = await h.ins('customer_payments', { business_id: 1, customer_id: a.c.id, number: 'RC-Z', amount: 5, method: 'Paymob', occurred_at: '2026-06-10', created_at: FRESH }); await h.ins('customer_payment_allocations', { customer_payment_id: p.id, customer_invoice_id: a.r.id, amount: 5 }) }),
  t('opened-after-payment', async (h) => { await open(h, 1, '2026-06-10 11:00:01'); await inv(h) }, { writes: false }),
  t('not-fully-paid', async (h) => { await open(h); await inv(h, { amount: '9.999' }); await inv(h, { pay: { cancelled_at: FRESH } }); await inv(h, { pay: { cheque_status: 'مرتجع' } }); await inv(h, { i: { status: 'ملغاة' } }); await inv(h, { i: { status: 'مسودة' } }) }, { writes: false }),
  t('notes-change-what-is-owed', async (h) => { await open(h); const a = await inv(h, { amount: '7.000' }); await h.ins('customer_credit_notes', { business_id: 1, customer_invoice_id: a.r.id, number: 'CN-1', amount: '3.000' }); const b = await inv(h); await h.ins('customer_debit_notes', { business_id: 1, customer_invoice_id: b.r.id, number: 'DN-1', amount: '1.000' }) }, { expect: up(1) }),
  t('invoice-of-orders', async (h) => { await open(h); const a = await inv(h); const o = await h.ins('orders', { business_id: 1, number: 'O1', status: 'مكتمل' }); await h.ins('customer_invoice_orders', { customer_invoice_id: a.r.id, order_id: o.id }) }, { writes: false }),
  t('zero-invoice', async (h) => { await open(h); await inv(h, { pay: null, i: { total: 0, issued_by_at: FRESH } }); await inv(h, { pay: null, i: { total: 0, issued_by_at: null } }) }, { expect: up(1) }),
  t('already-active', async (h) => { await open(h); await inv(h, { prep: { activated_at: OLD, status: 'مؤكّد' } }) }, { writes: false }),
  t('paper-goes-to-the-branch-printer', async (h) => {
    await open(h); const b = (await h.q('select id from branches where business_id=1 limit 1'))[0] ?? (await h.ins('branches', { business_id: 1, name: 'ف' }))
    for (const [k, d, p] of [['a', { status: 'معطل' }, {}], ['b', {}, { active: false }], ['c', {}, { type: 'درج نقدي' }], ['d', {}, { auto_print_customer_invoices: false }], ['e', {}, {}], ['f', {}, {}]]) { const dev = await h.ins('pos_devices', { business_id: 1, branch_id: b.id, name: k, token_hash: k, status: 'نشط', ...d }); await h.ins('pos_peripherals', { business_id: 1, pos_device_id: dev.id, name: 'ط', type: 'طابعة', auto_print_customer_invoices: true, active: true, ...p }) }
    await inv(h, { prep: { branch_id: b.id } })
  }, { expect: (d) => (d.print_jobs.inserted[0].pos_device_id ? null : 'a device') }),
  t('paper-already-there', async (h) => { await open(h); const a = await inv(h); await h.ins('print_jobs', { business_id: 1, kind: 'customer_invoice_internal', subject_type: 'customer_invoice_preparation', subject_id: a.x.id, dedupe_key: 'customer-invoice-internal:' + a.x.id }) }, { expect: (d) => (d.print_jobs ? 'no second paper' : null) }),
  t('two-at-once', async (h) => { await open(h); for (let i = 0; i < 5; i++) await inv(h) }, { run: [{ parallel: [[RP], [RP]] }], unordered: true, maskOut: () => '', expect: up(5) }),
  t('over-a-hundred', async (h) => { await open(h); for (let i = 0; i < 103; i++) await inv(h, { pay: { created_at: OLD }, prep: { scheduled_for: '2026-07-01' } }) }, { expect: up(103) }),
  t('shop-with-whatsapp-task-notices', async (h) => { await open(h, 5); await inv(h, { bid: 5 }) }, { debt: { why: 'the shop has invoice-task WhatsApp notices (WHATSAPP_INVOICE_TASK_NOTICES_BUSINESSES): WhatsAppAutomation::handlePreparation belongs to T11 — left untouched for Laravel', node: (d) => (d.customer_invoice_preparations || d.print_jobs ? 'must be left untouched' : null) } }),
  t('invoice-of-a-whatsapp-order', async (h) => { await open(h); const a = await inv(h); const conn = await h.ins('whatsapp_connections', { business_id: 1 }).catch(() => null); const chat = conn && (await h.ins('whatsapp_chats', { business_id: 1, whatsapp_connection_id: conn.id, customer_phone: '96890000000' }).catch(() => null)); if (!chat) throw new Error('seed'); await h.ins('whatsapp_order_sessions', { business_id: 1, chat_id: chat.id, customer_phone: '96890000000', state: 'awaiting_payment', customer_invoice_id: a.r.id }) }, { debt: { why: 'the invoice came from a WhatsApp order: WhatsAppOrders::prepared belongs to T11 — left untouched for Laravel', node: (d) => (d.customer_invoice_preparations ? 'must be left untouched' : null) } }),
]
