// C9 — السياساتُ المحاسبيّة مفتوحةً، على مشتريات الموقع: ما تقرؤه الواجهةُ منها سياستان (السعرُ المتّفق عليه، والعمولةُ قبل الضريبة)، وكلتاهما
// غيرُ متاحةٍ في main. تُتاحان هنا في نسخة الاختبار وحدها على النظامين ثمّ تعود الشيفرةُ كما كانت؛ ويُقارَن كلُّ جدولٍ وقيد.   node c9/policies.mjs
//   وبعدها طفرتان: المحلّلُ القديم (يرمي على ‎\\T‎ و‎P‎ فتُقرأ السياسةُ مطفأةً) يجب أن يُكشف؛ وعجزُ المكتبة يجب أن يُسمع (500) لا أن يُطفئ السياسة.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { live } from './mutlive.mjs'
import { print, run, side } from './runner.mjs'
import { id, N, POC, q, world } from './world.mjs'
const PHP = resolve(POC, 'laravel-ref/app/Support/AccountingPolicies.php'), GEN = readFileSync(resolve(POC, 'server/app/website/front/generated/classes/AccountingPolicies.ts'), 'utf8'), php = readFileSync(PHP, 'utf8'), KEYS = ['boutique_agreed_price', 'boutique_commission_before_vat']
/** «available» في مدخل المفتاح وحده */
const open = (text, key, from, to) => { const i = text.indexOf(key), j = text.indexOf(from, i); if (i < 0 || j < 0) throw new Error(key); return [text.slice(i, j + from.length), text.slice(i, j) + to] }
const opened = KEYS.reduce((t, k) => { const [a, b] = open(t, `'${k}' => [`, "'available' => false", "'available' => true"); return t.replace(a, () => b) }, php)
const edits = KEYS.map((k) => ['website/front/generated/classes/AccountingPolicies.ts', ...open(GEN, `["${k}", R.m(`, '["available", false]', '["available", true]')])
const day = (n) => new Date(Date.now() + 4 * 3600e3 + n * 86400e3).toISOString().slice(0, 10), set = (o) => Object.entries(o).flatMap(([k, v]) => [`delete from settings where business_id = 5 and key = '${k}'`, `insert into settings (business_id, key, value) values (5, '${k}', '${v}')`])
const scenarios = () => {
  const S = [], shop = ['update businesses set boutiques_enabled = true, boutique_components_enabled = true where id = 5', 'update products set quantity = 500 where business_id = 5', 'update branch_stocks set quantity = 500 where business_id = 5'], post = (path, body) => ({ method: 'POST', path: '/s/ribbon' + path, body, headers: { Accept: 'application/json' } })
  const buy = (items, x = {}) => post('/checkout', { items, name: 'Sara Ali', phone: '91112233', fulfil: 'delivery', area: 'الخوير', address: 'Street 5, house 9', date: day(1), pay: 'cod', ...x })
  const agree = (price, from = -5, to = null, product = id.s_bp) => `insert into boutique_price_agreements (business_id, boutique_id, product_id, price, starts_on, ends_on, reference, created_at, updated_at) select 5, boutique_id, id, ${price}, '${day(from)}', ${to === null ? 'null' : `'${day(to)}'`}, 'c9', now(), now() from products where id = ${product}`
  const at = (k, v) => set({ [`accounting_policy.${k}`]: v }), P = KEYS[0], V = KEYS[1], vat = (mode) => set({ vat_enabled: '1', vat_rate: '5', tax_mode: mode }), add = (name, before, steps = buy([{ id: id.s_bp, qty: 3 }]), more = {}) => S.push({ name, as: 'visitor', steps: [steps].flat(), before: [...shop, ...before], ...more })
  for (const [n, v] of [['+04:00', '2026-01-02T03:04:05+04:00'], ['Z', '2026-01-02T03:04:05Z'], ['-05:30', '2026-01-02T03:04:05-05:30'], ['مستقبل', '2099-01-01T00:00:00+04:00'], ['بلا منطقة', '2026-01-02T03:04:05'], ['شهر 13', '2026-13-40T03:04:05+04:00'], ['نصّ', 'on'], ['فارغ', '']]) {
    add(`السعرُ المتّفق عليه منذ ${n}`, [agree('6.125'), ...at(P, v)]); add(`العمولةُ قبل الضريبة منذ ${n}`, [...vat('inclusive'), ...at(V, v)])
  }
  const on = '2026-01-02T03:04:05+04:00'
  add('السعرُ والعمولةُ معًا', [agree('6.125'), ...vat('inclusive'), ...at(P, on), ...at(V, on)]); add('قبل الضريبة والسعرُ غيرُ شامل', [...vat('exclusive'), ...at(V, on)])
  add('السعرُ بكوبون', [agree('6.125'), ...at(P, on)], buy([{ id: id.s_bp, qty: 3 }], { promo: 'WEB10' })); add('السعرُ المؤقّت انتهى', [agree('6.125', -9, -2), ...at(P, on)]); add('دائمان: الأحدثُ يغلب', [agree('6.125', -9), agree('5.777', -1), ...at(P, on)]); add('سعرٌ يأكله الخصم', [agree('999'), ...at(P, on)], buy([{ id: id.s_bp, qty: 1 }], { promo: 'WEB10' }))
  add('وصفةٌ مادّتُها لبوتيك بالسياستين', [agree('1.375', -5, null, id.s_mat), ...vat('inclusive'), ...at(P, on), ...at(V, on)], buy([{ id: id.s_rec, qty: 2 }])); add('أوقفتها المنصّة', [agree('6.125'), ...at(P, on), `insert into settings (business_id, key, value) values (null, 'accounting_policy_kill.${P}', '1')`]); add('التسعير', [agree('6.125'), ...at(P, on)], post('/quote', { items: [{ id: id.s_bp, qty: 3 }] }))
  return S
}
/** تقريبُ حصّة البوتيك على كلّ بند — المتاحةُ للمتاجر اليوم. لا تُقرأ لحظةَ البيع بل عند التسوية: مبيعاتٌ من الموقع ثمّ ورقةُ البوتيك (مسارُ C14) */
const settling = () => {
  const month = day(0).slice(0, 7), B = `/admin/products/boutiques/${id.s_bq}`, buy = (qty, x = {}) => ({ method: 'POST', path: '/s/ribbon/checkout', headers: { Accept: 'application/json' }, body: { items: [{ id: id.s_bp, qty }], name: 'Sara Ali', phone: '91112233', fulfil: 'delivery', area: 'الخوير', address: 'Street 5, house 9', date: day(1), pay: 'cod', ...x } })
  const done = { sql: "update orders set status = 'مكتمل', payment_status = 'مدفوع', ordered_at = date_trunc('month', now() at time zone 'Asia/Muscat') + interval '1 hour' where business_id = 5 and client_uuid is distinct from 'x'" }
  // مبالغُ تفترق فيها القاعدتان: ‎12.35%‎ من 1.115 و3.345 …
  // واتساب مطفأ: مستمعُه مسجَّلٌ مرّتين في Laravel فيستهلك رقمًا من تسلسل الرسائل لكلّ طلب (الفرق ح)، ورسائلُ الشراء مقيسةٌ في سيناريوهاتها
  const shop = (rate) => ['update businesses set boutiques_enabled = true, boutique_components_enabled = true, whatsapp_enabled = false where id = 5', `update boutiques set commission_rate = ${rate} where id = ${id.s_bq}`, `update products set price = 1.115, quantity = 500 where id = ${id.s_bp}`, 'update branch_stocks set quantity = 500 where business_id = 5']
  const on = (v) => (v === null ? [] : set({ 'accounting_policy.boutique_line_rounding': v })), S = [], vat = set({ vat_enabled: '1', vat_rate: '5', tax_mode: 'inclusive' })
  for (const [n, v] of [['مطفأة', null], ['مفتوحة +04:00', '2026-01-02T03:04:05+04:00'], ['مفتوحة Z', '2026-01-02T03:04:05Z'], ['لا تُقرأ', '2026-01-02 03:04:05'], ['مستقبل', '2099-01-01T00:00:00+04:00']]) for (const [k, more, rate] of [['', [], 12.35], [' بضريبةٍ شاملة', vat, 33.33]])
    S.push({ name: `تسوية${k}: ${n}`, as: 'visitor', before: [...shop(rate), ...more, ...on(v)], must: 'boutique_settlements', steps: [buy(1), buy(1), buy(3), buy(1, { promo: 'WEB10' }), buy(5), done, { as: 'admin_e', method: 'GET', path: `${B}?period=${month}` }, { as: 'admin_e', method: 'POST', path: `${B}/settle`, body: { period: month } }, { as: 'admin_e', method: 'POST', path: `${B}/settle`, body: { period: month } }] })
  // وطلبُ الموقع لم يُدفع ففُوتر («فوترةُ الشهر» على صاحبه)، ثمّ حُصّلت ورقتُه أو لم تُحصَّل، ثمّ ورقةُ البوتيك: لا يُعدّ البيعُ مرّتين ولا يتبدّل نصيبُه
  const unpaid = { sql: "update orders set status = 'مكتمل', payment_status = 'غير مدفوع', ordered_at = date_trunc('month', now() at time zone 'Asia/Muscat') + interval '1 hour' where business_id = 5 and customer_id = (select max(id) from customers where business_id = 5 and phone like '%91115577')" }
  const mine = "from customers c where business_id = 5 and phone like '%91115577' order by id desc limit 1", who = async (q) => (await q(`select id ${mine}`))[0].id, orders = async (q) => (await q("select id from orders where customer_id = $1 and payment_status = 'غير مدفوع' order by id", [await who(q)])).map((x) => Number(x.id))
  const bill = { as: 'admin_e', method: 'POST', path: async (q) => `/admin/finance/receivables/${await who(q)}/bill`, ask: async (q) => ({ order_ids: await orders(q), po_number: 'PO-9' }) }
  const collect = (part) => ({ as: 'admin_e', method: 'POST', path: '/admin/customer-payments', ask: async (q) => { const [v] = await q('select id, customer_id, total from customer_invoices where business_id = 5 order by id desc limit 1'); return { request_key: '00000000-0000-4000-8000-00000000c9c9', customer_id: Number(v.customer_id), customer_invoice_id: Number(v.id), amount: (Number(v.total) * part).toFixed(3), method: 'نقدي' } } })
  const sheet = [{ as: 'admin_e', method: 'GET', path: `${B}?period=${month}` }, { as: 'admin_e', method: 'POST', path: `${B}/settle`, body: { period: month } }], P = { phone: '91115577' }, sold = [buy(1, P), buy(1, P), buy(3, P), buy(1, { ...P, promo: 'WEB10' }), buy(5, P)]
  if (/routes_c7/.test(readFileSync(resolve(POC, 'server/start/routes.ts'), 'utf8'))) for (const [n, v] of [['مطفأة', null], ['مفتوحة', '2026-01-02T03:04:05+04:00']]) for (const [k, more, rate] of [['', [], 12.35], [' بضريبةٍ شاملة', vat, 33.33]]) for (const [w, pays] of [['لم تُحصَّل', []], ['حُصّلت', [collect(1)]], ['حُصّل بعضُها', [collect(0.4)]]])
    S.push({ name: `فوترةٌ ثمّ تسوية${k}: ${n}، ${w}`, as: 'visitor', before: [...shop(rate), ...more, ...on(v)], must: 'customer_invoices', steps: [...sold, unpaid, bill, ...pays, ...sheet, bill] })
  return S
}
let failed = 0, wrote = 0
await world(['visitor', 'admin_e'], async () => {
  if (/routes_c14/.test(readFileSync(resolve(POC, 'server/start/routes.ts'), 'utf8'))) {
    let bad = 0; const S = settling(), net = {}
    for (const d of S) { const r = await run(d); if (!r.ok) { bad++; print(r) } net[d.name] = JSON.stringify(await q('select s.gross, s.commission, s.net, (select json_agg(json_build_array(a.system_key, l.debit, l.credit) order by l.id) from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id where e.business_id = 5 and l.account_id is not null and e.source not in (\'مبيعات\', \'تكلفة مبيعات\')) as lines from boutique_settlements s order by s.id desc limit 1').catch((e) => String(e.message))) }
    for (const [k, v] of Object.entries(net)) console.log(`    ${k} ⇒ ${v}`)
    for (const [a, b] of [['تسوية: مطفأة', 'تسوية: مفتوحة +04:00'], ['فوترةٌ ثمّ تسوية: مطفأة، حُصّلت', 'فوترةٌ ثمّ تسوية: مفتوحة، حُصّلت']]) if (net[a] !== undefined && net[a] === net[b]) { bad++; console.log('  ✗ السياسةُ لا تبدّل الورقة') }
    if (bad) failed++; console.log(`${bad ? 'FAIL' : 'PASS'}  [c9] تقريبُ حصّة البوتيك على مبيعات الموقع حتّى التسوية — ${S.length} سيناريو، ${bad} مختلف`)
  } else console.log('SKIP  [c9] تسويةُ البوتيك: مسارُ C14 غيرُ مركَّب')
  if (process.argv.includes('--settle')) return
  writeFileSync(PHP, opened); process.on('exit', () => writeFileSync(PHP, php))
  const S = scenarios(), prints = []
  await live([], async () => { for (const d of S) { const r = await run(d); if (!r.ok) { failed++; print(r) } if (/orders\+1/.test(r.wrote)) wrote++; prints.push(JSON.stringify((await q("select boutique_policy, boutique_commission, boutique_vat_rate, boutique_share from order_items order by id desc limit 1").catch(() => q('select to_jsonb(i) - array[\'id\',\'order_id\',\'created_at\',\'updated_at\'] x from order_items i order by id desc limit 1')))[0])) } }, edits)
  const kinds = new Set(prints).size; if (kinds < 4) { failed++; console.log(`  ✗ السياساتُ لا تبدّل البنود: ${kinds} أشكال`) }
  console.log(`${failed ? 'FAIL' : 'PASS'}  [c9] السياساتُ المحاسبيّة مفتوحة — ${S.length} سيناريو (${wrote} كتب طلبًا، و${kinds} أشكالٍ لبند البوتيك)، ${failed} مختلف`)
  const C = 'runtime/carbon.ts' /* نسخةٌ واحدة للثلاثة */, head = '  static createFromFormat(f: string, x: any, _tz: any = null): Carbon | null {\n', probe = S.filter((d) => /\+04:00$/.test(d.name))
  await live([], async () => { let seen = 0; for (const d of probe) if (!(await run(d)).ok) seen++; if (seen !== probe.length) failed++; console.log(`${seen === probe.length ? 'PASS' : 'FAIL'}  [c9] طفرةُ المحلّل القديم — كُشفت في ${seen} من ${probe.length}`) }, [...edits, [C, head, head + "    if (/P$/.test(f)) throw new PhpError('InvalidArgumentException', 'Not enough data available to satisfy format')\n"]])
  await live([], async () => { let loud = 0; for (const d of probe) { const n = await side(N, d); if (n.replies[0].status === 500 && !n.rows.orders) loud++ } if (loud !== probe.length) failed++; console.log(`${loud === probe.length ? 'PASS' : 'FAIL'}  [c9] عجزُ المكتبة يُسمع: 500 بلا كتابة في ${loud} من ${probe.length}`) }, [...edits, [C, "      P: '(Z|[+-]\\\\d{2}:?\\\\d{2})',\n", '']])
})
process.exit(failed ? 1 : 0)
