// أدواتُ الاستدراك اليدويّة
const BS = 'finance:backfill-sales', RI = 'finance:repair-order-income', BC = 'finance:backfill-collections', SL = 'finance:post-missing-stock-losses', GR = 'finance:post-missing-goods-receipts', RB = 'inventory:repair-balance'
const NOW = '2026-03-11 10:00:00', OLD = '2026-01-01'
const t = (cmd, name, setup, extra = {}) => ({ name: `${cmd}/${name}`, now: NOW, run: [[cmd], [cmd]], setup, allow: [/doc≠entry/], stock: false, ...extra })
const n = (d, table, want) => ((d[table]?.inserted.length ?? 0) === want ? null : `expected ${want} ${table}, got ${d[table]?.inserted.length ?? 0}`)
const clear = (h) => h.q('delete from order_items; delete from transactions; delete from orders')
const order = async (h, o = {}) => { const k = (await h.q('select count(*)::int n from orders'))[0].n; return h.ins('orders', { business_id: 1, number: 'B-' + k, status: 'مكتمل', total: '10.500', tax: '0.500', ordered_at: '2026-02-10 10:00:00', is_held: false, ...o }) }
const tx = (h, o) => h.ins('transactions', { business_id: 1, reference: 'T', amount: 1, type: 'دخل', ...o })
const orders = async (h) => {
  await clear(h); await order(h, { customer_name: 'سعيد', employee_name: 'علي', payment_method: 'بطاقة' }); await order(h, { ordered_at: null, created_at: '2026-02-01 09:00:00', tax: 0 }); await order(h, { status: 'ملغي' }); await order(h, { is_held: true }); await order(h, { business_id: 2, total: '0' })
  await tx(h, { order_id: (await order(h)).id }); await tx(h, { order_id: (await order(h)).id, deleted_at: OLD }); await tx(h, { order_id: (await order(h)).id, type: 'مصروف' })
}
const pay = async (h, o = {}, invs = [{}], bid = 1) => {
  const k = (await h.q('select count(*)::int n from customer_payments'))[0].n, c = await h.customer(bid, { name: 'ليلى' })
  const p = await h.ins('customer_payments', { business_id: bid, customer_id: c.id, number: 'RC-' + k, amount: '10.000', method: 'نقدي', occurred_at: '2026-02-05', ...o })
  for (const { alloc = '10.000', orders: ofOrder, ...i } of invs) { const m = (await h.q('select count(*)::int n from customer_invoices'))[0].n; const inv = await h.ins('customer_invoices', { business_id: bid, customer_id: c.id, number: 'CI-' + m, status: 'صادرة', total: '10.000', ...i }); await h.ins('customer_payment_allocations', { customer_payment_id: p.id, customer_invoice_id: inv.id, amount: alloc }); if (ofOrder) await h.ins('customer_invoice_orders', { customer_invoice_id: inv.id, order_id: (await order(h)).id }) }
  return { p, c }
}
const A = [[BC, '--apply'], [BC, '--apply']]
const loss = (h, o = {}) => h.ins('expenses', { business_id: 1, type: 'فاقد جرد', description: 'فاقد ورد', amount: '4.250', method: 'قيد داخلي', spent_at: '2026-02-20', ...o })
const po = async (h, o = {}, items = [{ received_quantity: 5 }]) => { const k = (await h.q('select count(*)::int n from purchase_orders'))[0].n; const r = await h.ins('purchase_orders', { business_id: 1, number: 'PO-' + k, ...o }); for (const { bare, ...i } of items) { const p = bare ? null : await h.ins('products', { business_id: r.business_id, name: 'خام', price: 1, cost: 1, quantity: 0 }); await h.ins('purchase_order_items', { purchase_order_id: r.id, product_id: p?.id ?? null, name: 'خام', cost: '1.111', quantity: 10, received_quantity: 0, ...i }) } return r }
const acc = async (h, key) => (await h.q('select id from accounts where business_id=1 and system_key=$1', [key]))[0].id
const entry = async (h, type, id, debit) => { const k = (await h.q('select count(*)::int n from journal_entries'))[0].n; const j = await h.ins('journal_entries', { business_id: 1, number: 'JV-' + String(700 + k).padStart(6, '0'), entry_date: '2026-02-01', description: 'x', sourceable_type: type, sourceable_id: id, posted: true }); await h.ins('journal_lines', { journal_entry_id: j.id, account_id: await acc(h, 'inventory'), debit, credit: 0 }); await h.ins('journal_lines', { journal_entry_id: j.id, account_id: await acc(h, 'payable'), debit: 0, credit: debit }) }
const branch = async (h, bid = 1, o = {}) => h.ins('branches', { business_id: bid, name: 'فرع', ...o })
const item = async (h, quantity, shelves, o = {}) => { const p = await h.ins('products', { business_id: 1, name: 'ورد جوري', sku: 'S1', price: 1, cost: 1, quantity, ...o }); for (const [b, q] of shelves) await h.ins('branch_stocks', { business_id: p.business_id, branch_id: b.id, product_id: p.id, quantity: q }); return p }
const bare = (h) => h.q(`update branches set deleted_at='2026-01-01'`)
export default [
  t(BS, 'nothing', clear, { writes: false }), t(BS, 'typical', orders, { expect: (d) => n(d, 'transactions', 4) }), t(BS, 'one-shop', orders, { run: [[BS, '--business=2']], expect: (d) => n(d, 'transactions', 1) }),
  t(BS, 'pages', async (h) => { await clear(h); for (let i = 0; i < 205; i++) await order(h) }, { run: [[BS]], expect: (d) => n(d, 'transactions', 205) }),
  t(RI, 'nothing', clear, { writes: false }), t(RI, 'typical', orders, { expect: (d) => n(d, 'transactions', 5) }), t(RI, 'one-shop', orders, { run: [[RI, '--business=2']] }), t(RI, 'dry', orders, { run: [[RI, '--dry-run']], writes: false }),
  t(RI, 'pages', async (h) => { await clear(h); for (let i = 0; i < 203; i++) await order(h, { total: '1111.111' }) }, { run: [[RI]], expect: (d) => n(d, 'transactions', 203) }),

  t(BC, 'dry-by-default', async (h) => { await pay(h) }, { run: [[BC], [BC, '--apply', '--dry-run']], writes: false }),
  t(BC, 'typical', async (h) => { await pay(h); await pay(h, { external_reference: 'X9', method: 'تحويل' }, [{ alloc: '4.000' }, { alloc: '3.500' }]); await pay(h, {}, [{}], 2) }, { run: A, expect: (d) => n(d, 'transactions', 3) }),
  t(BC, 'arabic', async (h) => { await pay(h, { external_reference: 'X9' }) }, { run: A, locale: 'ar' }),
  t(BC, 'skips', async (h) => { await pay(h, { cancelled_at: OLD }); await pay(h, { method: ' شيك ', cheque_status: 'تحت التحصيل' }); await pay(h, { method: 'شيك', cheque_status: 'مرتجع' }); await pay(h, {}, [{ orders: true }]); await pay(h, {}, []); const { p } = await pay(h); await tx(h, { customer_payment_id: p.id, deleted_at: OLD }) }, { run: A, writes: false }),
  t(BC, 'cleared-cheque-and-its-entry', async (h) => { const { p } = await pay(h, { method: 'شيك', cheque_status: 'محصَّل', cheque_settled_at: '2026-02-25 11:30:00' }); for (const source of ['تحصيل شيك', 'تحصيل عميل', 'تحصيل شيك']) await h.ins('journal_entries', { business_id: 1, number: 'JV-' + source.length + Math.trunc((await h.q('select count(*) n from journal_entries'))[0].n), entry_date: '2026-02-25', description: 'x', source, sourceable_type: 'App\\Models\\CustomerPayment', sourceable_id: p.id }) }, { run: A }),
  t(BC, 'today-takes-the-time', async (h) => { await pay(h, { occurred_at: '2026-03-11' }); await pay(h, { occurred_at: '2026-03-12' }) }, { run: A }),
  t(BC, 'capped-by-the-payment-and-half-orders', async (h) => { await pay(h, { amount: '6.000' }, [{ alloc: '10.000' }]); await pay(h, {}, [{ alloc: '2.000' }, { alloc: '8.000', orders: true }]) }, { run: A }),
  t(BC, 'customer-gone-and-long-text', async (h) => { const { c } = await pay(h, { external_reference: 'م'.repeat(80) }); await h.q(`update customers set deleted_at='2026-01-01' where id=$1`, [c.id]) }, { run: [[BC, '--apply', '--business=1']] }),

  t(BC, 'long-description-is-cut', async (h) => { const { c } = await pay(h); await h.q('update customers set name=$2 where id=$1', [c.id, 'ن'.repeat(255)]) }, { run: A }),

  t(SL, 'nothing', async () => {}, { writes: false }), t(SL, 'typical', async (h) => { await loss(h); await loss(h, { amount: 0 }); await loss(h, { deleted_at: OLD }); await loss(h, { type: 'إيجار' }); await loss(h, { business_id: 2, spent_at: null, description: null }) }, { expect: (d) => n(d, 'journal_entries', 2) }),
  t(SL, 'dry', async (h) => { await loss(h); await loss(h, { amount: '1000.000' }) }, { run: [[SL, '--dry-run']], writes: false }), t(SL, 'one-shop', async (h) => { await loss(h); await loss(h, { business_id: 2 }) }, { run: [[SL, '--business=2']], expect: (d) => n(d, 'journal_entries', 1) }),
  t(SL, 'closed-books-stop-it', async (h) => { await h.setting(1, 'books_closed_through', '2026-02-25'); await loss(h, { spent_at: '2026-02-26' }); await loss(h); await loss(h, { business_id: 2 }) }, { maskOut: () => '', expect: (d, o) => (o[0].code === 1 ? n(d, 'journal_entries', 1) : 'exit 1') }),
  t(SL, 'unbalanced-ledger-is-said', async (h) => { await loss(h); const j = await h.ins('journal_entries', { business_id: 2, number: 'JV-9', entry_date: OLD, description: 'x' }); await h.ins('journal_lines', { journal_entry_id: j.id, account_id: await acc(h, 'cash'), debit: '1.500', credit: 0 }) }, { allow: [/unbalanced|doc≠entry/] }),

  t(GR, 'nothing', async (h) => { await po(h, {}, [{ received_quantity: 0 }]) }, { writes: false }),
  t(GR, 'typical', async (h) => { const s = await h.ins('suppliers', { business_id: 1, name: 'مورّد' }); await po(h, { supplier_id: s.id }); await po(h, { supplier_name: 'اسمٌ محفوظ' }, [{ received_quantity: 3 }, { received_quantity: 2, bare: true }]); await po(h, { business_id: 2 }) }, { expect: (d) => n(d, 'journal_entries', 3) }),
  t(GR, 'discount-shares', async (h) => { await po(h, {}, [{ received_quantity: 3, discount: '1.000' }, { received_quantity: 12, discount: '0.333' }, { received_quantity: 2, quantity: 0, discount: '1.000' }]) }),
  t(GR, 'already-in-the-books', async (h) => { const a = await po(h), b = await po(h), c = await po(h), e = await po(h); const g = await h.ins('goods_receipt_notes', { business_id: 1, purchase_order_id: a.id, number: 'G1', received_at: '2026-02-02 10:00:00', status: 'معتمد' }); await entry(h, 'App\\Models\\GoodsReceiptNote', g.id, '5.555'); const sup = await h.ins('suppliers', { business_id: 1, name: 'م' }); const i = await h.ins('supplier_invoices', { business_id: 1, supplier_id: sup.id, purchase_order_id: b.id }); await entry(h, 'App\\Models\\SupplierInvoice', i.id, '2.000'); await entry(h, 'App\\Models\\PurchaseOrder', c.id, '9.000'); await h.ins('goods_receipt_notes', { business_id: 1, purchase_order_id: e.id, number: 'G2', received_at: '2026-02-03 10:00:00', status: 'معتمد' }); await h.ins('goods_receipt_notes', { business_id: 1, purchase_order_id: e.id, number: 'G3', received_at: '2026-02-09 10:00:00', status: 'مرفوض' }) }, { expect: (d) => n(d, 'journal_entries', 2) }),
  t(GR, 'dry-and-arabic', async (h) => { await po(h) }, { run: [[GR, '--dry-run'], [GR, '--business=1']], locale: 'ar' }),

  t(RB, 'nothing', async (h) => { const b = await branch(h); await item(h, 5, [[b, 5]]); await item(h, 9, []) }, { writes: false, run: [[RB, '--business=1']] }),
  t(RB, 'typical', async (h) => { await bare(h); const a = await branch(h), b = await branch(h); await item(h, 9, [[a, 2], [b, 3]]); await item(h, 1, [[a, 2], [b, 3]]); await item(h, 4, [[a, 5]]); await item(h, 7, [[b, 3]], { name: 'n' }); await item(h, -2, [[a, 0]]); await item(h, 3, [[a, 1]], { deleted_at: OLD }) }, { expect: (d) => n(d, 'inventory_movements', 3) }),
  t(RB, 'shop-without-a-branch', async (h) => { const b = await branch(h); await item(h, 9, [[b, 2]]); await bare(h) }, { writes: false }),
  t(RB, 'dry', async (h) => { const b = await branch(h); await item(h, 9, [[b, 2]]) }, { run: [[RB, '--dry-run']], writes: false }),
  t(RB, 'other-shop-and-arabic', async (h) => { await bare(h); const a = await branch(h), b = await branch(h, 2); await item(h, 9, [[a, 2]]); await item(h, 9, [[b, 2]], { business_id: 2 }) }, { run: [[RB, '--business=2']], locale: 'ar', expect: (d) => n(d, 'inventory_movements', 1) }),
]
