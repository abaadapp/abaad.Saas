// C13 — المساراتُ التي لا تُحسب مكتملةً لأنّ سياستها مغلقة: يُسأل عنها Laravel وNode بصاحب متجر سعود (5) وبصاحب متجرٍ آخر، وبمعرّفاتٍ موجودة، وكلُّ مفاتيح السياسات مكتوبةٌ في متجريهما.
//   node c13/closed_doors.mjs      فالإتاحةُ في الكود لا في الإعداد: مفتاحٌ مكتوبٌ لا يفتح بابًا
import { readFileSync } from 'node:fs'
import { L, N } from '../auto/lib.mjs'
import { actor, q, state, world } from '../c9/world.mjs'
import { raw } from '../c9/front.mjs'
import { loadRoutes } from '../manifest/lib.mjs'
const names = JSON.parse(readFileSync(new URL('./as-shipped.json', import.meta.url))).names, money = ['admin.finance.summary', 'admin.finance.dues']
const rows = loadRoutes().routes.filter((r) => r.method && (names[r.name] || money.includes(r.name)))
const POLICIES = [...readFileSync(new URL('../../app/Support/AccountingPolicies.php', import.meta.url), 'utf8').matchAll(/^ {8}'(\w+)' => \[/gm)].map((m) => m[1])
let n = 0, bad = 0; const ids = new Set(); const seen = {}
await world(['admin_a', 'admin_e'], async () => {
  for (const [who, bid] of [['admin_e', 5], ['admin_a', 1]]) for (const on of [false, true]) {
    const one = async (sql) => Number((await q(sql, [bid]))[0]?.id ?? 999999), jar = await actor(who)
    const cookie = Object.entries(jar.c).map(([k, v]) => `${k}=${v}`).join('; ')
    const id = { inv: await one("select id from customer_invoices where business_id = $1 and status <> 'ملغاة' order by id limit 1"), bq: await one('select id from boutiques where business_id = $1 order by id limit 1') }
    ids.add(`متجر ${bid}: inv ${id.inv} bq ${id.bq}`)
    for (const r of rows) {
      const path = (r.uri.startsWith('/') ? r.uri : '/' + r.uri).replace(/\{(\w+)\??\}/g, (_, k) => (/customer-invoices/.test(r.uri) || k === 'invoice' ? id.inv : /boutiques/.test(r.uri) && k === 'id' ? id.bq : 1)), got = []
      for (const base of [L, N]) {
        await state.restoreBaseline()
        if (on) for (const k of POLICIES) if (k !== 'boutique_line_rounding') await q('insert into settings (business_id, key, value) values ($1, $2, $3)', [bid, 'accounting_policy.' + k, '2026-12-01T00:00:00+04:00'])
        const body = r.method === 'GET' ? undefined : '{}'
        const a = await raw(base, { path, method: r.method, body, headers: { 'Cookie': cookie, 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'Sec-Fetch-Site': 'same-origin', ...(body ? { 'Content-Type': 'application/json', 'Content-Length': '2' } : {}) } }); got.push(a.status)
      }
      n++; const k = money.includes(r.name) ? 'المالية' : 'المغلقة'; (seen[k] ??= {})[got[0]] = (seen[k][got[0]] ?? 0) + 1
      if (got[0] !== got[1] || (k === 'المغلقة' && ![403, 404].includes(got[0])) || (k === 'المالية' && got[0] !== 200)) { bad++; console.log(`✗ متجر ${bid} والمفاتيحُ ${on ? 'مكتوبة' : 'غائبة'}: ${r.method} ${path} ${r.name} L ${got[0]} N ${got[1]}`) }
    }
  }
  await state.restoreBaseline()
})
if (![...ids].some((x) => /inv [1-8]/.test(x) && /bq [1-8]/.test(x))) { bad++; console.log('✗ لا فاتورةَ ولا بوتيكَ قائمًا سُئل عنه') }
console.log(`${bad ? 'FAIL' : 'PASS'}  [c13] الأبوابُ المغلقة — ${rows.length} مسارًا، ${n} سؤالًا، ${bad} مختلفة · ${JSON.stringify(seen)} · ${POLICIES.length} سياسةً في السجلّ · ${[...ids].join('، ')}`); process.exit(bad ? 1 : 0)
