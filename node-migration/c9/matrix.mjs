// C9 — المسار × الفاعل: كلُّ مسارٍ في اللوحة لكلّ فاعلٍ بجسمٍ فارغ على النظامين من لقطةٍ واحدة؛ يُقارَن القرارُ (الحالةُ والوجهة). يُكتب الجدولُ في c9/matrix.md.
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { actor, fetchPage, id, L, N, POC, q, state, stub, world } from './world.mjs'
import { hostUnify } from '../auto/lib.mjs'
import { xsrf } from './runner.mjs'
import { byAddons, grant, include } from './addons.mjs'
const WHO = ['guest', 'super', 'admin_a', 'manager_a', 'accountant_a', 'cashier_a', 'manualempty_a', 'admin_b', 'admin_c', 'admin_e', 'c9_market', 'c9_web', 'c9_conf', 'c9_integ', 'support:admin_a']
const names = new Set([...readFileSync(resolve(POC, 'server/start/routes_c9.ts'), 'utf8').matchAll(/^ {2}'(admin\.[\w.-]+)'/gm)].map((m) => m[1])).add('admin.store.preview')
const rows = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes.filter((r) => names.has(r.name))
const fill = (u) => u.replace(/\{(\w+)\??\}/g, (_, p) => ({ kind: 'privacy', campaign: id.wc1, template: id.wt3, branch: id.b1, review: id.r1, page: id.page_about, section: 1, version: 1, id: 1 })[p] ?? 1)
const said = (r) => { const to = r.location ? hostUnify(r.location).replace(/\?.*$/, '') : ''; return r.status === 302 || r.status === 303 ? `${r.status}→${to.replace(/^\/admin/, '')}` : String(r.status) }
// الباقة: كلُّ قدرةٍ تُنزع وحدها من باقة المتجر ⇒ ما يُغلق وما يُفتح ونصُّ الرفض بلغتي المتجر، ثمّ باقةٌ بلا قدرة
const PLANS = ['website', 'marketing_tools', 'loyalty', 'whatsapp', 'integrations'], BUYERS = ['admin_a', 'c9_none', 'c9_conf']
// والفوترةُ بالإضافات (`addons_v1`): القدرةُ من إضافةٍ مشتراةٍ سارية أو من باقةٍ تشملها، لا من قدرات الباقة
const POLICY = { 'بلا إضافة': [], 'الموقعُ مشترًى': [grant(1, 'website')], 'التسويقُ والولاءُ في الباقة': [include(1, 'marketing_tools'), include(1, 'loyalty'), include(1, 'website', 'eligible')], 'واتسابُ مشترًى وما سواه انتهى أو أُلغي أو لم يبدأ': [grant(1, 'whatsapp'), grant(1, 'website', { to: '2026-01-31' }), grant(1, 'marketing_tools', { cancelled: true }), grant(1, 'loyalty', { from: '2030-01-01' })] }
const text = (r) => (r.status < 400 ? '' : ' ' + JSON.stringify(r.json ?? r.page ?? r.text).replace(/"(csrf_token|csrf|version|asset_url|flashId)":"[^"]*"/g, ''))
const bad = [], table = []; let n = 0, plans = 0, shut = 0
await world([...WHO.filter((w) => w !== 'guest' && w !== 'super'), 'c9_none', 'super', 'node:super'], async () => {
  const ask = async (base, r, w) => { const jar = w === 'guest' ? null : await actor(w === 'super' && base === N ? 'node:super' : w), get = r.method === 'GET'; return fetchPage(base, jar, fill(r.uri), { xhr: true, method: r.method, body: get ? undefined : '{}', headers: { Referer: L + '/admin/dashboard', ...(get ? {} : { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf(jar) }) } }) }
  if (!['--plans', '--policy'].some((x) => process.argv.includes(x))) for (const r of rows) {
    const got = []
    for (const base of [L, N]) {
      await state.restoreBaseline(); await stub([])
      const out = []; for (const w of WHO) { const x = await ask(base, r, w); out.push([said(x), text(x)]); n++ }
      got.push(out)
    }
    WHO.forEach((w, i) => { const [l, m] = [got[0][i], got[1][i]]; if (l.join('') !== m.join('')) bad.push(`${r.method} ${r.uri} (${w}): L=${l.join('')} N=${m.join('')}`) })
    table.push(`| ${r.method} \`${r.uri}\` | ${got[0].map((x) => x[0].replace(/\|/g, '/')).join(' | ')} |`)
  }
  for (const off of ['--roles', '--policy'].some((x) => process.argv.includes(x)) ? [] : [...PLANS, null]) for (const r of rows) {
    const got = []
    for (const base of [L, N]) {
      await state.restoreBaseline(); await stub([])
      await q('update plans set capabilities = $1', [JSON.stringify(off ? PLANS.filter((x) => x !== off) : [])])
      await q("update users set locale = $1 where id = $2", [PLANS.indexOf(off) % 2 ? 'en' : 'ar', (await actor('admin_a')).id])
      const out = []; for (const w of off ? ['admin_a'] : BUYERS) { const x = await ask(base, r, w); out.push(said(x) + text(x)); plans++; if (base === L && x.status === 403) shut++ }
      got.push(out)
    }
    got[0].forEach((l, i) => { if (l !== got[1][i]) bad.push(`${r.method} ${r.uri} (باقةٌ بلا ${off ?? 'شيء'}): L=${l} N=${got[1][i]}`) })
  }
  for (const [k, sqls] of process.argv.includes('--roles') ? [] : Object.entries(POLICY)) for (const r of rows) {
    const got = []
    for (const base of [L, N]) { await state.restoreBaseline(); await stub([]); for (const x of [byAddons(1), ...sqls]) await q(x); if (k === 'بلا إضافة') await q("update users set locale = 'en' where id = $1", [(await actor('admin_a')).id]); const x = await ask(base, r, 'admin_a'); got.push(said(x) + text(x)); plans++; if (base === L && x.status === 403) shut++ }
    if (got[0] !== got[1]) bad.push(`${r.method} ${r.uri} (بالإضافات، ${k}): L=${got[0]} N=${got[1]}`)
  }
})
if (table.length) writeFileSync(resolve(POC, 'c9/matrix.md'), `# C9 — قرارُ Laravel لكلّ فاعلٍ في كلّ مسار (مولَّد: node c9/matrix.mjs)\n\nالجسمُ فارغ، فما بعد الباب 302/303 (خطأُ تحقّق أو نجاح) أو 422. و«→» وجهةُ التحويل. ${rows.length} مسارًا × ${WHO.length} فاعلًا؛ Node يطابقها كلَّها حين يمرّ الأمر.\n\n| المسار | ${WHO.join(' | ')} |\n|---|${WHO.map(() => '---').join('|')}|\n${table.join('\n')}\n`)
for (const b of bad.slice(0, 40)) console.log('  ✗ ' + b.slice(0, 700))
console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c9] المسار × الفاعل — ${rows.length} مسارًا، ${n / 2} قرارًا و${plans / 2} بباقةٍ ناقصة (${shut} مردودًا)، ${bad.length} مختلفًا`)
process.exit(bad.length ? 1 : 0)
