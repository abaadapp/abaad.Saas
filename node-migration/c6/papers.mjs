// C6 — الصفحاتُ التي تعرض ورقةً (الفاتورة، ونموذجُ الإنشاء، والإشعاران، والسند) في مواقف مبذورة: كلُّ موقفٍ من لقطةٍ واحدة، والخصائصُ كلُّها وHTML الورقة بايتًا ببايت.
//   node c6/papers.mjs [جزء من اسم الموقف]
import { compareResponses, gaps } from '../auto/lib.mjs'
import { actor, fetchPage, id, L, N, patch, q, state, world } from './world.mjs'
const want = (import.meta.main && process.argv[2]) || '', gp = gaps(), I = '/admin/customer-invoices'
const set = (key, value, bid = 1) => [`delete from settings where business_id = ${bid} and key = '${key}'`, `insert into settings (business_id, key, value) values (${bid}, '${key}', '${value}')`]
export const situations = () => {
  const v = id.invoice, all = [...Object.values(v), 999999].map((x) => `${I}/${x}`), one = (...k) => k.map((x) => `${I}/${v[x]}`)
  const order = (n, on, total = 50) => [`insert into orders (business_id, branch_id, number, total, tax, subtotal, status, ordered_at) values (1, ${id.b2}, 'C6-${n}', ${total}, 2.5, ${total}, 'مكتمل', now())`, ...(on ? [`insert into customer_invoice_orders (customer_invoice_id, order_id) select ${on}, max(id) from orders`] : [])]
  const prep = (inv, more = {}) => { const r = { business_id: 1, customer_invoice_id: inv, branch_id: id.b1, fulfillment_type: "'delivery'", scheduled_for: "now() + interval '3 days'", recipient_name: "'ليلى <b>'", recipient_phone: "'91234567'", delivery_address: "'السيب'", card_message: "'كلّ عام\nوأنتم'", is_gift: 'true', ...more }; return `insert into customer_invoice_preparations (${Object.keys(r)}) values (${Object.values(r)})` }
  const on = 'update businesses set customer_invoice_preparation_enabled = true, customer_invoice_preparation_enabled_at = now()', loyal = [...set('loyalty_enabled', '1'), `update plans set capabilities = '["loyalty"]'`]
  const people = ['admin_a', 'c6_view', 'c6_issue', 'c6_history', 'accountant_a', 'c6_none', 'admin_b', 'support:admin_a']
  const doc = (invoice, total, no, more = '') => `insert into customer_debit_notes (business_id, customer_invoice_id, number, amount, tax_amount, issued_at, reason, created_at) values (1, ${invoice}, '${no}', ${total}, 0.5, current_date, 'فرقُ سعر ${more}', now())`
  return [
    ['كما بُذرت', [], [...all, `${I}/create`, `${I}/create?x=1`, `${I}/${v.part}?link=${id.link.part.id}`, `${I}/${v.today}?link=${id.link.part.id}`, `${I}/${v.today}?link=x`], people],
    ['بالإنجليزيّة', ["update users set locale = 'en'"], [...all, `${I}/create`], ['admin_a', 'admin_b', 'c6_view']],
    ['ورقةُ المتجر', [...set('customer_invoice_language', 'en'), ...set('invoice_language', 'en'), ...set('customer_invoice_display_name', 'اسمٌ آخر & شركاه'), ...set('invoice_display_name', 'اسمٌ آخر'), ...set('tax_mode', 'inclusive'), ...set('vat_rate', '7.5'), `insert into settings (business_id, key, value) values (1, 'default_customer_id', '${id.customer.hotel}') on conflict do nothing`], [...one('late', 'part', 'draft'), `${I}/create`], ['admin_a']],
    ['بلا ضريبة', set('vat_enabled', '0'), [...one('late', 'draft'), `${I}/create`], ['admin_a']],
    ['مرفقات', [`insert into customer_invoice_attachments (business_id, customer_invoice_id, path, name, mime, size) values (1, ${v.part}, 'x/a.pdf', 'عقد "١".pdf', 'application/pdf', 1234), (1, ${v.part}, 'x/b.png', 'b.png', 'image/png', 0)`], one('part'), ['admin_a', 'c6_view', 'c6_issue']],
    ['إشعاراتٌ بطلباتها', [...order(1, v.part), ...order(2, v.part, 7), ...order(3, v.today), `insert into customer_credit_note_orders (business_id, customer_credit_note_id, customer_invoice_id, order_id, mode, amount, reason, linked_by, linked_by_name, created_at) select 1, id, ${v.part}, (select min(id) from orders where number = 'C6-1'), 'later', amount, 'سمّاه لاحقًا', ${id.user.admin_a}, 'مدير', now() from customer_credit_notes where customer_invoice_id = ${v.part} limit 1`], one('part', 'today'), ['admin_a', 'c6_view']],
    ['وطلبُه سُمّي عند الإصدار', [...order(1, v.part), `insert into customer_credit_note_orders (business_id, customer_credit_note_id, customer_invoice_id, order_id, mode, amount, reason, linked_by_name, created_at) select 1, id, ${v.part}, (select max(id) from orders), 'issue', amount, 'x', 'مدير', now() from customer_credit_notes where customer_invoice_id = ${v.part} limit 1`], one('part'), ['admin_a']],
    ['إشعارُ مدين ومراجعات', [doc(v.part, 12.345, 'CDN-000001'), `insert into customer_invoice_revisions (business_id, customer_invoice_id, revision, kind, basis, reason, before, after, changes, total_before, total_after, tax_before, tax_after, paid_at_edit, created_by, created_at) values (1, ${v.part}, 1, 'issued', 'error', 'خطأ', '{}', '{}', '{"fields":[{"field":"notes","from":"a","to":"b"}],"lines":[],"money":{"customer_credit":1.5}}', 300, 312.345, 15, 15.5, 100.1, ${id.user.admin_a}, now()), (1, ${v.part}, 2, 'draft', null, null, '{}', '{}', '{}', 1, 2, 0, 0, 0, null, now())`, `update customer_debit_notes set revision_id = (select min(id) from customer_invoice_revisions)`, `update customer_invoices set revision = 2 where id = ${v.part}`, `update customer_invoices set replaces_invoice_id = ${v.dead} where id = ${v.fresh}`], [...one('part', 'fresh', 'dead'), `${I}/debit-notes/{debit}`, `${I}/credit-notes/{credit}`], ['admin_a', 'c6_view', 'c6_history', 'c6_none', 'admin_b']],
    ['إشعارُ مدينٍ بالإنجليزيّة', [doc(v.today, 5, 'CDN-000001', '<i>'), "update users set locale = 'en'"], [`${I}/debit-notes/{debit}`, `${I}/credit-notes/{credit}`, ...one('today')], ['admin_a']],
    ['السنداتُ والإشعارات', [`update customer_payments set method = 'شيك', cheque_status = 'تحت التحصيل', cheque_due_at = current_date + 9, notes = 'ملاحظة', external_reference = 'CHQ-1' where id = (select min(id) from customer_payments)`], ['/admin/customer-payments/{payments}', '/admin/customer-payments/999999', `${I}/credit-notes/{credits}`, `${I}/credit-notes/999999`, `${I}/debit-notes/999999`], people],
    ['تجهيزٌ مفعّل', [on], [...one('part', 'draft', 'dead', 'paid'), `${I}/create`], ['admin_a', 'c6_view', 'c6_issue']],
    ['تجهيزٌ ينتظر', [on, prep(v.part), prep(v.paid), prep(v.draft, { scheduled_for: "now() - interval '1 day'", fulfillment_type: "'pickup'", is_gift: 'false' }), prep(v.dead)], one('part', 'paid', 'draft', 'dead'), ['admin_a', 'c6_view', 'c6_issue']],
    ['تجهيزٌ بدأ وطُبع', [on, prep(v.paid, { status: "'قيد التجهيز'", activated_at: 'now()', activation_source: "'payment'" }), prep(v.part, { status: "'تم التسليم'", activated_at: 'now()', activation_source: "'manual'", activation_error: "'تعذّر'" }),
      `insert into print_jobs (business_id, branch_id, kind, subject_type, subject_id, dedupe_key, status, attempts, claimed_at, claim_expires_at, created_at, updated_at) select 1, ${id.b1}, 'customer_invoice_internal', 'customer_invoice_preparation', id, 'k' || id, case when customer_invoice_id = ${v.paid} then 'claimed' else 'printed' end, 2, now() - interval '2 hours', now() - interval '1 hour', now(), now() from customer_invoice_preparations`], one('paid', 'part'), ['admin_a', 'c6_view']],
    ['التجهيزُ مطفأٌ وله صفّ', [prep(v.part)], one('part'), ['admin_a']],
    ['ولاء', [...loyal, `insert into point_transactions (business_id, customer_id, type, points, balance_after, customer_invoice_id, customer_payment_id, source_key, created_at) select 1, ${id.customer.hotel}, x.t, x.p, 100, ${v.part}, (select min(id) from customer_payments), x.k, '2026-12-01 10:00:00'::timestamp from (values ('earn', 40, 'a'), ('redeem', -5, 'b'), ('redeem', -9, 'customer-invoice:${v.part}:redeem'), ('adjust', 3, 'customer-invoice:${v.part}:redeem:reverse')) as x(t, p, k)`, `update customer_invoices set loyalty_points = 9, loyalty_discount = 0.9 where id in (${v.part}, ${v.draft})`, `update customer_payment_links set meta = '{"loyalty":"pending"}' where customer_invoice_id = ${v.today}`], [...one('part', 'draft', 'today', 'paid', 'dead'), `${I}/create`], ['admin_a', 'c6_view']],
    ['اعتمادٌ ثنائيّ', set('dual_approval_corrections', '1'), one('asked', 'noted', 'part'), ['admin_a', 'c6_view', 'c6_approves', 'c6_asks']],
    ['متجرٌ بين الشركات', ["update businesses set type = 'مواد كيميائية'"], one('late', 'fresh', 'draft', 'dead'), ['admin_a', 'c6_view']],
    ['روابطُ الدفع', [`update customer_payment_links set status = 'failed', error = 'رُفضت', updated_at = now() where customer_invoice_id = ${v.today}`, `update customer_payment_links set status = 'paid', paid_at = now(), customer_payment_id = (select min(id) from customer_payments) where customer_invoice_id = ${v.part}`, `update payment_gateways set active = false where business_id = 2`], [...one('today', 'part'), `${I}/${v.part}?link=${id.link.over.id}`, `${I}/create`], ['admin_a', 'c6_view', 'admin_b']],
    ['صنفٌ بأشكاله وإضافاته', [`insert into product_variants (business_id, product_id, name, name_en, price, active, sort_order) values (1, ${id.product.ROSE}, 'كبير', 'Large', 15.5, true, 2), (1, ${id.product.ROSE}, 'صغير', null, 9, true, 1), (1, ${id.product.TEN}, 'مطفأ', null, 9, false, 1)`, `insert into addons (business_id, name, name_en, price, active, scope) values (1, 'تغليف', 'Wrap', 1.25, true, 'all'), (1, 'مطفأة', null, 2, false, 'all')`, `insert into customer_invoice_items (customer_invoice_id, addon_id, parent_item_id, description, quantity, unit_price, line_total, sort_order, details) select ${v.part}, null, min(id), 'تغليف', 1, 1.25, 1.25, 9, null from customer_invoice_items where customer_invoice_id = ${v.part}`, `update customer_invoice_items set details = '[{"label":"المقاس","text":"كبير","internal":false},{"label":"سرّي","text":"خلف الباب","internal":true}]' where id = (select min(id) from customer_invoice_items where customer_invoice_id = ${v.part})`, `insert into boutiques (business_id, name, commission_rate) values (1, 'بوتيك ليلى', 12.5)`, `update products set boutique_id = (select max(id) from boutiques) where id = ${id.product.TEN}`], [...one('part'), `${I}/create`], ['admin_a', 'c6_view']],
    ['موظفٌ مربوطٌ بفرع', [`insert into branch_user (user_id, branch_id) values (${id.user.accountant_a}, ${id.b1})`], [...one('late', 'part'), `${I}/create`], ['accountant_a']],
    ['بلا بنكٍ ولا هاتف', ['delete from bank_statement_lines', 'update customer_payments set bank_account_id = null', 'delete from bank_accounts where business_id = 1', "update customers set phone = null, contact_phone = null, address = null, tax_number = null", 'update businesses set phone = null, email = null, city = null, address = null'], [...one('late', 'part', 'gone'), `${I}/create`], ['admin_a']],
  ]
}
if (import.meta.main) {
const PRINTS = 'select status, attempts, failed_at is not null as failed, last_error from print_jobs order by id'
let n = 0
const bad = {}, t0 = Date.now()
await world(['admin_a', 'c6_view', 'c6_issue', 'c6_history', 'accountant_a', 'c6_none', 'admin_b', 'support:admin_a', 'c6_approves', 'c6_asks'], async () => {
  for (const [name, sql, paths, people] of situations().filter(([x]) => x.includes(want))) {
    // «الآن» لحظةٌ واحدة للجانبين: دقيقةٌ تنقلب بينهما ليست فرقًا
    const [{ at }] = await q("select to_char(now(), 'YYYY-MM-DD HH24:MI:SS') as at"), answers = []
    for (const side of [L, N]) {
      await state.restoreBaseline()
      for (const s of sql) await q(s.replaceAll('now()', `timestamp '${at}'`)).catch((e) => (bad[`${name}: بذرةٌ رُفضت`] ??= []).push({ e: e.message, s: s.slice(0, 200) }))
      const ids = async (t) => (await q(`select id from ${t} order by id`)).map((r) => r.id), some = { payments: await ids('customer_payments'), credits: await ids('customer_credit_notes'), debit: (await ids('customer_debit_notes')).slice(0, 1), credit: (await ids('customer_credit_notes')).slice(0, 1) }
      const asks = people.flatMap((who) => paths.flatMap((p) => { const m = /\{(\w+)\}/.exec(p); return m ? some[m[1]].map((x) => p.replace(m[0], x)) : [p] }).map((p) => [who, p])), out = []
      for (let i = 0; i < asks.length; i += 6) out.push(...(await Promise.all(asks.slice(i, i + 6).map(async ([who, p]) => ({ who, p, r: await fetchPage(side, await actor(who), p, { xhr: true }) })))))
      answers.push({ out, prints: JSON.stringify(await q(PRINTS)) })
    }
    const [l, m] = answers
    let wrong = l.prints === m.prints ? 0 : 1
    if (wrong) (bad[`${name}: طباعة`] ??= []).push({ laravel: l.prints, node: m.prints })
    for (const [i, a] of l.out.entries()) {
      const b = m.out[i]
      for (const x of [a, b]) if (x.r.page?.props && 'form_token' in x.r.page.props) x.r.page.props.form_token = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(x.r.page.props.form_token)
      const { diffs, orderOnly } = compareResponses(a.r, b.r, gp)
      n++
      if (diffs.length) wrong++
      for (const d of (a.r.status === b.r.status ? diffs.slice(0, 4) : diffs.slice(0, 1))) (bad[`${name}: ${d.path.replace(/\[\d+\]/g, '[]')}`] ??= []).push({ who: a.who, p: a.p, laravel: String(d.laravel).slice(0, 300), node: b.r.status >= 500 && a.r.status !== b.r.status ? b.r.text.replace(/<(style|script)[\s\S]*?<\/\1>/g, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 300) : String(d.node).slice(0, 300) })
      void orderOnly
    }
    console.log(`${wrong ? 'FAIL' : 'PASS'}  ${name} — ${l.out.length} صفحة [${[...new Set(l.out.map((x) => x.r.status))]}] ${Math.round((Date.now() - t0) / 1000)}s`)
  }
})
for (const [k, v] of Object.entries(bad).slice(0, 25)) console.log(`  ✗ ${v.length}× ${k}`, JSON.stringify(v[0]).slice(0, 900))
console.log(`${Object.keys(bad).length ? 'FAIL' : 'PASS'}  [c6] الصفحاتُ بأوراقها — ${n} مقارنة`)
process.exit(Object.keys(bad).length ? 1 : 0)
}
