// C7 — مسارٌ × فاعل: قرارُ Laravel وقرارُ Node لكلّ مسارٍ مسجَّل. يكتب c7/ACCESS-MATRIX.md (أو ‎--check‎ يقارنه).
// الكتابةُ بمدخلٍ فارغ وعلى معرّفٍ غائب: تفصل المنعَ (403) عمّن دخل (302/404). وما يكتب بلا مدخلٍ (إهلاك، مطابقة) تعيده اللقطة.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { L, N, q, db, jarOf, fetchPage } from '../auto/lib.mjs'
import { createBaseline, dropBaseline, restoreBaseline } from './runner.mjs'
const names = [...readFileSync(resolve(import.meta.dirname, '../server/start/routes_c7.ts'), 'utf8').matchAll(/^ {2}'([\w.]+)': \[C/gm)].map((m) => m[1])
const all = JSON.parse(readFileSync(resolve(import.meta.dirname, '../manifest/routes.json'), 'utf8')).routes, routes = names.map((n) => all.find((r) => r.name === n && !r.domain))
const ACTORS = ['guest', 'admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'manual_a', 'manualempty_a', 'bound_a', 'admin_b', 'admin_c', 'admin_d', 'admin_e', 'super', 'psales']
// موظّفون بصلاحياتٍ يدويّة: قسمٌ بلا فعله، وفعلٌ بلا قسمه
const GRANTS = { sales_a: ['finance', 'employees'], delivery_a: ['employees', 'payroll.view', 'payroll.pay'], cashier_a: ['finance', 'bank.reconcile', 'journal.reverse', 'receivables.uncollected.view', 'customer.payment.create'] }
const cells = {}; let n = 0, bad = 0
for (const a of ACTORS) if (a !== 'guest') await jarOf(a)
const run = async (who, tag) => {
  for (const r of routes) {
    const read = r.method === 'GET', jar = who === 'guest' ? null : await jarOf(who)
    const path = r.uri.replace('{id?}', '').replace('{customer}', '999999').replace('{id}', '999999').replace(/\/$/, '')
    const ask = (base) => fetchPage(base, jar, path, { method: r.method, xhr: true, body: read ? undefined : '{}', headers: read ? {} : { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(jar?.c['XSRF-TOKEN'] ?? ''), Referer: L + '/admin/dashboard' } })
    const [a, b] = [await ask(L), await ask(N)]
    const show = (x) => ([302, 303].includes(x.status) && !/dashboard/.test(x.location ?? '') ? `${x.status} ${x.location}` : String(x.status))
    // جلسةٌ على متجرٍ معطَّل: Node لا يهدمها ويحيل إلى Laravel (T4C)
    const handed = /^\/session\/resume/.test(b.location ?? '') || b.status === 409
    const ok = show(a) === show(b) || (who === 'admin_d' && handed); n++
    if (!ok) { bad++; console.log(`  ✗ ${r.method} ${r.uri} ${tag}: L=${show(a)} N=${show(b)}`) }
    ;(cells[`${r.method} ${r.uri}`] ??= {})[tag] = ok ? show(b) : `**${show(a)} ≠ ${show(b)}**`
  }
}
await createBaseline()
try {
  for (let i = 0; i < ACTORS.length; i += 6) await Promise.all(ACTORS.slice(i, i + 6).map((a) => run(a, a)))
  for (const [u, list] of Object.entries(GRANTS)) await q(`update users set permissions = $1, permissions_known = '2099-12' where email = $2`, [JSON.stringify(list), u + '@poc.test'])
  await Promise.all(Object.keys(GRANTS).map((u) => run(u, `${u} + ${GRANTS[u].join('، ')}`)))
} finally { await restoreBaseline(); await dropBaseline() }
const tags = Object.keys(Object.values(cells)[0]).sort((a, b) => a.includes('+') - b.includes('+') || ACTORS.indexOf(a) - ACTORS.indexOf(b))
const md = `# C7 — مسارٌ × فاعل (مولَّد من \`c7/matrix.mjs\`، لا يُحرَّر)\n\nالخليّةُ حالةُ الردّ على النظامين معًا: \`403\` مُنع عند الباب، و\`200\`/\`302\`/\`404\`/\`422\` دخل. الكتابةُ بمدخلٍ فارغ وعلى معرّفٍ غائب.\n\n| المسار | ${tags.join(' | ')} |\n|---|${tags.map(() => '---').join('|')}|\n${Object.entries(cells).map(([r, c]) => `| ${r} | ${tags.map((t) => c[t]).join(' | ')} |`).join('\n')}\n`
const file = resolve(import.meta.dirname, 'ACCESS-MATRIX.md')
if (process.argv.includes('--check')) {
  const was = readFileSync(file, 'utf8').split('\n'), is = md.split('\n')
  for (let i = 0; i < Math.max(was.length, is.length); i++) if (was[i] !== is[i]) { bad++; const [x, y] = [was[i] ?? '', is[i] ?? ''].map((l) => l.split(' | ')); console.log('FAIL ACCESS-MATRIX.md:', y[0], y.flatMap((c, k) => (c === x[k] ? [] : [`${tags[k - 1] ?? k}: ${x[k]} ⇐ ${c}`])).join('، ')) }
} else writeFileSync(file, md)
console.log(`${bad ? 'FAIL' : 'ok'} matrix: ${routes.length} مسارًا × ${tags.length} فاعلًا = ${n} قرارًا، ${bad} فروق`)
await db.end(); process.exit(bad ? 1 : 0)
