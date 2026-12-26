// C8 — الجمود: طلبان في اللحظة نفسها يمسّان الصفوفَ نفسَها بترتيبٍ معكوس. الشيفرةُ تقفلها كلَّها أوّلًا بترتيبٍ واحد فلا يقع؛ ومن نزع قفلًا أسقطت القاعدةُ أحدَهما (40P01) وردّ 500.
// ليُرى لا ليُنتظر: مُطلِقٌ (trigger) في قاعدة الاختبار يُبطئ كلَّ كتابةٍ على الرفّ والكوبون والعميل جزءًا من ثانية، فتتقاطع العمليّتان في كلّ جولة. يُزال بعدها.
//   node c8/deadlocks.mjs [بادئة] [--rounds=8] [--node]   («ممسوك» محدَّدُ التوقيت، والباقي تزاحمٌ حقيقيّ بين طلبين)
import { createHash } from 'node:crypto'
import { db } from '../auto/lib.mjs'
import { loose, side } from './runner.mjs'
import { id, L, N, phoneHash, q, world } from './world.mjs'
const flag = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', rounds = Number(flag('rounds', 8))
const SLOW = ['branch_stocks', 'products', 'coupons', 'customers', 'inventory_movements']
const on = async () => { await off(); await q("create function c8_slow() returns trigger language plpgsql as $f$ begin perform pg_sleep(0.06); return new; end $f$"); for (const t of SLOW) await q(`create trigger c8_slow before insert or update on ${t} for each row execute function c8_slow()`) }
const off = async () => { for (const t of SLOW) await q(`drop trigger if exists c8_slow on ${t}`); await q('drop function if exists c8_slow()') }
const pg = (await import('../server/node_modules/pg/lib/index.js')).default
/** صندوقٌ يبيع في اللحظة نفسها، أقفالُه بترتيب ‎PosController‎ (الرفوف، الكوبون، المتجر، العميل): يمسك ‎take‎ حتّى ينتظره الطلب، ثمّ يطلب ‎then‎. لا صدفةَ في التوقيت: من طلب المتجرَ قبل ما في يد الصندوق وقع في الجمود كلَّ مرّة */
const holding = (take, then) => async (fire) => {
  const till = new pg.Client(db.options); await till.connect()
  try {
    await till.query('begin'); await till.query(take); const mine = (await till.query('select pg_backend_pid() as p')).rows[0].p, reply = fire(); let waited = false
    for (let i = 0; i < 100 && !waited; i++) { await new Promise((r) => setTimeout(r, 50)); waited = (await q('select 1 from pg_stat_activity where $1 = any(pg_blocking_pids(pid))', [mine])).length > 0 }
    let fell = ''; try { for (const s of [then].flat()) await till.query(s); await till.query('commit') } catch (e) { fell = e.code; await till.query('rollback') }
    const r = await reply; return { ...r, status: !waited ? 'لم ينتظر' : fell || r.status }
  } finally { await till.end() }
}
const pairs = () => {
  const gone = (k) => ({ path: `/admin/orders/${id[`n_${k}`] ?? id[`n_p-${k}`]}`, method: 'DELETE', from: '/admin/orders' }), DAY = "update orders set ordered_at = date_trunc('day', now() at time zone 'Asia/Muscat') + interval '5 seconds' where client_uuid like 'c8-%'"
  const less = (k, quantity) => ({ path: `/admin/orders/${id[`n_${k}`]}/items/${id[`i_${k}`][0]}`, method: 'PUT', body: { quantity, reason: 'رُدّت', settle: 'refunded', payment_method: 'نقدي' }, from: '/admin/orders' })
  const till = (as, items, more) => ({ path: '/pos/checkout', method: 'POST', as, xhr: false, headers: { Accept: 'application/json' }, body: { items, payment_method: 'نقدي', client_uuid: `c8-dead-${Date.now()}-${Math.random()}`, ...more }, from: '/pos' })
  const lock = (table, key) => `select id from ${table} where id = ${key} for update`, held = (step, take, then) => [{ ...step, around: holding(take, then) }]
  const NEW = "client_uuid = 'c8-new'", PAY = { path: `/admin/orders/${id['n_p-credit'] ?? id.n_credit}/collect-on-delivery`, method: 'POST', body: { amount: 3.15, method: 'نقدي', request_key: 'key-9' }, from: '/admin/orders' }, ONCE = "select count(*) from customer_payments where request_key = 'key-9' having count(*) <> 1"
  // ‎CustomerPayments::signature‎ للتحصيل نفسِه
  const SIGNED = createHash('sha256').update(JSON.stringify({ business: 1, customer: id.credit_customer, invoices: [id.credit_invoice], amount: 3150, method: 'نقدي' })).digest('hex')
  return [
    // آخرُ رفٍّ يُردّ في كلٍّ منها هو العلبة (الأرقامُ مرتّبة)؛ وفي الوصفة الساقُ (مكوّنُها) ثمّ العلبةُ بندًا
    ...[['items', 'g_box'], ['items', 'g_stem'], ['addon', 'g_box'], ['addon', 'g_stem'], ['recipe', 'g_stem'], ['parts', 'g_box'], ['parts', 'g_stem']].map(([k, g]) => [`ممسوك: إلغاءٌ ${k} والصندوقُ على ${g}`, held(gone(`w-${k}1`), lock('products', id[g]), lock('businesses', 1))]),
    ['ممسوك: إلغاءٌ بكوبون والصندوقُ عليه', held(gone('w-coupon'), "select id from coupons where business_id = 1 and code = 'C8CUT' for update", lock('businesses', 1))],
    ['ممسوك: ردُّ نقاطٍ والصندوقُ على المتجر', held(less('m9', 1), lock('businesses', 5), lock('customers', id.m9_customer)), 'admin_e'],
    // ما يُقرأ تحت القفل: يتغيّر في يد غيره وهو ينتظر، فلا يُكتب فوقه (‎law‎: صفوفٌ لا يجوز أن توجد)
    ['ممسوك: نقلُ طلبٍ يُلغى في اللحظة نفسها', held({ path: `/admin/orders/${id['n_p-new'] ?? id.n_new}/status`, method: 'POST', body: { status: 'مؤكّد' }, from: '/admin/orders' }, `select id from orders where ${NEW} for update`, `update orders set status = 'ملغي' where ${NEW}`), 'admin_a', `select status from orders where ${NEW} and status <> 'ملغي'`],
    ['ممسوك: قبضٌ وفاتورتُه تُلغى', held(PAY, lock('customer_invoices', id.credit_invoice), `update customer_invoices set status = 'ملغاة', cancelled_at = '2026-01-01' where id = ${id.credit_invoice}`), 'admin_a', "select id from customer_payments where request_key = 'key-9'"],
    ['ممسوك: قبضٌ والصندوقُ على المتجر ثمّ العميل', held(PAY, lock('businesses', 1), lock('customers', id.credit_customer)), 'admin_a', ONCE],
    ['ممسوك: قبضٌ والعميلُ في يد غيره', held(PAY, lock('customers', id.credit_customer), `update customers set notes = 'عُدّل' where id = ${id.credit_customer}`), 'admin_a', ONCE],
    ['ممسوك: قبضٌ مطابقٌ يُثبَّت قبله', held(PAY, lock('businesses', 1), [lock('customers', id.credit_customer), `insert into customer_payments (business_id, customer_id, request_key, request_signature, number, amount, method, occurred_at, created_at, updated_at) select 1, ${id.credit_customer}, 'key-8', '${SIGNED}', 'RCPT-' || lpad((max(substr(number, 6)::int) + 1)::text, 6, '0'), 3.15, 'نقدي', current_date, now() at time zone 'Asia/Muscat', '2026-01-01' from customer_payments where business_id = 1 and number like 'RCPT-%'`]), 'admin_a', "select id from customer_payments where request_key = 'key-9'"],
    // استلامٌ يغيّر تكلفةَ الصنف (أو مادّةِ وصفته) والتصحيحُ ينتظر رفَّه: البندُ يُكتب بالتكلفة بعد القفل
    ...[['box', 'box', 7.777], ['mixed', 'stem', 3.333]].map(([g, shelf, cost]) => [`ممسوك: صنفٌ يُضاف وتتغيّر تكلفةُ ${shelf}`, held({ path: `/admin/orders/${id['n_s-gone']}/items`, method: 'POST', body: { product_id: id[`g_${g}`], qty: 1, reason: 'سببٌ واضح', settle: 'due' }, from: '/admin/orders' }, lock('products', id[`g_${shelf}`]), `update products set cost = ${cost} where id = ${id[`g_${shelf}`]}`), 'admin_a', `select 1 where not exists (select 1 from order_items where order_id = ${id['o_s-gone']} and product_id = ${id[`g_${g}`]} and cost > 3)`]),
    // والصنفُ ذو الوصفة يُقفل هو أيضًا مع موادّه
    ['ممسوك: صنفٌ يُضاف والصنفُ ذو الوصفة في يد غيره', held({ path: `/admin/orders/${id['n_s-gone']}/items`, method: 'POST', body: { product_id: id.g_elder, qty: 1, reason: 'سببٌ واضح', settle: 'due' }, from: '/admin/orders' }, lock('products', id.g_elder), lock('products', id.g_newer)), 'admin_a', `select 1 where not exists (select 1 from order_items where order_id = ${id['o_s-gone']} and product_id = ${id.g_elder})`], // الجمودُ في التصحيح رسالةٌ بـ302 لا خطأ: يُسأل أكُتب البند
    // دخولان أوّلان لعميلٍ واحد: الثاني يردّه الفهرسُ الفريد فيدخل برابط الأوّل، لا بخطأ
    ['ممسوك: دخولان أوّلان للبوّابة', held({ path: '/my/session', method: 'POST', body: { phone: '95550001' }, host: 'ribbon.abaadapp.om' }, `insert into customer_portal_links (business_id, customer_id, token_hash, nonce, phone_hash, created_at, updated_at) values (5, ${id['r_جديد']}, '${'a'.repeat(64)}', '${'b'.repeat(64)}', '${phoneHash('96895550001')}', '2026-01-01', '2026-01-01')`, 'select 1'), 'g:none', `select customer_id from customer_portal_links where customer_id = ${id['r_جديد']} and revoked_at is null group by 1 having count(*) <> 1`],
    ...['items', 'addon', 'recipe', 'parts'].map((k) => [`إلغاءان معكوسان ${k}`, [gone(`w-${k}1`), gone(`w-${k}2`)]]),
    // الإلغاءُ يقفل المتجرَ قبل أن يردّ، والبيعُ يقفله بعد الرفّ: فرفٌّ لم يُقفل أوّلًا يمسك كلٌّ منهما ما ينتظره الآخر
    ...['items', 'addon', 'recipe', 'parts'].map((k) => [`إلغاءٌ وبيعٌ لأصنافه ${k}`, [gone(`w-${k}1`), till('admin_a', [{ id: id.g_box, name: 'C8 علبة', qty: 1 }, ...(['addon', 'parts'].includes(k) ? [] /* آخرُ ما يُردّ وحدَه: يأخذه البيعُ والإلغاءُ يردّ ما قبله */ : [{ id: id.g_stem, name: 'C8 ساق', qty: 1 }])], { customer_id: id.credit_customer, customer: 'عميل كامل' })]]),
    ['إلغاءٌ بكوبون وبيعٌ به', [gone('w-coupon'), till('admin_a', [{ id: id.g_loose, name: 'C8 خدمة', qty: 1 }], { coupon_code: 'C8CUT', customer_id: id.credit_customer, customer: 'عميل كامل' })]],
    ['ردُّ نقاطٍ وبيعٌ لعميلها', [less('m9', 1), till('admin_e', [{ id: id.g_rose, name: 'C8 وردة البوّابة', qty: 1 }], { customer_id: id.m9_customer, customer: 'عميل' })], 'admin_e'],
  ].map(([name, steps, as = 'admin_a', law]) => ({ name, as, probe: law, steps: steps[0].around ? steps : [{ parallel: steps }], times: steps[0].around ? 2 : rounds, before: [DAY, 'update businesses set order_notes_and_edits_enabled = true where id in (1, 5)'] })).filter((d) => d.name.startsWith(want))
}
let failed = 0; const laws = {}
await world(['admin_a', 'admin_e', 'g:none'], async () => {
  id.m9_customer = Number((await q("select customer_id from orders where client_uuid = 'c8-m9'"))[0].customer_id)
  try {
    await on()
    for (const def of pairs()) for (const [system, url] of [['Laravel', L], ['Node', N]].slice(process.argv.includes('--node') ? 1 : 0)) {
      const seen = {}, shapes = new Set(); let wrote = 0, broken = 0
      for (let i = 0; i < def.times; i++) { const r = await side(url, def.steps[0].around ? def : { ...def, steps: [{ parallel: def.steps[0].parallel.map((s, k) => ({ ...s, wait: k === i % 2 ? 0 : (i >> 1) * 35 })) }] /* أيُّهما يسبق، وبكم */ }); if (def.probe) { broken += r.probe.length; shapes.add(JSON.stringify(loose(r.rows, ['created_at', 'token_hash', 'nonce', 'phone_hash'])) /* لحظةُ ما يكتبه الصندوقُ المفترَض وحدها تفترق */) } const s = r.replies.flat().map((x) => x.status).sort().join(); seen[s] = (seen[s] ?? 0) + 1; wrote += (r.rows.orders?.updated.length ?? 0) + (r.rows.orders?.inserted.length ?? 0) }
      const bad = Object.keys(seen).some((s) => /[45]\d\d|40P01|لم/.test(s)) || broken > 0 || (def.probe ? shapes.size !== 1 || (laws[def.name] ??= [...shapes][0]) !== [...shapes][0] : wrote < (def.steps[0].around ? def.times : def.times * 2)); if (bad) failed++
      if (bad && def.probe) { const [a, b] = [laws[def.name] ?? [...shapes][0], [...shapes].at(-1)]; let i = 0; while (i < a.length && a[i] === b[i]) i++; if (a !== b) console.log(`   ✗ ${a.slice(Math.max(0, i - 120), i + 80)}\n   ≠ ${b.slice(Math.max(0, i - 120), i + 80)}`) }
      console.log(`${bad ? 'FAIL' : 'PASS'}  dead/${def.name} — ${system}: ${JSON.stringify(seen)} ${def.probe ? `خرقُ الشرط ${broken}، ${system === 'Node' && !process.argv.includes('--node') ? 'والصفوفُ صفوفُ Laravel' : `صورُ الصفوف ${shapes.size}`}` : `طلباتٌ كُتبت ${wrote}`}`)
    }
  } finally { await off() }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c8] الجمود — ${failed} مختلف`); process.exit(failed ? 1 : 0)
