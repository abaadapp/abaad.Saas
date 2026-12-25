// C16 — أمرٌ من أوامر المجدول كما يشغّله ace، بلا إقلاع Adonis:   [C3_NOW='2026-12-25 13:00:00'] node c16/command.mjs whatsapp:run-campaigns [--templates] [--business=1]     و‎--when=<شرط>‎ يطبع حكمَ شرط الموعد
import './ts.mjs'
import { appendFileSync } from 'node:fs'
import { hand } from './mut_global.mjs'
const { COMMANDS } = await import('../server/app/t11/gen/commands.js'), { whenPasses } = await import('../server/app/console/state.js'), { withCtx, db } = await import('../server/app/console/ctx.js'), { freeze } = await import('../server/app/console/clock.js')
const core = process.env.C16_MUT && !process.env.C16_HAND ? await import('../server/app/t11/gen/runtime/core.js') : null; if (process.env.C16_HAND) hand.id = Number(process.env.C16_MUT); core?.setMut(Number(process.env.C16_MUT))
// الساعةُ المجمَّدة: ساعةُ الأوامر، ومعها ساعةُ العمليّة كلِّها — فالذاكرةُ المؤقّتة تعدّ مُدَدها بها كما يعدّها Laravel بـCarbon::setTestNow
if (process.env.C3_NOW) { freeze(process.env.C3_NOW); const real = Date.now.bind(Date), off = Date.parse(process.env.C3_NOW.replace(' ', 'T') + '+04:00') - real(); Date.now = () => real() + off }
const [name, ...rest] = process.argv.slice(2), opt = Object.fromEntries(rest.map((a) => { const [k, ...v] = a.replace(/^--/, '').split('='); return [k, v.length ? v.join('=') : true] }))
const def = COMMANDS.find((c) => c.name === name)
const code = await withCtx(async (x) => { if (name.startsWith('--when=')) { x.line(String(await whenPasses(x, { command: '', cron: '', overlap: null, when: name.slice(7) }))); return 0 } return def.run(x, { flag: (n) => opt[n] === true, value: (n) => (typeof opt[n] === 'string' ? opt[n] : null), arg: () => null }) })
if (process.env.C16_MUT) appendFileSync(process.env.C16_HITS, [...(core?.hits ?? hand.hits)].join(',') + ',')
await db.end(); process.exit(code)
