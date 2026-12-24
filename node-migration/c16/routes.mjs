// C16 — الجدولُ الصارم لمسارات واتساب وإنستقرام: من المانيفست، وعددُ ما قورن من كلٍّ منها مع Laravel، ومن يملكه. يكتب c16/routes.md وt11/route_status.json.
//   node c16/routes.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import scenarios from './scenarios.mjs'
import { cases } from './pages.mjs'
const POC = resolve(import.meta.dirname, '..'), read = (f) => readFileSync(resolve(POC, f), 'utf8')
const mine = read('server/start/routes_c16.ts'), names = new Set([...mine.matchAll(/'([\w.-]+)'/g)].map((m) => m[1])), short = (n) => n.replace(/^admin\./, '').replace(/^super-admin\.(businesses\.whatsapp\.|whatsapp\.)?/, '')
const registered = (n) => n && [n, short(n), short(n).replace(/^integrations\.whatsapp\./, ''), short(n).replace(/^integrations\./, ''), short(n).replace(/^whatsappInbox\./, '')].some((x) => names.has(x))
/** النطاقُ كما حدّده t11/routes_table.py (69)، ومعه صفحةُ التكاملات التي لا تُعدّ فيه */
const inScope = (u) => /^\/admin\/(whatsapp-inbox|integrations\/(whatsapp|instagram)|marketing\/whatsapp)(\/|-business$|$)/.test(u) || u === '/admin/integrations/connect/{tool}' || /^\/(webhooks\/(whatsapp|instagram)|instagram\/deletion|connect\/whatsapp)(\/|$)/.test(u) || ['/admin/employees/whatsapp-inbox', '/admin/customer-invoices/{id}/whatsapp-send'].includes(u)
/** لوحةُ المنصّة: 32 مسارًا (progress/OWNERS.md، بموافقة المالك 12-24) */
const PLATFORM = /^\/super-admin\/(whatsapp\/|whatsapp-campaigns\/|automations\/|instagram\/|businesses\/\{id\}\/whatsapp)/, platform = (u) => PLATFORM.test(u)
const OTHER = [[/marketing\/whatsapp/, 'C9'], [/customer-invoices/, 'C6'], [/employees\/whatsapp-inbox/, 'C4']]
const any = new Proxy({}, { get: (_, k) => (k === 'jobs' ? new Proxy({}, { get: () => 'x' }) : typeof k === 'string' ? '1' : undefined) })
const rows = JSON.parse(read('manifest/routes.json')).routes.filter((r) => r.method && !r.ref_patch && (inScope(r.uri) || platform(r.uri) || r.uri === '/admin/integrations'))
const rx = (u) => new RegExp('^' + u.replace(/[.]/g, '\\.').replace(/\{[^}]+\}/g, '[^/]+') + '$'), count = new Map(rows.map((r) => [r.key, { scenarios: new Set(), races: 0, pages: 0 }]))
const find = (method, path) => { const p = path.split('?')[0]; const hit = rows.filter((r) => r.method === method && rx(r.uri).test(p)); return hit.sort((a, b) => a.uri.split('{').length - b.uri.split('{').length)[0]?.key }
for (const d of scenarios(any)) for (const s of d.steps.flatMap((x) => x.parallel?.map((y) => ({ ...y, race: true })) ?? [x])) { const hook = s.hook || s.say !== undefined || s.press !== undefined; if (s.sql || s.job || s.call) continue; const k = find(s.method ?? 'POST', (typeof s.path === 'function' ? s.path('1') : s.path) ?? (hook ? '/webhooks/whatsapp' : '')); if (k) { count.get(k).scenarios.add(d.name); if (s.race) count.get(k).races++ } }
for (const c of cases()) { const k = find('GET', c.path); if (k) count.get(k).pages += c.as.length * (c.raw || c.json ? 1 : 2) * (c.langs ?? ['ar', 'en']).length }
const out = [], status = {}, sum = {}, plat = {}, blank = []
for (const r of rows.sort((a, b) => (a.uri + a.method < b.uri + b.method ? -1 : 1))) {
  const by = OTHER.find(([x]) => x.test(r.uri))?.[1], n = count.get(r.key), own = registered(r.name)
  const st = by ? `عند ${by}` : own && (n.scenarios.size || n.pages) ? 'complete' : own ? 'مسجَّلٌ بلا إثبات' : '501'
  if (!by && st !== 'complete') blank.push(`${r.key} ${st}`)
  const why = by ? `سجّله ${by}، وحكمُه في PROGRESS-${by}.md — لم أقسه ولا أعدّه` : [n.scenarios.size && `${n.scenarios.size} سيناريو`, n.races && 'منها تزامن', n.pages && `${n.pages} طلب صفحة`].filter(Boolean).join(' · ')
  if (platform(r.uri)) plat[st] = (plat[st] ?? 0) + 1
  else if (r.uri !== '/admin/integrations') sum[st] = (sum[st] ?? 0) + 1
  out.push(`| ${r.method} | \`${r.uri}\` | ${st} | ${why} |`)
  if (!platform(r.uri)) status[`${r.method} ${r.uri.slice(1)}`] = [by ? 'deferred' : st === 'complete' ? 'complete' : 'partial501', why]
}
const md = `# مسارات واتساب وإنستقرام — الحالةُ المقيسة (مولَّد: node c16/routes.mjs)\n\nالنطاقُ 69 مسارًا كما عدّها L-T11 (بلا \`GET /admin/integrations\`، وهي منقولةٌ هنا زيادةً). «complete»: مسجَّلٌ من المانيفست، لا 501 يُبلَغ فيه، وكلُّ سيناريو له مطابقٌ لـLaravel ردًّا وجلسةً وكلَّ جدولٍ ونداءً خارجًا.\n\n${Object.entries(sum).map(([k, v]) => `**${k}: ${v}**`).join(' · ')} · المجموع ${Object.values(sum).reduce((a, b) => a + b, 0)}\n\nولوحةُ المنصّة فوقها (\`/super-admin\`، من OWNERS.md): ${Object.entries(plat).map(([k, v]) => `**${k}: ${v}**`).join(' · ')}\n\n| الطريقة | المسار | الحالة | ما قورن |\n|---|---|---|---|\n${out.join('\n')}\n`
if (process.argv.includes('--check')) { const same = read('c16/routes.md') === md && !blank.length; console.log(same ? 'PASS  c16/routes.md = المقيس' : `FAIL  c16/routes.md قديمٌ أو فيه ناقص: ${blank}`); process.exit(same ? 0 : 1) }
writeFileSync(resolve(POC, 'c16/routes.md'), md); writeFileSync(resolve(POC, 't11/route_status.json'), JSON.stringify(status, null, 1) + '\n')
console.log(JSON.stringify(sum), 'المنصّة', JSON.stringify(plat), blank); process.exit(0)
