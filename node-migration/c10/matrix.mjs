// C10 — مصفوفةُ الدخول: كلُّ مسارٍ مسجَّل × كلُّ فاعل، قرارُ Laravel وقرارُ Node من اللقطة نفسها. يُكتب c10/ACCESS-MATRIX.md
// الكتابةُ بمدخلٍ فارغ: يُفصل بها «مُنع عند الباب» (401/403/419/429) عمّن دخل ورُفض مدخلُه (302/404/422). ‎--cross‎: الضيفُ والداخلُ من موقعٍ آخر بلا رمز
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fetchPage, L, N, POC, q } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
import { Client, PASSWORD, SID, supportFingerprint } from './runner.mjs'
import { world } from './world.mjs'
const src = readFileSync(resolve(POC, 'server/start/routes_c10.ts'), 'utf8'), names = new Set([...src.matchAll(/^ {2}'?([\w.-]+)'?: \[C/gm)].map((m) => m[1]).concat('logout'))
const routes = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes.filter((r) => names.has(r.name) && !r.domain && !r.ref_patch)
const ACTORS = ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'manual_a', 'manualempty_a', 'admin_b', 'admin_c', 'admin_e', 'super', 'psales', 'support:admin_a', 'support:admin_c', 'suspended:sales_a']
const cells = {}; let bad = 0, n = 0
await world(async (ids) => {
  const jars = { guest: new Client() }, uid = (k) => ids.users[`${k}@poc.test`]
  const go = async (jar, path, form) => { const r = await fetch(L + path, { method: form ? 'POST' : 'GET', redirect: 'manual', headers: { Cookie: jar.ck(), ...(form && { 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']), 'Content-Type': 'application/x-www-form-urlencoded' }) }, body: form && new URLSearchParams(form).toString() }); jar.take({ setCookie: r.headers.getSetCookie() }) }
  await go(jars.guest, '/login')
  await q(`update users set remember_token = repeat('k', 60) where id = ${uid('super')}`)
  for (const a of ACTORS) {
    const jar = (jars[a] = new Client()), who = a.split(':').at(-1); await go(jar, '/login'); await go(jar, '/login', { email: `${who}@poc.test`, password: PASSWORD })
    if (a.startsWith('support:')) await q(`update sessions set payload = encode(convert_to((convert_from(decode(payload, 'base64'), 'UTF8')::jsonb || $2::jsonb)::text, 'UTF8'), 'base64') where id = $1`, [jar.open(SID), JSON.stringify({ impersonator_id: uid('super'), impersonator_fp: supportFingerprint(uid('super'), 'k'.repeat(60)) })])
  }
  // «أُوقف وجلستُه حيّة»: حسابٌ غيرُ حساب sales_a الفاعل
  await q(`update sessions set user_id = ${uid('bound_a')}, payload = encode(convert_to(replace(convert_from(decode(payload, 'base64'), 'UTF8'), '30989d":${uid('sales_a')}', '30989d":${uid('bound_a')}'), 'UTF8'), 'base64') where id = $1`, [jars['suspended:sales_a'].open(SID)])
  await q(`update users set status = 'موقوف' where id = ${uid('bound_a')}`)
  await state.createBaseline()
  const params = { challenge: 'a'.repeat(48), token: 'a'.repeat(64), role: 'admin', code: 'usd', id: '999999', attachment: '999999', archive: '999999', addon: '999999' }
  await fetchPage(L, null, '/login', { xhr: true })
  for (const r of routes) {
    const read = r.method === 'GET', path = r.uri.replace(/\{(\w+)\}/g, (_, k) => params[k]), side = !read || ['/logout', '/admin/currency/{code}/switch'].includes(r.uri)
    const row = (cells[`${r.method} ${r.uri}`] = {})
    const kinds = [...Object.keys(jars), ...(read ? [] : ['بلا رمز'])]
    for (const a of kinds) {
      const jar = jars[a] ?? jars.admin_a
      const ask = async (base) => { const x = await fetchPage(base, jar, path, { method: r.method, body: read ? undefined : '{}', headers: read ? {} : { 'Content-Type': 'application/json', Referer: L + '/admin/dashboard', ...(a !== 'بلا رمز' && { 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']) }) } }); if (side) await state.restoreBaseline(); return [302, 303].includes(x.status) ? `${x.status} ${x.location.replace(/\?.*/, '')}` : String(x.status) }
      const l = await ask(L), m = await ask(N); n++; if (l !== m) { bad++; console.log(`  ✗ ${r.method} ${r.uri} ${a}: L=${l} N=${m}`) }
      row[a] = l === m ? l : `**${l} ≠ ${m}**`
    }
  }
})
const cols = ['guest', 'بلا رمز', ...ACTORS]
writeFileSync(resolve(POC, 'c10/ACCESS-MATRIX.md'), `# C10 — مصفوفة الدخول (مولَّدة: \`node c10/matrix.mjs\`)\n\n${routes.length} مسارًا، ${n} قرارًا، المختلف: ${bad}. القيمةُ حالةُ Laravel وNode معًا، و\`≠\` حيث يختلفان. الكتابةُ بمدخلٍ فارغ، والمعرّفُ 999999 لا وجودَ له.\n«بلا رمز»: داخلٌ (admin_a) بلا رمز CSRF · «support:»: مديرُ المنصّة داخلًا باسم المستخدم (متجرُ admin_c منتهي الاشتراك) · «suspended:»: أُوقف وجلستُه مفتوحة.\n\n| المسار | ${cols.join(' | ')} |\n|${'---|'.repeat(cols.length + 1)}\n${Object.entries(cells).map(([k, v]) => `| ${k} | ${cols.map((c) => v[c] ?? '—').join(' | ')} |`).join('\n')}\n`)
console.log(`${bad ? 'FAIL' : 'PASS'}  [matrix] ${n} قرارًا، ${bad} مختلف`); process.exit(bad ? 1 : 0)
