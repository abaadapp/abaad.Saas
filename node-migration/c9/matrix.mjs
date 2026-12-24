// C9 — المسار × الفاعل: كلُّ مسارٍ في اللوحة لكلّ فاعلٍ بجسمٍ فارغ على النظامين من لقطةٍ واحدة؛ يُقارَن القرارُ (الحالةُ والوجهة). يُكتب الجدولُ في c9/matrix.md.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { actor, fetchPage, id, L, N, POC, state, stub, world } from './world.mjs'
import { hostUnify } from '../auto/lib.mjs'
import { xsrf } from './runner.mjs'
const WHO = ['guest', 'super', 'admin_a', 'manager_a', 'accountant_a', 'cashier_a', 'manualempty_a', 'admin_b', 'admin_c', 'admin_e', 'c9_market', 'c9_web', 'c9_conf', 'c9_integ', 'support:admin_a']
const names = new Set([...readFileSync(resolve(POC, 'server/start/routes_c9.ts'), 'utf8').matchAll(/^ {2}'(admin\.[\w.-]+)'/gm)].map((m) => m[1])).add('admin.store.preview')
const rows = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes.filter((r) => names.has(r.name))
const fill = (u) => u.replace(/\{(\w+)\??\}/g, (_, p) => ({ kind: 'privacy', campaign: id.wc1, template: id.wt3, branch: id.b1, review: id.r1, page: id.page_about, section: 1, version: 1, id: 1 })[p] ?? 1)
const said = (r) => { const to = r.location ? hostUnify(r.location).replace(/\?.*$/, '') : ''; return r.status === 302 || r.status === 303 ? `${r.status}→${to.replace(/^\/admin/, '')}` : String(r.status) }
const bad = [], table = []; let n = 0
await world([...WHO.filter((w) => w !== 'guest' && w !== 'super'), 'super', 'node:super'], async () => {
  for (const r of rows) {
    const got = []
    for (const base of [L, N]) {
      await state.restoreBaseline(); await stub([])
      const out = []
      for (const w of WHO) { const jar = w === 'guest' ? null : await actor(w === 'super' && base === N ? 'node:super' : w), get = r.method === 'GET'; const x = await fetchPage(base, jar, fill(r.uri), { xhr: true, method: r.method, body: get ? undefined : '{}', headers: { Referer: L + '/admin/dashboard', ...(get ? {} : { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf(jar) }) } }); out.push(said(x)); n++ }
      got.push(out)
    }
    WHO.forEach((w, i) => { if (got[0][i] !== got[1][i]) bad.push(`${r.method} ${r.uri} (${w}): L=${got[0][i]} N=${got[1][i]}`) })
    table.push(`| ${r.method} \`${r.uri}\` | ${got[0].map((x) => x.replace(/\|/g, '/')).join(' | ')} |`)
  }
})
writeFileSync(resolve(POC, 'c9/matrix.md'), `# C9 — قرارُ Laravel لكلّ فاعلٍ في كلّ مسار (مولَّد: node c9/matrix.mjs)\n\nالجسمُ فارغ، فما بعد الباب 302/303 (خطأُ تحقّق أو نجاح) أو 422. و«→» وجهةُ التحويل. ${rows.length} مسارًا × ${WHO.length} فاعلًا؛ Node يطابقها كلَّها حين يمرّ الأمر.\n\n| المسار | ${WHO.join(' | ')} |\n|---|${WHO.map(() => '---').join('|')}|\n${table.join('\n')}\n`)
for (const b of bad.slice(0, 40)) console.log('  ✗ ' + b)
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c9] المسار × الفاعل — ${rows.length} مسارًا، ${n / 2} قرارًا، ${bad.length} مختلفًا`)
process.exit(bad.length ? 1 : 0)
