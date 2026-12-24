// C14 — ملفّ Excel الذي يعود للاستيراد: كلُّ جزء XML بايتًا بايتًا (متنُ 403 والتحويل مشتركٌ بين الأقسام ولا يُقارَن هنا)، وترويسةُ الردّ، وسطرُ السجلّ، والختم؛ والرفضُ (متجرٌ تبدّل، بلا صلاحيّة، زائر).
//   node c14/exports.mjs
import { unzip, xlsxDiff } from '../c2/unzip.mjs'
import { actor, id, L, N, q, world } from './world.mjs'
const NAMES = ['123', '0123', '1.50', '1e5', '-5', '=', '12345678901234567', '999999999999999', 'a\nأطولُ سطر', ' حوافّ ', '<&"\'>', 'x_x0041_', '#N/A', '2026-01-01', '日本 😀', '.5', '5.', '+7', 'نعم', '\u0007جرس', '=1+2', '=HYPERLINK("http://x","y")', '=x']
const ACTORS = [['admin_a', 1], ['manager_a', 1], ['p_noadjust', 1], ['p_none', 1], ['cashier_a', 1], ['inventory_a', 1], ['admin_b', 2], ['admin_e', 5], ['guest', 1]]
let n = 0; const bad = []
const text = (b) => b.toString('utf8').replace(/https?:\/\/127\.0\.0\.1:\d+/g, 'H').replace(/[A-Za-z0-9]{40}/g, '«t»')
await world(ACTORS.map(([k]) => k).filter((k) => k !== 'guest'), async () => {
  for (const [i, name] of NAMES.entries()) await q('insert into products (business_id, name, sku, barcode, price, cost, quantity, alert_qty, tax, discount, active, pos_enabled, published, category_id) values (1, $1, $2, $3, $4, $5, $6, 10, $7, $8, $9, $10, true, null)', [name, i % 3 ? name.trim() + i : i === 0 ? null : '=1+' + i, i % 2 ? null : '=0', i * 1.005, i / 3, i * 1000, i % 4 ? i / 7 : null, i % 5, i % 2 === 0, i % 3 === 0])
  await q("update categories set name = '3.50' where id = $1", [id.c2]); await q('update products set category_id = $1 where name = $2', [id.c2, 'نعم'])
  const stamp = async () => JSON.stringify(await q("select key, value from cache where key like '%live-stamp:%' order by key"))
  const ask = async (base, jar, path, headers) => {
    const [{ m }] = await q('select coalesce(max(id), 0) m from activity_logs'), before = await stamp()
    const r = await fetch(base + path, { headers: { ...(jar ? { Cookie: jar.ck() } : {}), ...headers }, redirect: 'manual' }), body = Buffer.from(await r.arrayBuffer())
    const logs = await q('select business_id, user_id, user_name, impersonator_id, action, subject_type, subject_id, description, icon, color, ip from activity_logs where id > $1', [m])
    await q('delete from activity_logs where id > $1', [m])
    return { status: r.status, type: r.status >= 300 && r.status !== 409 ? null : (r.headers.get('content-type') ?? '').toLowerCase().replace(' ', ''), file: r.headers.get('content-disposition'), to: r.headers.get('location')?.replace(/^https?:\/\/[^/]+/, '').replace(/\/$/, ''), logs, stamped: (await stamp()) !== before, body }
  }
  for (const locale of ['ar', 'en']) {
    await q('update users set locale = $1', [locale])
    for (const [who, bid] of ACTORS) for (const [query, headers] of [[`?expected_business_id=${bid}`, {}], ['', {}], ['?expected_business_id=99', { Accept: 'application/json' }], ['?expected_business_id=0x', {}]]) {
      const jar = who === 'guest' ? null : await actor(who), path = `/admin/products/export/xlsx${query}`
      const l = await ask(L, jar, path, headers), m = await ask(N, jar, path, headers); n++
      const { body: a, ...x } = l, { body: b, ...y } = m
      let d = JSON.stringify(x) === JSON.stringify(y) ? null : `${JSON.stringify(x)} ≠ ${JSON.stringify(y)}`
      if (!d && l.status === 200) {
        // وقتُ الإنشاء في docProps/core.xml وحدَه يتبدّل بين الطلبين
        const [p, r] = [unzip(a), unzip(b)], at = (z) => z.get('docProps/core.xml').replace(/\d{4}-\d\d-\d\dT[\d:]+/g, '«t»')
        d = at(p) === at(r) ? xlsxDiff(a, b) : `core ${at(p)} ≠ ${at(r)}`
        if (d?.startsWith('docProps/core.xml')) { for (const [k, v] of p) if (k !== 'docProps/core.xml' && v !== r.get(k)) d = k + ' يختلف'; if (d.startsWith('docProps/core.xml')) d = null }
      } else if (!d && l.status === 409 && text(a) !== text(b)) d = `المتن ${text(a).slice(0, 200)} ≠ ${text(b).slice(0, 200)}`
      if (d) bad.push(`${who} ${locale} ${query}: ${d}`)
    }
  }
})
for (const b of bad.slice(0, 12)) console.log('  ✗ ' + b.slice(0, 700))
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c14] تصدير Excel — ${n} طلبًا، ${bad.length} مختلف`)
process.exit(bad.length ? 1 : 0)
