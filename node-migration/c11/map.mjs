// C11 — c11/routes.md من المانيفست: كلُّ مسارٍ في القسم، وسائطُه، ومتحكّمُه، والأصنافُ التي يناديها، وحكمُه (قراءة/كتابة/مال)، ومعالجُه في Node
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), ROOT = resolve(POC, '..')
const all = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes.filter((r) => !r.ref_patch && r.method !== 'HEAD')
const mine = all.filter((r) => /^\/?admin\/(purchases|suppliers|expenses|expense-types)(\/|$)/.test(r.uri.replace(/^\//, '')) || /^admin\.inventory\.receipts(\.\w+)?$/.test(r.name ?? ''))
const node = Object.fromEntries([...readFileSync(resolve(POC, 'server/start/routes_c11.ts'), 'utf8').matchAll(/^ {2}'([\w.]+)': \[C, '(\w+)'\]/gm)].map((m) => [m[1], m[2]]))
const cache = {}
function body(action) {
  const [cls, fn] = action.split('@'), file = resolve(ROOT, 'app/' + cls.replace(/^App\\/, '').replaceAll('\\', '/') + '.php')
  const src = (cache[file] ??= readFileSync(file, 'utf8').replace(/\/\*[^]*?\*\/|\/\/.*$/gm, ''))
  const at = src.search(new RegExp(`function ${fn}\\(`)), rest = src.slice(at + 9), end = rest.search(/\n {4}(?:public|private|protected) /)
  return end < 0 ? rest : rest.slice(0, end)
}
const MONEY = /SupplierInvoices::(approve|cancel)|SupplierPayments::(approve|pay|reverse)|SupplierSettlements::(pay|reverse)|GoodsReceipts::approve|Ledger::post/
const OTHERS = { 'admin.suppliers.xlsx': 'C2 (routes_c2.ts)', 'admin.expenses.store': 'L-T5B (t2)', 'admin.expenses.xlsx': 'C2', 'admin.expenses.exportPdf': 'C15 (PDF)', 'admin.purchases.pdf': 'C15 (PDF)', 'admin.inventory.receipts.pdf': 'C15 (PDF)', 'admin.purchases.invoices.pdf': 'C15 (PDF)', 'admin.suppliers.export.pdf': 'C15 (PDF)' }
const rows = mine.map((r) => {
  const b = body(r.action), services = [...new Set([...b.matchAll(/(?:\\App\\Support\\)?\b([A-Z]\w+)::(?!class|where|orderBy|in\b|exists|unique|with\b|find|create|select|when)(\w+)\(/g)].map((m) => `${m[1]}::${m[2]}`).filter((s) => !/^(Rule|DB|Storage|Inertia|Carbon|Str)::/.test(s)))]
  const kind = r.method === 'GET' ? 'قراءة' : MONEY.test(b) ? 'كتابة · مال' : 'كتابة'
  return `| ${r.method} \`${r.uri}\` | ${r.name} | ${r.middleware.slice(1).join(' → ')} | ${r.action.replace('App\\Http\\Controllers\\Admin\\', '')} | ${services.join('، ')} | ${kind} | ${node[r.name] ?? OTHERS[r.name] ?? '**غير منقول**'} |`
})
writeFileSync(resolve(POC, 'c11/routes.md'), `# C11 — مساراتُ المشتريات والموردين والاستلام والمصروفات (مولَّد: node c11/map.mjs)\n\n${mine.length} مسارًا، ${mine.filter((r) => node[r.name]).length} في Node.\n\n| المسار | الاسم | الوسائط (بعد web) | المتحكّم | الخدمات | النوع | المعالج |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}\n`)
console.log(mine.length, 'routes; node:', mine.filter((r) => node[r.name]).length, '; missing:', mine.filter((r) => !node[r.name]).map((r) => r.name).join(', '))
