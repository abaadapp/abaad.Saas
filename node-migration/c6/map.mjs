// C6 بند ١ — يولّد c6/routes.md من المانيفست: كلُّ مسارٍ في نطاق C6، ووسائطه، ومتحكّمه، والخدماتُ التي يبلغها، وهل يكتب، وهل يمسّ المال.
//   node c6/map.mjs   (يكتب الملفّ) · --check (يفشل إن اختلف المودَع عن المولَّد)
// مسحٌ نصّيّ ثابت: «يبلغ» = ما تستدعيه الدالّةُ ودوالُّ صنفها، ثمّ ما تستدعيه أصنافُ app/Support إلى عمق ٣. إشارةٌ لا برهان.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
const REPO = resolve(import.meta.dirname, '../..')
const routes = JSON.parse(readFileSync(resolve(REPO, 'node-migration/manifest/routes.json'), 'utf8')).routes
const MINE = /^\/(admin\/(customer-invoices|customer-payments|quotations|delivery-notes|projects)(\/|$)|admin\/integrations\/paymob$|(pi|q|quote|sign|r)\/|webhooks\/paymob$)/
const NEAR = /^\/admin\/customers\/\{id\}\/payment-link$|^\/admin\/finance\/(payment-links|paymob)/
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|\s)\/\/[^\n]*/g, '$1')
const files = new Map()
;(function walk(d) { for (const e of readdirSync(d, { withFileTypes: true })) e.isDirectory() ? walk(join(d, e.name)) : e.name.endsWith('.php') && files.set(e.name.slice(0, -4), join(d, e.name)) })(resolve(REPO, 'app/Support'))
const cache = new Map()
function methods(file) {
  if (cache.has(file)) return cache.get(file)
  const s = existsSync(file) ? strip(readFileSync(file, 'utf8')) : '', out = {}
  for (const m of s.matchAll(/function\s+(\w+)\s*\(/g)) {
    let i = s.indexOf('{', m.index), d = 0, j = i
    if (i < 0) continue
    for (; j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) break }
    out[m[1]] = s.slice(i, j + 1)
  }
  cache.set(file, out); return out
}
/** (ملفّ، دالّة) ⇒ جسمُها وأجسامُ ما تستدعيه في صنفها */
function body(file, name) {
  const ms = methods(file), seen = new Set(), todo = [name]; let out = ''
  while (todo.length) {
    const n = todo.pop(); if (seen.has(n) || !ms[n]) continue
    seen.add(n); out += ms[n] + '\n'
    for (const m of ms[n].matchAll(/(?:\$this->|self::|static::)(\w+)\s*\(/g)) todo.push(m[1])
  }
  return out
}
const calls = (b) => [...new Set([...b.matchAll(/\b([A-Z]\w+)::(\w+)\s*\(/g)].filter((m) => files.has(m[1])).map((m) => `${m[1]}::${m[2]}`))]
function reach(file, name, depth = 3) {
  const all = new Map(); let front = calls(body(file, name)).map((c) => [c, 1])
  while (front.length) {
    const next = []
    for (const [c, d] of front) if (!all.has(c)) { all.set(c, d); if (d < depth) for (const x of calls(body(files.get(c.split('::')[0]), c.split('::')[1]))) next.push([x, d + 1]) }
    front = next
  }
  return all
}
const MONEY = /^(Ledger|Books|CustomerPayments|PaymobRefunds|PaymobSettlements)::(post|record|cancel|reverse|refund|settle)|^CustomerInvoices::(issue|cancel|creditNote|create)|^CustomerInvoiceEdits::(apply|replace)/
const rows = routes.filter((r) => !r.ref_patch && r.method !== 'HEAD' && (MINE.test(r.uri) || NEAR.test(r.uri))).map((r) => {
  const file = resolve(REPO, (r.source ?? '').replace(/:\d+$/, '')), [cls, fn = '__invoke'] = r.action.replace('App\\Http\\Controllers\\', '').split('@')
  const b = body(file, fn), all = reach(file, fn), deep = [...all.keys()]
  const pdf = /pdf$/.test(r.uri) || r.flags.renders_pdf
  const own = NEAR.test(r.uri) ? 'قسمٌ آخر (C7 الماليّة / C8 العملاء) — PROGRESS §7' : /^\/(pi|q|sign)\//.test(r.uri) ? (pdf ? '501 مسمّى (PDF)' : 'C6 — صفحةُ وثيقةِ منصّة') : pdf ? '501 مسمّى (PDF)' : 'C6'
  return { r, cls, fn, direct: calls(b), classes: [...new Set(deep.map((c) => c.split('::')[0]))].sort(), read: r.method === 'GET', money: r.method !== 'GET' && deep.some((c) => MONEY.test(c)), own }
})
const esc = (s) => String(s).replace(/\|/g, '\\|')
const byChain = new Map(); for (const x of rows) { const k = x.r.middleware.join(' → '); byChain.set(k, [...(byChain.get(k) ?? []), x]) }
const count = {}; for (const x of rows) count[x.own] = (count[x.own] ?? 0) + 1
let md = '# مسارات C6 وخدماتها (مولَّد: `node c6/map.mjs` — لا يُحرَّر)\n\n| الملكيّة | العدد |\n|---|---|\n' + Object.entries(count).map(([k, v]) => `| ${k} | ${v} |`).join('\n') + `\n| **المجموع** | **${rows.length}** |\n`
for (const [chain, list] of byChain) {
  md += `\n## \`${esc(chain)}\` (${list.length})\n\n| الطريقة | المسار | الاسم | المتحكّم | النوع | خدمات مباشرة | أصنافٌ تُبلَغ (عمق ٣) | الملكيّة |\n|---|---|---|---|---|---|---|---|\n`
  for (const { r, cls, fn, direct, classes, read, money, own } of list) md += `| ${r.method} | \`${esc(r.uri)}\` | ${r.name ?? '—'} | ${cls}@${fn} | ${read ? 'قراءة' : money ? '**كتابة ماليّة**' : 'كتابة'} | ${direct.map((c) => `\`${c}\``).join(' ') || '—'} | ${classes.length} ${classes.length ? '(' + classes.slice(0, 12).join(' ') + (classes.length > 12 ? ' …' : '') + ')' : ''} | ${own} |\n`
}
const freq = {}; for (const x of rows.filter((y) => y.own === 'C6')) for (const c of x.classes) freq[c] = (freq[c] ?? 0) + 1
md += '\n## الأصنافُ المبلوغة من مسارات C6 (الأسطر، وعدد المسارات)\n\n| الصنف | الأسطر | المسارات |\n|---|---|---|\n' + Object.entries(freq).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([c, n]) => `| ${c} | ${readFileSync(files.get(c), 'utf8').split('\n').length - 1} | ${n} |`).join('\n') + '\n'
const out = resolve(import.meta.dirname, 'routes.md')
if (process.argv.includes('--check')) { const ok = existsSync(out) && readFileSync(out, 'utf8') === md; console.log(ok ? `PASS  routes.md يطابق المولَّد (${rows.length} مسارًا)` : 'FAIL  routes.md قديم — شغّل node c6/map.mjs'); process.exit(ok ? 0 : 1) }
writeFileSync(out, md); console.log(rows.length, count)
