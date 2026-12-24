// C9 — التكلفةُ تتبدّل بين قراءتها وقفل الرفّ: استلامُ بضاعةٍ يعيد تسعيرَ البطاقة والزبونُ يضغط «أرسل الطلب» في اللحظة نفسها. Laravel يقرؤها ثانيةً بعد القفل (`SaleLines::recost`)،
// فلا يخرج من المخزون بتكلفةٍ قديمة. تُمسك هنا بطاقةُ الصنف بتحديثٍ لم يُودَع، ويُنتظر حتى يقف الطلبُ على القفل، ثمّ يُودَع: بنودُ الطلب وإضافاتُها وقيدُ تكلفته على النظامين.
//   node c9/recost.mjs [--mutants]      الطفرات: شروطُ `recost` و`shelvesOf` في SaleLines المولَّدة، والقفلُ نفسُه في WebCheckout
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { raw } from './front.mjs'
import { db, id, L, N, POC, q, state, stub, world } from './world.mjs'
const HOST = 'ribbon.abaadapp.om', tomorrow = new Date(Date.now() + 28 * 3600e3).toISOString().slice(0, 10)
let failed = 0
await world([], async () => {
  await q('update products set quantity = 500 where business_id = 5'); await q('update branch_stocks set quantity = 500 where business_id = 5'); await q('update products set cost = 2 where business_id = 5'); await stub([]); await state.createBaseline()
  const stock = async (a) => (await q('select inventory_product_id p from addons where id = $1', [a]))[0].p
  const a1 = await stock(id.s_a1), CASES = [
    ['صنفٌ عاديّ', [{ id: id.s_p1, qty: 2 }], [id.s_p1]], ['صنفان وتبدّل أحدُهما', [{ id: id.s_p1, qty: 1 }, { id: id.s_p3, qty: 3 }], [id.s_p3]], ['مقاس', [{ id: id.s_p0, qty: 1, variant_id: id.s_v0 }], [id.s_p0]],
    ['وصفةٌ تبدّلت مادّتُها', [{ id: id.s_rec2, qty: 1 }], [id.s_p3]], ['وصفةٌ تبدّلت مادّتاها', [{ id: id.s_rec2, qty: 2 }], [id.s_p3, id.s_p4]], ['إضافةٌ من المخزون', [{ id: id.s_p0, qty: 1, variant_id: id.s_v0, addons: [{ id: id.s_a1, qty: 2 }] }], [a1]], ['إضافةٌ وصنفُها معًا', [{ id: id.s_p0, qty: 1, variant_id: id.s_v0, addons: [{ id: id.s_a1, qty: 1 }] }], [id.s_p0, a1]], ['لم تتبدّل', [{ id: id.s_p1, qty: 2 }], []],
  ]
  const go = async (base, [, items, moved]) => {
    await state.restoreBaseline(); await q("delete from cache where value like 'i:%'")
    const first = await raw(base, { path: '/', host: HOST }), c = Object.fromEntries(first.headers['set-cookie'].map((x) => x.split(';')[0].split(/=(.*)/s))), hand = await db.connect()
    try {
      const me = (await hand.query('select pg_backend_pid() p')).rows[0].p
      await hand.query('begin'); await hand.query('update products set cost = 3.333 where id = any($1::bigint[])', [moved])
      const sent = raw(base, { path: '/checkout', host: HOST, method: 'POST', body: JSON.stringify({ items, name: 'Sara Ali', phone: '91112233', fulfil: 'delivery', area: 'الخوير', address: 'Street 5', date: tomorrow, pay: 'cod' }), headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Cookie': Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), 'X-XSRF-TOKEN': decodeURIComponent(c['XSRF-TOKEN']) } })
      // لا يُودَع إلّا وقد وقف الطلبُ على قفلنا: وإلّا لم يقع السباق
      let waited = !moved.length; for (let i = 0; i < 100 && !waited; i++) { await new Promise((r) => setTimeout(r, 30)); waited = (await q('select count(*)::int n from pg_stat_activity where $1 = any(pg_blocking_pids(pid))', [me]))[0].n > 0 }
      await hand.query('commit'); const r = await sent, [o] = await q('select max(id) id from orders')
      return { waited, status: r.status, items: (await q('select * from order_items where order_id = $1 order by id', [o.id])).map(({ id: _i, order_id: _o, created_at: _c, updated_at: _u, ...x }) => x), addons: await q("select to_jsonb(a) - '{id,order_item_id,created_at,updated_at}'::text[] a from order_item_addons a join order_items i on i.id = a.order_item_id where i.order_id = $1 order by a.id", [o.id]), book: await q("select e.source, a.system_key, l.debit, l.credit from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id where e.sourceable_id = $1 and e.sourceable_type = 'App\\Models\\Order' order by l.id", [o.id]) }
    } finally { await hand.query('rollback').catch(() => {}); hand.release() }
  }
  if (process.argv.includes('--mutants')) {
    const { hunt, live } = await import('./mutlive.mjs'), F = 'website/front/generated/classes/SaleLines.ts', src = readFileSync(resolve(POC, 'server/app', F), 'utf8').split('\n')
    // أسطرُ الدالّتين وحدها
    const span = (m) => { const a = src.findIndex((l) => new RegExp(`^\\s*(static )?(async )?${m}\\(`).test(l)); let b = a + 1; while (b < src.length && !/^ {2}\}/.test(src[b])) b++; return [a + 1, b + 1] }, spans = ['recost', 'shelvesOf'].map(span), at = Array.from({ length: src.length }, (_, i) => i + 1).filter((l) => spans.some(([a, b]) => l >= a && l <= b))
    await live([F, 'website/front/generated/classes/WebCheckout.ts'], async (h) => {
      const r = await hunt(h, CASES.map((c) => ({ name: c[0], go: () => go(N, c) })), (a, b) => JSON.stringify(a) === JSON.stringify(b), { limit: 99, only: `SaleLines.ts:(${at.join('|')}) |WebCheckout.ts:\\d+ R.t\\(\\$lock\\)`, note: (x) => console.log('  · ' + x) })
      for (const x of r.alive) console.log('  ✗ نجت: ' + x)
      console.log(`INFO  [c9] طفراتُ إعادة التسعير — ${r.killed}/${r.hit} قُتلت · ${r.alive.length} نجت`)
    }); return
  }
  for (const c of CASES) {
    const [a, b] = [await go(L, c), await go(N, c)], ok = a.waited && b.waited && a.status === 200 && JSON.stringify(a) === JSON.stringify(b)
    if (!ok) failed++
    console.log(`${ok ? '  ✓' : '  ✗'} ${c[0]} — تكلفةُ البنود ${a.items.map((x) => x.cost).join('، ')}${ok ? '' : `\n     L ${JSON.stringify(a).slice(0, 700)}\n     N ${JSON.stringify(b).slice(0, 700)}`}`)
  }
  console.log(`${failed ? 'FAIL' : 'PASS'}  [c9] التكلفةُ بعد القفل — ${CASES.length} سباقات، ${failed} مختلفة`)
})
process.exit(failed ? 1 : 0)
