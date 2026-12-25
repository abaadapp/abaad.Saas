// C8 — الجمود: طلبان في اللحظة نفسها يمسّان الصفوفَ نفسَها بترتيبٍ معكوس. الشيفرةُ تقفلها كلَّها أوّلًا بترتيبٍ واحد فلا يقع؛ ومن نزع قفلًا أسقطت القاعدةُ أحدَهما (40P01) وردّ 500.
// ليُرى لا ليُنتظر: مُطلِقٌ (trigger) في قاعدة الاختبار يُبطئ كلَّ كتابةٍ على الرفّ والكوبون والعميل جزءًا من ثانية، فتتقاطع العمليّتان في كلّ جولة. يُزال بعدها.
//   node c8/deadlocks.mjs [بادئة] [--rounds=4] [--node]
import { side } from './runner.mjs'
import { id, L, N, q, world } from './world.mjs'
const flag = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', rounds = Number(flag('rounds', 4))
const SLOW = ['branch_stocks', 'products', 'coupons', 'customers', 'inventory_movements']
const on = async () => { await off(); await q("create function c8_slow() returns trigger language plpgsql as $f$ begin perform pg_sleep(0.06); return new; end $f$"); for (const t of SLOW) await q(`create trigger c8_slow before insert or update on ${t} for each row execute function c8_slow()`) }
const off = async () => { for (const t of SLOW) await q(`drop trigger if exists c8_slow on ${t}`); await q('drop function if exists c8_slow()') }
const pairs = () => {
  const gone = (k) => ({ path: `/admin/orders/${id[`n_${k}`] ?? id[`n_p-${k}`]}`, method: 'DELETE', from: '/admin/orders' }), DAY = "update orders set ordered_at = date_trunc('day', now() at time zone 'Asia/Muscat') + interval '5 seconds' where client_uuid like 'c8-%'"
  const less = (k, quantity) => ({ path: `/admin/orders/${id[`n_${k}`]}/items/${id[`i_${k}`][0]}`, method: 'PUT', body: { quantity, reason: 'رُدّت', settle: 'refunded', payment_method: 'نقدي' }, from: '/admin/orders' })
  const till = (as, items, more) => ({ path: '/pos/checkout', method: 'POST', as, xhr: false, headers: { Accept: 'application/json' }, body: { items, payment_method: 'نقدي', client_uuid: `c8-dead-${Date.now()}-${Math.random()}`, ...more }, from: '/pos' })
  return [
    ...['items', 'addon', 'recipe', 'parts'].map((k) => [`إلغاءان معكوسان ${k}`, [gone(`w-${k}1`), gone(`w-${k}2`)]]),
    // الإلغاءُ يقفل المتجرَ قبل أن يردّ، والبيعُ يقفله بعد الرفّ: فرفٌّ لم يُقفل أوّلًا يمسك كلٌّ منهما ما ينتظره الآخر
    ...['items', 'addon', 'recipe', 'parts'].map((k) => [`إلغاءٌ وبيعٌ لأصنافه ${k}`, [gone(`w-${k}1`), till('admin_a', [{ id: id.g_box, name: 'C8 علبة', qty: 1 }, { id: id.g_stem, name: 'C8 ساق', qty: 1 }], { customer_id: id.credit_customer, customer: 'عميل كامل' })]]),
    ['إلغاءٌ بكوبون وبيعٌ به', [gone('w-coupon'), till('admin_a', [{ id: id.g_loose, name: 'C8 خدمة', qty: 1 }], { coupon_code: 'C8CUT', customer_id: id.credit_customer, customer: 'عميل كامل' })]],
    ['ردُّ نقاطٍ وبيعٌ لعميلها', [less('m9', 1), till('admin_e', [{ id: id.g_rose, name: 'C8 وردة البوّابة', qty: 1 }], { customer_id: id.m9_customer, customer: 'عميل' })], 'admin_e'],
  ].map(([name, steps, as = 'admin_a']) => ({ name, as, steps: [{ parallel: steps }], before: [DAY, 'update businesses set order_notes_and_edits_enabled = true where id in (1, 5)'] })).filter((d) => d.name.startsWith(want))
}
let failed = 0
await world(['admin_a', 'admin_e'], async () => {
  id.m9_customer = Number((await q("select customer_id from orders where client_uuid = 'c8-m9'"))[0].customer_id)
  try {
    await on()
    for (const def of pairs()) for (const [system, url] of [['Laravel', L], ['Node', N]].slice(process.argv.includes('--node') ? 1 : 0)) {
      const seen = {}; let wrote = 0
      for (let i = 0; i < rounds; i++) { const r = await side(url, { ...def, steps: [{ parallel: i % 2 ? def.steps[0].parallel.toReversed() : def.steps[0].parallel }] }); const s = r.replies.flat().map((x) => x.status).sort().join(); seen[s] = (seen[s] ?? 0) + 1; wrote += (r.rows.orders?.updated.length ?? 0) + (r.rows.orders?.inserted.length ?? 0) }
      const bad = Object.keys(seen).some((s) => /5\d\d|4\d\d/.test(s)) || wrote < rounds * 2; if (bad) failed++
      console.log(`${bad ? 'FAIL' : 'PASS'}  dead/${def.name} — ${system}: ${JSON.stringify(seen)} طلباتٌ كُتبت ${wrote}`)
    }
  } finally { await off() }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c8] الجمود — ${failed} مختلف`); process.exit(failed ? 1 : 0)
