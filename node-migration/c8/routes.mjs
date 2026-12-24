// C8 — جدولُ مسارات القسم من المانيفست ومن شيفرة المتحكّمات: node c8/routes.mjs [--check] ⇒ c8/routes.md
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), APP = resolve(POC, '..')
const { routes } = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8'))
const MINE = /^\/(admin\/(orders|preparation|customers|coupons|custom-order-templates)|my|gift-card)(\/|$)/
const done = new Set([...readFileSync(resolve(POC, 'server/start/routes_c8.ts'), 'utf8').matchAll(/^ {2}'([\w.-]+)': \[C/gm)].map((m) => m[1]).concat([...readFileSync(resolve(POC, 'server/start/routes_c8.ts'), 'utf8').matchAll(/\.as\('([\w.]+)'\)/g)].map((m) => m[1])))
/** ما هو لغيرنا وفق CLAIMS */
const PAPERS = ['customers.export.pdf', 'customers.statement', 'orders.exportPdf', 'orders.deliveryNote', 'orders.deliveryNoteThermal', 'orders.pdf', 'orders.receipt', 'orders.taxInvoice', 'preparation.receipt', 'preparation.sheet', 'preparation.deliveryNote', 'preparation.deliveryNoteThermal', 'preparation.invoiceDeliveryNote', 'preparation.invoiceInternalPdf', 'preparation.invoiceSheet'].map((n) => [`admin.${n}`, 'C15 (منقول)'])
const OTHERS = { ...Object.fromEntries(PAPERS), 'my.paper.sheet': 'C15 (منقول)', 'my.paper.pdf': 'C15 (منقول)', 'my.index': 'C9 (منقول)', 'my.paper': 'C9 (منقول)', 'admin.customers.xlsx': 'C2 (منقول)', 'admin.orders.xlsx': 'C2 (منقول)', 'admin.customers.paymentLink': 'C6 (قرار المنسّق)', 'store.giftcard': 'C9 (قرار المنسّق)', 'store.custom.giftcard': 'C9 (قرار المنسّق)' }
const MONEY = /balance|collect|items|payment|status$|move|destroy$|boutique-returns|invoiceMove|points|returns/i
/** جسمُ الدالّة بلا تعليقات، ومنه أصنافُ app/Support التي تناديها */
function services(action) {
  const [cls, method] = action.split('@'), file = resolve(APP, cls.replace('App\\', 'app/').replaceAll('\\', '/') + '.php')
  if (!existsSync(file)) return []
  const src = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''), at = src.search(new RegExp(`function ${method}\\(`))
  if (at < 0) return []
  let depth = 0, i = src.indexOf('{', at); const from = i
  for (; i < src.length; i++) { if (src[i] === '{') depth++; else if (src[i] === '}' && !--depth) break }
  const names = new Set([...src.slice(from, i).matchAll(/([A-Z]\w+)::/g)].map((m) => m[1]))
  return [...names].filter((n) => existsSync(resolve(APP, `app/Support/${n}.php`)) || existsSync(resolve(APP, `app/Support/RibbonPortal/${n}.php`)) || existsSync(resolve(APP, `app/Support/Lists/${n}.php`))).sort()
}
const mine = routes.filter((r) => MINE.test(r.uri)).sort((a, b) => (a.uri < b.uri ? -1 : a.uri > b.uri ? 1 : a.method < b.method ? -1 : 1))
const rows = mine.map((r) => {
  const pdf = r.flags.renders_pdf ? ' · PDF' : '', kind = r.method === 'GET' ? 'قراءة' : MONEY.test(r.name) ? 'كتابة · مال/مخزون' : 'كتابة'
  return `| ${r.method} ${r.uri} | ${r.name} | ${r.middleware.filter((m) => m !== 'web').join(' → ').replace('App\\Http\\Middleware\\', '')} | ${r.action.replace('App\\Http\\Controllers\\', '')} | ${services(r.action).join('، ')} | ${kind}${pdf} | ${OTHERS[r.name] ?? (done.has(r.name) ? 'مسجَّل في Node' : '—')} |`
})
const md = `# C8 — جدولُ المسارات (مولَّد: node c8/routes.mjs)\n\n${mine.length} مسارًا؛ المسجَّل في Node من هذا الفرع: ${mine.filter((r) => done.has(r.name)).length}. «الخدمات» أصنافُ app/Support المذكورةُ في جسم الدالّة وحده (مسحٌ نصّيّ: لا يتبع ما تستدعيه).\n\n| المسار | الاسم | الوسائط | المتحكّم | الخدمات | النوع | الحال |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}\n`
const out = resolve(POC, 'c8/routes.md')
if (process.argv.includes('--check')) { const same = existsSync(out) && readFileSync(out, 'utf8') === md; console.log(`${same ? 'PASS' : 'FAIL'}  [c8] جدول المسارات — ${mine.length}`); process.exit(same ? 0 : 1) }
writeFileSync(out, md); console.log(`c8/routes.md: ${mine.length} مسارًا`)
