// C5 — مصفوفةُ السماح والمنع: كلُّ مسارٍ مسجَّل × كلُّ فاعل، على Laravel ثمّ Node من لقطةٍ واحدة، بطلبِ JSON بلا مدخلات. تُولَّد من حكم Laravel وتُودَع.
//   node c5/matrix.mjs [--shard 1/3]      يقارن ويكتب c5/results/matrix.N.json
//   node c5/matrix.mjs --write | --check  يجمع الأجزاء في c5/ACCESS-MATRIX.md، أو يفشل إن خالفها المودَع
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { id, OUT, POC, world } from './world.mjs'
import { print, run } from './runner.mjs'
const ACTORS = ['super', 'psales', 'admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'manual_a', 'manualempty_a', 'bound_a', 'admin_b', 'admin_c', 'admin_e', 'admin_f', 'admin_g', 'cashier_h', 'c5_nopos', 'c5_fin@till1', 'cashier_a@till1', 'cashier_a@till2', 'cashier_a@tillb', 'c5_set@tilloff', 'support:admin_a', 'support:cashier_a']
const FILE = resolve(POC, 'c5/ACCESS-MATRIX.md'), sh = process.argv.indexOf('--shard'), [part, of] = sh > 0 ? process.argv[sh + 1].split('/').map(Number) : [1, 1]
const registered = readFileSync(resolve(POC, 'server/start/routes_c5.ts'), 'utf8')
const routes = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes.filter((r) => r.uri.startsWith('/pos') && registered.includes(`'${r.name}'`))
const cell = (r, uri) => {
  const to = r.location ?? ''
  if (uri === '/pos/lock' && to === '/' && r.cookies.some((c) => c.includes('session='))) return '✓' // نجاحُه خروج
  if (r.status >= 300 && r.status < 400) return /^\/login/.test(to) ? 'خروج' : to.startsWith('/pos') ? '✓' : '⇢'
  return r.status === 403 ? '✗' : r.status === 401 || r.status === 419 ? 'خروج' : r.status === 500 ? '500' : '✓'
}
if (process.argv.includes('--write') || process.argv.includes('--check')) {
  const all = Object.assign({}, ...readdirSync(OUT).filter((f) => /^matrix\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(resolve(OUT, f), 'utf8'))))
  const rows = routes.map((r) => `${r.method} ${r.uri}`).filter((k) => all[k])
  const text = `# مصفوفةُ السماح والمنع لمسارات الصندوق — مولَّدة بـ\`node c5/matrix.mjs\`، لا تُحرَّر\n\nالحكمُ حكمُ Laravel على طلبِ JSON بلا مدخلات، وNode طابقه في كلّ خانة. ✓ وصل إلى المعالج · ✗ 403 · ⇢ حُوّل إلى خارج الصندوق (الجهازُ على فرعٍ أو متجرٍ آخر، أو لا متجر) · «خروج» تهدم Laravel الجلسةَ أو لا جلسة (للكتابة: 419).\n\`مستخدم@جهاز\`، و\`support:\` جلسةُ دعم.\n\n| المسار | ${['زائر', ...ACTORS].join(' | ')} |\n|---|${'---|'.repeat(ACTORS.length + 1)}\n${rows.map((k) => `| \`${k}\` | ${all[k].join(' | ')} |`).join('\n')}\n`
  if (process.argv.includes('--write')) { writeFileSync(FILE, text); console.log(`كُتبت ${rows.length} مسارًا × ${ACTORS.length + 1}`); process.exit(0) }
  const ok = existsSync(FILE) && readFileSync(FILE, 'utf8') === text
  console.log(ok ? `PASS  [c5] مصفوفةُ الصلاحيات كما أُودعت — ${rows.length} مسارًا` : 'FAIL  [c5] ACCESS-MATRIX.md يخالف الناتج — أعد node c5/matrix.mjs --write')
  process.exit(ok ? 0 : 1)
}
// رمزُ الرابط العامّ عشوائيٌّ ويُرسم في نصّ الورقة: يُسبق برمزٍ معلوم
const LINKS = `insert into document_links (business_id, token, linkable_type, linkable_id) select business_id, 'c5fixedtokenc5fixed' || id, 'App\\Models\\Order', id from orders`
let bad = 0, n = 0; const out = {}
await world(ACTORS, async () => {
  const fill = (uri) => uri.replace('{number}', id.rich).replace('{id}', uri.includes('print-jobs') ? id.j_wait : id.held).replace('{code}', 'base').replace('{item}', '1').replace('{addon}', '1').replace('{customer}', String(id.cu_plain))
  const list = routes.filter((_, i) => i % of === part - 1)
  for (const { method, uri } of list) {
    if (/\{/.test(fill(uri))) throw new Error('معاملٌ بلا قيمة: ' + uri)
    const people = [null, ...ACTORS], ask = (list) => run({ name: `matrix/${method} ${uri}`, as: 'admin_a', before: LINKS, steps: list.map((as) => ({ method, as, path: fill(uri), json: true, ...(method === 'GET' ? {} : { body: {} }) })) })
    let r = await ask(people)
    // T4C: من تهدم Laravel جلستَه يردّه Node إلى مالكها (409 أو ‎/session/resume‎)؛ فيُقارَن الباقون في تشغيلٍ ليس فيه
    const gone = new Set(people.filter((_, i) => (r.nodeReplies[i].status === 409 && r.nodeReplies[i].text.startsWith('C5: session')) || /\/session\/resume/.test(r.nodeReplies[i].location ?? '')))
    out[`${method} ${uri}`] = people.map((who, i) => (gone.has(who) ? 'خروج' : cell(r.laravel.replies[i], uri)))
    if (gone.size) r = await ask(people.filter((w) => !gone.has(w)))
    n += people.length
    if (!r.ok) { bad++; print(r) }
  }
})
writeFileSync(resolve(OUT, `matrix.${part}.json`), JSON.stringify(out))
console.log(`${bad ? 'FAIL' : 'PASS'}  [c5] المصفوفة — ${n} خانة، ${bad} مسارًا مختلفًا`)
process.exit(bad ? 1 : 0)
