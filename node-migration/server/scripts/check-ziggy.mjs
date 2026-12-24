#!/usr/bin/env node
// خطوة بناء: كلُّ اسم مسارٍ مكتوبٍ حرفًا في routeUrl('…') داخل server/app موجودٌ في خريطة المسارات؛ وغيابُه 500 على شاشته. يخرج بـ1 ويسمّي الناقص.
//   node server/scripts/check-ziggy.mjs <ziggy.json> [مجلّد app]      والأسماءُ المحسوبة (routeUrl(name)) لا يراها هذا الفحص
import { readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const fail = (m) => { console.error('FAIL check-ziggy: ' + m); process.exit(1) }
const [file, app = resolve(import.meta.dirname, '../app')] = process.argv.slice(2)
if (!file) fail('node check-ziggy.mjs <ziggy.json> [app]')
let routes
try { routes = JSON.parse(readFileSync(file, 'utf8')).routes } catch (e) { fail(`${file}: ${e.message}`) }
if (!routes || typeof routes !== 'object') fail(`${file} بلا routes`)

const used = new Map()
for (const f of readdirSync(app, { recursive: true }).filter((f) => f.endsWith('.ts')))
  for (const [, , name] of readFileSync(resolve(app, f), 'utf8').matchAll(/\brouteUrl\(\s*(['"`])([\w.-]+)\1/g)) used.set(name, [...(used.get(name) ?? []), f])
if (!used.size) fail(`لا routeUrl في ${app}: المجلّدُ خطأ؟`)
const missing = [...used].filter(([name]) => !Object.hasOwn(routes, name))
if (missing.length) fail(`${missing.length} اسمًا ليس في ${file} (قديم؟ أعد توليده بـt4/ziggy.php):\n` + missing.map(([n, f]) => `  ${n} ← ${[...new Set(f)].join(', ')}`).join('\n'))
console.log(`ok  check-ziggy ${used.size} names in ${Object.keys(routes).length} routes`)
