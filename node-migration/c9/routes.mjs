// C9 — جدولُ مسارات القسم يُولَّد من المانيفست ومن نصّ المتحكّمات: node c9/routes.mjs  ⇒  c9/routes.md
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), ROOT = resolve(POC, '..')
export const all = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes
const HOSTED = ['{host}', '{slug}.abaadapp.om']
export const mine = all.filter((r) => /^\/admin\/(website|marketing|store|integrations\/google)(\/|$)|^\/(website|site|storefront|app)(\/|$)|^\/s\/|^\/sitemap/.test(r.uri) || HOSTED.includes(r.domain))
export const group = (r) => HOSTED.includes(r.domain) ? `المتجر بالنطاق ${r.domain}` : /^\/admin\/integrations/.test(r.uri) ? 'ربط Google' : /^\/admin\/marketing\/whatsapp\/campaigns/.test(r.uri) ? 'حملات واتساب' : /^\/admin\/marketing/.test(r.uri) ? 'التسويق' : /^\/admin/.test(r.uri) ? 'محرّر الموقع' : 'العامّ'
const done = existsSync(resolve(POC, 'server/start/routes_c9.ts')) ? readFileSync(resolve(POC, 'server/start/routes_c9.ts'), 'utf8') : ''
const registered = (n) => done.includes(`'${n}':`)
const body = (r) => {
  const [file, line] = (r.source ?? '').split(':'); if (!file || !existsSync(resolve(ROOT, file))) return { used: [], text: '' }
  const src = readFileSync(resolve(ROOT, file), 'utf8'), lines = src.split('\n'), from = Number(line) - 1
  let end = lines.findIndex((l, i) => i > from && /^    }$|^}\)?;?$/.test(l)); if (end < 0) end = from + 40
  const text = lines.slice(from, end + 1).join('\n'), imports = [...src.matchAll(/^use App\\(Support|Rules|Jobs|Mail)\\([\w\\]+);/gm)].map((m) => m[2])
  return { text, used: imports.filter((c) => new RegExp(`\\b${c.split('\\').pop()}(::|\\()`).test(text)) }
}
const MONEY = /checkout|gift-card$/
const kind = (r) => (MONEY.test(r.uri) && r.method === 'POST' ? 'مال' : r.method === 'GET' ? (r.flags.writes_db ? 'قراءة تكتب' : 'قراءة') : 'كتابة')
if (process.argv[1] === import.meta.filename) {
  const groups = Object.groupBy(mine, group)
  const row = (r) => `| ${r.method} | \`${r.uri}\` | ${r.name ?? '—'} | ${r.middleware.join(' → ')} | ${(r.action ?? '').replace(/^App\\Http\\Controllers\\/, '')} | ${body(r).used.join('، ') || '—'} | ${kind(r)} | ${registered(r.name) ? 'مسجَّل' : '—'} |`
  const n = mine.filter((r) => registered(r.name)).length
  writeFileSync(resolve(POC, 'c9/routes.md'), `# C9 — مسارات القسم (مولَّد: node c9/routes.mjs)\n\n${mine.length} مسارًا، المسجَّل في Node: ${n}. الخدماتُ ما يناديه جسمُ الدالّة مباشرةً (مسحٌ نصّيّ). «مسجَّل» لا تعني «مكتمل»: الحكمُ في PROGRESS-C9.\n\nليست من القسم: \`/i/{token}\` (C6) · \`ribbon.abaadapp.om/my/*\` (C8). و\`/app\` (DashboardController) مذكورٌ في موجز C9 وفي قسم الهيكل عند C10 — انظر PROGRESS §7.\n\n${Object.entries(groups).map(([g, rs]) => `## ${g} (${rs.length})\n\n| الطريقة | المسار | الاسم | الوسائط | المتحكّم | الخدمات | النوع | Node |\n|---|---|---|---|---|---|---|---|\n${rs.map(row).join('\n')}`).join('\n\n')}\n`)
  console.log(`c9/routes.md: ${mine.length} مسارًا، ${n} مسجَّلًا`, Object.fromEntries(Object.entries(groups).map(([g, r]) => [g, r.length])))
}
