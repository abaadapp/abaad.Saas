// C7 — جدولُ مسارات القسم من المانيفست وشيفرة Laravel: c7/routes.md.   node c7/routes.mjs [--check]
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const poc = resolve(import.meta.dirname, '..'), repo = resolve(poc, '..')
const rows = JSON.parse(readFileSync(resolve(poc, 'manifest/routes.json'), 'utf8')).routes.filter((r) => /^\/admin\/(finance|bank|payroll)(\/|$)/.test(r.uri))
const mine = readFileSync(resolve(poc, 'server/start/routes_c7.ts'), 'utf8')
const COMMON = ['web', 'auth', 'export.tenant', 'tenant', 'business', 'panel', 'ability', 'plan']
/** أصنافُ الخدمة في جسم الفعل وما يناديه من دوالّ المتحكّم نفسه (مستوىً واحد) */
function services(source, action) {
  const file = readFileSync(resolve(repo, source.split(':')[0]), 'utf8')
  const body = (name) => new RegExp(`function ${name}\\([\\s\\S]*?\\n    \\}\\n`).exec(file)?.[0] ?? ''
  const own = body(action), text = own + [...own.matchAll(/(?:\$this->|self::)(\w+)\(/g)].map((m) => body(m[1])).join('')
  const supports = new Set([...file.matchAll(/^use App\\Support\\(?:\w+\\)*(\w+);/gm)].map((m) => m[1]))
  return { text, list: [...new Set([...text.matchAll(/\b([A-Z]\w+)::/g)].map((m) => m[1]))].filter((c) => supports.has(c) && !['Demo', 'Permissions'].includes(c)).sort() }
}
const MONEY = /Ledger::(post|reverse)|record|syncOpening|settle|clear\(|bounce|post\(|pay|grant|consolidate|Draft::open|recalculate/i
let out = '# مسارات C7 — مولَّد من `c7/routes.mjs`، لا يُحرَّر\n\n| المسار | الاسم | وسائط فوق سلسلة اللوحة | المتحكّم | الخدمات | النوع | الحال |\n|---|---|---|---|---|---|---|\n'
// ما لم يُسجَّل يبقى عند Laravel، وسببُه
const WAITS = {
  'admin.finance.xlsx': 'منقولٌ في C2 (`routes_c2.ts`)', 'admin.finance.pdf': 'PDF (قرار المالك)', 'admin.finance.customerStatement.pdf': 'PDF (قرار المالك)',
  'admin.finance.paymentLinks': 'ينتظر `PaymentLinks` من C6', 'admin.finance.paymentLinks.store': 'ينتظر `PaymentLinks` من C6', 'admin.finance.paymentLinks.cancel': 'ينتظر `PaymentLinks` من C6',
  'admin.finance.customerBill': 'ينتظر `CustomerInvoices::issue` من C6', 'admin.finance.transactionPaper': 'ينتظر ورقة البيع (`PdfController::saleHtml`، Blade)',
}
const n = {}
for (const r of rows) {
  const action = r.action.replace(/^App\\Http\\Controllers\\/, ''), { text, list } = services(r.source, action.split('@')[1])
  const read = r.method === 'GET', kind = read ? 'قراءة' : MONEY.test(text) ? 'كتابة · مال' : 'كتابة'
  const state = mine.includes(`'${r.name}'`) ? 'منقول' : WAITS[r.name] ?? 'لم يُنقل'
  n[state] = (n[state] ?? 0) + 1
  out += `| ${r.method} ${r.uri} | ${r.name} | ${r.middleware.filter((m) => !COMMON.includes(m)).join(' ') || '—'} | ${action.replaceAll('\\', '/')} | ${list.join('، ') || '—'} | ${kind} | ${state} |\n`
}
out += `\nالمجموع ${rows.length}: ${Object.entries(n).map(([k, v]) => `${k} ${v}`).join(' · ')}. وسلسلةُ اللوحة لكلّها: ${COMMON.join(' ← ')}.\n`
const file = resolve(import.meta.dirname, 'routes.md')
if (process.argv.includes('--check')) { const same = readFileSync(file, 'utf8') === out; console.log(same ? `ok routes: ${rows.length}` : 'FAIL routes.md: شغّل node c7/routes.mjs'); process.exit(same ? 0 : 1) }
writeFileSync(file, out); console.log(out.split('\n').at(-2))
