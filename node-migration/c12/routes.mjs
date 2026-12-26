// C12 — جدول مسارات القسم من المانيفست ومصدر المتحكّمات: يكتب routes.md.   node c12/routes.mjs [--check]
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), REPO = existsSync(resolve(POC, 'laravel-ref/app')) ? resolve(POC, 'laravel-ref') : resolve(POC, '..')
export const SECTIONS = ['businesses', 'signup-requests', 'subscriptions', 'plans', 'business-addons', 'addon-orders', 'agreements', 'invoices', 'invoice-corrections', 'documents', 'service-terms', 'platform-invoice-design', 'platform-attachments', 'users', 'settings', 'sectors', 'demo', 'activity', 'pos-catalog', 'payroll-expenses']
export const routes = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes.filter((r) => SECTIONS.some((s) => r.uri === '/super-admin/' + s || r.uri.startsWith('/super-admin/' + s + '/')))
const registered = new Set([...readFileSync(resolve(POC, 'server/start/routes_c12.ts'), 'utf8').matchAll(/'(super-admin\.[^']+)':/g)].map((m) => m[1]))
/** خارج القسم وإن كان مسارُه تحته: يملكه غيرُنا في CLAIMS */
const OTHERS = { 'WhatsAppController': 'C16 (منقول في t11/gen)', 'WhatsAppBillingController': 'C16 (منقول في t11/gen)', 'WhatsAppClientLinkController': 'C16 (منقول في t11/gen)', 'UserController@index': 'L-T12 (منقول في t12)', 'PageController@usersShow': 'L-T12 (منقول في t12)', 'SectorController@index': 'L-T12 (منقول في t12)', 'SectorController@show': 'L-T12 (منقول في t12)', 'BusinessController@index': 'L-T12 (منقول في t12)' }
const MONEY = /Billing|AddonOrders|markPaid|Invoice|Subscription(?!WhatsApp)|PricingPolicy|settle|payment/
function body(action) {
  const [cls, m] = action.split('@'), file = resolve(REPO, cls.replace(/^App\\/, 'app/').replaceAll('\\', '/') + '.php')
  if (!existsSync(file)) return { src: '', all: '' }
  const all = readFileSync(file, 'utf8'), at = all.search(new RegExp(`function ${m}\\(`)); let i = all.indexOf('{', at), depth = 0, end = i
  for (; end < all.length; end++) { if (all[end] === '{') depth++; else if (all[end] === '}' && --depth === 0) break }
  let src = all.slice(i, end)
  for (const [, h] of src.matchAll(/(?:\$this->|self::)(\w+)\(/g)) { const k = all.search(new RegExp(`function ${h}\\(`)); if (k > 0 && h !== m) src += all.slice(k, k + 2500) }
  return { src, all }
}
const rows = routes.map((r) => {
  const { src, all } = body(r.action), uses = new Set([...all.matchAll(/^use App\\(?:Support|Models)\\(?:\w+\\)*(\w+);/gm)].map((m) => m[1]))
  const called = [...new Set([...src.matchAll(/(?:\\App\\Support\\(?:\w+\\)*)?(\b[A-Z]\w+)::/g)].map((m) => m[1]))].filter((c) => uses.has(c) || src.includes('\\' + c + '::'))
  const short = r.action.replace(/.*\\/, ''), other = OTHERS[short] ?? OTHERS[short.split('@')[0]]
  const kind = r.flags.renders_pdf ? 'pdf' : r.method !== 'GET' ? 'write' : 'read'
  return `| ${r.method} | \`${r.uri.replace('/super-admin', '')}\` | ${r.name.replace('super-admin.', '')} | ${short} | ${r.middleware.slice(1).join(' → ')} | ${called.join(', ') || '—'} | ${kind}${kind !== 'read' && MONEY.test(src) ? ' · money' : ''} | ${other ?? (registered.has(r.name) ? 'node' : '—')} |`
})
const text = `# مسارات C12 — مولَّد: \`node c12/routes.mjs\` (لا يُحرَّر بيد)\n\n${routes.length} مسارًا تحت \`/super-admin\`؛ مسجَّلٌ منها في \`start/routes_c12.ts\`: ${routes.filter((r) => registered.has(r.name)).length}. «مسجَّل» لا تعني «مكتمل»: الاكتمالُ في PROGRESS-C12.md.\n\n| الطريقة | المسار | الاسم | المتحكّم | الوسائط | الخدمات (مسح ثابت) | النوع | Node |\n|---|---|---|---|---|---|---|---|\n${rows.join('\n')}\n`
if (process.argv[1] === import.meta.filename) {
  const file = resolve(import.meta.dirname, 'routes.md')
  if (process.argv.includes('--check')) { const ok = existsSync(file) && readFileSync(file, 'utf8') === text; console.log(ok ? `PASS  [c12] جدول المسارات محدَّث — ${routes.length}` : 'FAIL  [c12] routes.md قديم: node c12/routes.mjs'); process.exit(ok ? 0 : 1) }
  writeFileSync(file, text); console.log(`routes.md: ${routes.length}`)
}
