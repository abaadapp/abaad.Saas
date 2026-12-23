// C2 بند ١ — يولّد c2/map.md: كلّ مسار تقارير/تصدير/طباعة من المانيفست، ومتحكّمه، والخدمات التي يستدعيها (مسح نصّيّ ثابت للدالّة وما تستدعيه في صنفها)، وما يكتبه.
//   node c2/map.mjs            (يكتب الملفّ) · --check (يفشل إن اختلف المودَع عن المولَّد)
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const REPO = resolve(import.meta.dirname, '../..')
const routes = JSON.parse(readFileSync(resolve(REPO, 'node-migration/manifest/routes.json'), 'utf8')).routes
const RX = /report|export|\/pdf|\.pdf|-pdf|xlsx|csv|\/print|thermal|\/sheet|\/paper|dashboard|statement|receipt$|tax-invoice|delivery-note|final-invoice|subscription-file|\/book$/i
const pick = routes.filter((r) => !r.ref_patch && r.method !== 'HEAD' && (RX.test(r.uri) || /\.(xlsx|csv|pdf)$/i.test(r.name ?? '') || r.flags.renders_pdf))
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/[^\n]*/g, '$1')
const cache = new Map()
/** جسم كلّ دالّة في الملفّ: الاسم → النصّ (بمطابقة الأقواس) */
function methods(file) {
  if (cache.has(file)) return cache.get(file)
  const s = strip(readFileSync(resolve(REPO, file), 'utf8')); const out = {}
  for (const m of s.matchAll(/function\s+(\w+)\s*\(/g)) {
    let i = s.indexOf('{', m.index); const semi = s.indexOf(';', m.index); if (i < 0 || (semi >= 0 && semi < i)) continue
    let d = 0, j = i; for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) break }
    out[m[1]] = s.slice(i, j + 1)
  }
  cache.set(file, out); return out
}
const IGNORE = new Set(['self', 'static', 'parent', 'Inertia', 'Carbon', 'Str', 'Arr', 'Rule', 'DB', 'Storage', 'Log', 'Cache', 'Alignment', 'Fill', 'Coordinate'])
function analyse(r) {
  const file = r.source?.replace(/:\d+$/, ''); const name = r.action.split('@')[1] ?? '__invoke'
  if (!file) return { calls: [], body: '' }
  let ms; try { ms = methods(file) } catch { return { calls: [], body: '' } }
  const seen = new Set(), todo = [name]; let body = ''
  while (todo.length) {
    const n = todo.pop(); if (seen.has(n) || !ms[n]) continue
    seen.add(n); body += ms[n] + '\n'
    for (const m of ms[n].matchAll(/(?:\$this->|self::|static::)(\w+)\s*\(/g)) todo.push(m[1])
  }
  const calls = new Set(); for (const m of body.matchAll(/\\?(?:App\\\w+\\)*([A-Z]\w+)::(\w+)\s*\(/g)) if (!IGNORE.has(m[1])) calls.add(`${m[1]}::${m[2]}`)
  if (/ReportData::\$/.test(body)) calls.add(`ReportData::${r.uri.includes('{report}') ? '{report}' : name}`)
  return { calls: [...calls].sort(), body }
}
const WRITE = /(->|::)(create|update|insert|delete|save|forceFill|increment|decrement|updateOrCreate|firstOrCreate|upsert|restore)\(/
const rows = pick.map((r) => {
  const { calls, body } = analyse(r)
  const audit = calls.includes('Activity::log'), other = body.split('\n').some((l) => WRITE.test(l) && !/Activity::/.test(l))
  const pdf = r.flags.renders_pdf || /Pdf::|pdf\(/.test(body), sheet = /Workbook|Exports::|Spreadsheet/.test(body) || /xlsx|csv|\/export\//.test(r.uri)
  const report = /^\/admin\/reports(\/|$)/.test(r.uri)
  let own
  if (r.method !== 'GET') own = 'كتابة — ليست لي'
  else if (r.uri.startsWith('/super-admin') || r.uri.startsWith('/pi/') || r.uri.startsWith('/q/') || r.uri.startsWith('/sign/')) own = pdf ? 'المنصّة (L-T12) — جرد PDF فقط' : 'المنصّة (L-T12)'
  else if (pdf) own = 'PDF — يرسمه ويسجّله C15 (server/start/routes_c15.ts)؛ والأرقامُ من server/app/reports'
  else if (other) own = 'يكتب صفوفًا — ليست لي'
  else if (sheet) own = audit ? 'بند ٦ (بيانات وترميز) — يكتب سجلّ النشاط' : 'بند ٦ (بيانات وترميز)'
  else if (report) own = 'بند ٤ — قراءة فقط'
  else if (/^\/(admin\/dashboard(\/stats)?|app)$/.test(r.uri)) own = 'قراءة — إحصاءات اللوحة (بعد التقارير)'
  else own = 'شاشة قسمٍ آخر'
  return { r, calls, audit, other, pdf, sheet, own }
})
const esc = (s) => String(s).replace(/\|/g, '\\|')
const order = ['بند ٤', 'بند ٦', 'قراءة', 'PDF', 'المنصّة', 'شاشة', 'يكتب', 'كتابة']
const rank = (o) => order.findIndex((x) => o.startsWith(x))
rows.sort((a, b) => rank(a.own) - rank(b.own) || (a.r.uri < b.r.uri ? -1 : 1))
const count = {}; for (const x of rows) count[x.own] = (count[x.own] ?? 0) + 1
let md = `# خريطة مسارات التقارير والتصدير والطباعة (مولَّدة: \`node c2/map.mjs\` — لا تُحرَّر يدويًّا)\n\n`
md += `المصدر: \`manifest/routes.json\` + مسح نصّيّ لجسم الدالّة وكلّ ما تستدعيه داخل صنفها. الأعلام heuristic: «يكتب» = استدعاء كتابةٍ ظاهر في المتحكّم نفسه.\n\n`
md += `| التصنيف | العدد |\n|---|---|\n` + Object.entries(count).map(([k, v]) => `| ${k} | ${v} |`).join('\n') + `\n| **المجموع** | **${rows.length}** |\n\n`
md += `حرّاس مشتركة لمسارات \`admin/*\`: \`auth → export.tenant → tenant → business → panel → ability → plan\`. وفوقها لكلّ تقرير \`Reports::sectionForRoute\` (صلاحيّة قسم التقرير لا «التقارير»)، و\`CheckPlanFeature\` (ميزة الباقة)، ولسجلّ النقل \`TRANSFER_VIEW_ALL\`.\n\n`
md += `| الطريقة | المسار | الاسم | المتحكّم | الصفحة | الخدمات | يكتب | التصنيف |\n|---|---|---|---|---|---|---|---|\n`
for (const { r, calls, audit, other, own } of rows) md += `| ${r.method} | \`${esc(r.uri)}\` | ${r.name ?? '—'} | ${r.action.replace('App\\Http\\Controllers\\', '')} | ${(r.inertia_components ?? []).join(' ') || '—'} | ${calls.map((c) => `\`${c}\``).join(' ') || '—'} | ${[audit && 'activity_logs', other && 'صفوف'].filter(Boolean).join('، ') || '—'} | ${own} |\n`
const out = resolve(import.meta.dirname, 'map.md')
if (process.argv.includes('--check')) { const ok = readFileSync(out, 'utf8') === md; console.log(ok ? 'PASS  map.md يطابق المولَّد' : 'FAIL  map.md قديم — شغّل node c2/map.mjs'); process.exit(ok ? 0 : 1) }
writeFileSync(out, md); console.log(rows.length, count)
