// C5 — جدولُ المسارات الـ47 من المانيفست: الوسائط، المتحكّم، أصنافُ app/Support التي يناديها (مسحٌ نصّيّ للدالّة وما تناديه من صنفها)، قراءةٌ أم كتابةٌ أم مال، وحالُها في Node.
//   node c5/routes-table.mjs            يكتب c5/routes.md
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), REPO = resolve(POC, '..')
const routes = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes.filter((r) => /^\/pos(\/|$)/.test(r.uri))
const registered = readFileSync(resolve(POC, 'server/start/routes_c5.ts'), 'utf8')
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1')
const cache = {}
const source = (cls) => (cache[cls] ??= strip(readFileSync(resolve(REPO, cls.replace(/^App\\/, 'app/').replaceAll('\\', '/') + '.php'), 'utf8')))
function body(src, fn) {
  const m = new RegExp(`function ${fn}\\s*\\(`).exec(src); if (!m) return ''
  let i = src.indexOf('{', src.indexOf(')', m.index)), d = 0, from = i
  for (; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && --d === 0) break }
  return src.slice(from, i + 1)
}
function services(cls, fn, seen = new Set()) {
  if (seen.has(fn)) return []
  seen.add(fn)
  const src = source(cls), text = body(src, fn), imports = new Map([...src.matchAll(/^use (App\\(?:Support|Mail|Models)[\\\w]*)(?: as (\w+))?;/gm)].map((m) => [m[2] ?? m[1].split('\\').at(-1), m[1]]))
  const used = [...text.matchAll(/\b([A-Z]\w+)(?:::|\()/g)].map((m) => m[1]).concat([...text.matchAll(/new ([A-Z]\w+)/g)].map((m) => m[1])).filter((n) => imports.get(n)?.startsWith('App\\Support') || imports.get(n)?.startsWith('App\\Mail')).concat([...text.matchAll(/\\App\\Support\\([\w\\]+)::/g)].map((m) => m[1]))
  return [...used, ...[...text.matchAll(/(?:\$this->|self::)(\w+)\(/g)].flatMap((m) => services(cls, m[1], seen))]
}
const MONEY = /checkout|hold|movements|coupon|balance|items|payment|discard/
const rows = routes.map((r) => {
  const [cls, fn] = r.action.split('@'), used = [...new Set(services(cls, fn))].sort()
  const kind = r.method === 'GET' ? 'قراءة' : MONEY.test(r.name) ? 'كتابة · مال' : 'كتابة'
  const here = registered.includes(`'${r.name}'`) ? 'Node (C5)' : 'Laravel'
  return `| ${r.method} | \`${r.uri}\` | ${r.name} | ${cls.replace('App\\Http\\Controllers\\', '')}@${fn} | ${r.middleware.filter((m) => !['web', 'auth', 'export.tenant', 'tenant', 'business', 'ability', 'plan', 'pos.branch'].includes(m)).join(' ') || '—'} | ${kind} | ${used.join('، ') || '—'} | ${here} |`
})
writeFileSync(resolve(POC, 'c5/routes.md'), `# مسارات الصندوق \`/pos/*\` — مولَّد من \`manifest/routes.json\` بـ\`node c5/routes-table.mjs\`، لا يُحرَّر\n\nسلسلةُ المجموعة كلّها: \`web → auth → export.tenant → tenant → business → ability → plan → pos.branch\`؛ وعمودُ «وسيطٌ زائد» ما فوقها. «الخدمات» مسحٌ نصّيّ للدالّة وما تناديه في متحكّمها.\n\n| الطريقة | المسار | الاسم | المتحكّم | وسيطٌ زائد | النوع | الخدمات | يخدمه |\n|---|---|---|---|---|---|---|---|\n${rows.join('\n')}\n`)
console.log(`routes.md: ${rows.length} مسارًا، ${rows.filter((r) => r.includes('Node (C5)')).length} في Node`)
