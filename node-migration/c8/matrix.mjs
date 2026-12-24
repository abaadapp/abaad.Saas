// C8 — مراجعة الصلاحيات: كلُّ مسارٍ مسجَّل × كلُّ فاعل، قرارُ Laravel وقرارُ Node. يُكتب c8/ACCESS-MATRIX.md.
// الكتابةُ على معرّفٍ غائب (404) أو بمدخلٍ فارغ (302): يُفصل بهما «مُنع عند الباب» (403) عمّن دخل، بلا تغيير بيانات. ومنعُ مسّ حسابٍ بعينه في السيناريوهات.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gaps } from '../auto/lib.mjs'
import { actor, fetchPage, id, L, N, POC, q, world } from './world.mjs'
import { xsrf } from './runner.mjs'
const names = [...readFileSync(resolve(POC, 'server/start/routes_c8.ts'), 'utf8').matchAll(/^ {2}'([\w.-]+)': \[C/gm)].map((m) => m[1])
const all = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes, routes = names.flatMap((n) => all.filter((r) => r.name === n && !r.domain))
const ACTORS = ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'manual_a', 'manualempty_a', 'admin_b', 'admin_c', 'admin_e', 'super', 'psales', 'c8_cust', 'c8_custset', 'c8_mkt', 'c8_orders', 'c8_prep', 'c8_prepb1', 'c4_nobiz', 'support:admin_a', 'support:admin_c']
const SUSPENDED = 'c4_sales' // دخل ثمّ أُوقف: Laravel يُخرجه، وNode يحيل القراءة إلى ‎/session/resume‎ ويردّ الكتابة 409 (T4C)
const cells = {}; let bad = 0, n = 0
const gp = gaps(); void gp
await world([...ACTORS, SUSPENDED], async () => {
  await q(`update users set status = 'موقوف' where id = ${id[SUSPENDED]}`)
  const shops = Object.fromEntries((await q('select id, business_id from users where business_id is not null')).flatMap((u) => Object.entries(id).filter(([k, v]) => Number(v) === Number(u.id) && [...ACTORS, SUSPENDED].some((a) => a.split(':').at(-1) === k)).map(([k]) => [k, u.business_id])))
  for (const a of ACTORS) shops[a] ??= shops[a.split(':').at(-1)]
  const one = async (who) => {
    for (const r of routes) {
      const jar = who === 'guest' ? null : await actor(who), read = r.method === 'GET'
      const path = r.uri.replace(/\{\w+\}/g, '999999') + (/\/export\//.test(r.uri) ? `?expected_business_id=${shops[who] ?? 1}` : '') // بلا رقمه يردّ حارسُ الملفّ 409 للجميع قبل الصلاحيّة
      const ask = (base) => fetchPage(base, jar, path, { method: r.method, xhr: true, body: read ? undefined : '{}', headers: read ? {} : { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf(jar), Referer: L + '/admin/dashboard' } })
      const [a, b] = who === SUSPENDED ? [null, await ask(N)] : [await ask(L), await ask(N)]
      const show = (x) => (x === null ? '—' : [302, 303].includes(x.status) && !/dashboard/.test(x.location ?? '') ? `${x.status} ${x.location}` : String(x.status))
      const ok = who === SUSPENDED ? (read ? b.status === 302 && /^\/session\/resume/.test(b.location) : b.status === 409) || !/^\/admin/.test(r.uri) : show(a) === show(b)
      n++; if (!ok) { bad++; console.log(`  ✗ ${r.method} ${r.uri} ${who}: L=${show(a)} N=${show(b)}`) }
      ;(cells[`${r.method} ${r.uri}`] ??= {})[who] = who === SUSPENDED ? show(b) : ok ? show(a) : `**${show(a)} ≠ ${show(b)}**`
    }
  }
  const list = ['guest', ...ACTORS, SUSPENDED]
  for (let i = 0; i < list.length; i += 5) await Promise.all(list.slice(i, i + 5).map(one))
})
const cols = ['guest', ...ACTORS, SUSPENDED]
writeFileSync(resolve(POC, 'c8/ACCESS-MATRIX.md'), `# C8 — مصفوفة الصلاحيات (مولَّدة: node c8/matrix.mjs)\n\n${routes.length} مسارًا × ${cols.length} فاعلًا = ${n} قرارًا، المختلف: ${bad}. القيمةُ حالةُ Laravel وNode معًا، و\`a ≠ b\` حيث يختلفان.\n403 مُنع عند الباب · 404 دخل ولم يجد المعرّف 999999 · 302/303 دخل ورُفض مدخلُه الفارغ (أو حُوِّل إلى الموضع المكتوب) · \`${SUSPENDED}\` موقوفٌ بجلسةٍ حيّة (حكمُ Node وحده).\n\n| المسار | ${cols.join(' | ')} |\n|---|${cols.map(() => '---').join('|')}|\n${Object.entries(cells).map(([r, c]) => `| ${r} | ${cols.map((k) => c[k].replace(/\/session\/resume.*/, '/session/resume')).join(' | ')} |`).join('\n')}\n`)
console.log(`${bad ? 'FAIL' : 'PASS'}  [c8] مصفوفة الصلاحيات — ${n} قرارًا، ${bad} مختلف`)
process.exit(bad ? 1 : 0)
