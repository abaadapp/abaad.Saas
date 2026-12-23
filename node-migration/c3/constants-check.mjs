// C3 — ثوابتُ TypeScript = ثوابتُ PHP. node --import …/ts-exec c3/constants-check.mjs [--write]
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const php = JSON.parse(execFileSync('php', [resolve(import.meta.dirname, 'constants.php')], { encoding: 'utf8', maxBuffer: 1e8 }))
const dir = resolve(import.meta.dirname, '../server/app/console')
if (process.argv.includes('--write')) {
  const row = (r) => JSON.stringify(r).replaceAll('","', '", "').replaceAll('",null', '", null')
  writeFileSync(resolve(dir, 'support/chart.ts'), `/** Ledger::DEFAULT_CHART — يولّده c3/constants-check.mjs --write من نسخة Laravel؛ لا يُحرَّر */\nexport type ChartRow = [string, string, string, string, string | null]\nexport const DEFAULT_CHART: [...ChartRow, ChartRow[]][] = [\n${php.chart.map((p) => `  [${p.slice(0, 5).map((x) => JSON.stringify(x)).join(', ')}, [\n${p[5].map((c) => '    ' + row(c)).join(',\n')},\n  ]],`).join('\n')}\n]\n`)
  console.log('chart.ts written'); process.exit(0)
}
const { DEFAULT_CHART } = await import(resolve(dir, 'support/chart.js')); const { POLICIES } = await import(resolve(dir, 'support/policies.js'))
const { ICONS, COLORS } = await import(resolve(dir, 'support/activity.js')); const B = await import(resolve(dir, 'support/books.js')); const { GLOBAL_LOUD } = await import(resolve(dir, 'ctx.js'))
const { DEFAULTS } = await import(resolve(dir, 'support/loyalty.js'))
const { SYMBOLS } = await import(resolve(dir, 'support/money.js')); const { SIDES } = await import(resolve(dir, 'support/files.js'))
const canon = (v) => JSON.stringify(v, (_, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x))
let bad = 0
for (const [k, ts] of Object.entries({ chart: DEFAULT_CHART, policies: POLICIES, icons: ICONS, colors: COLORS, type_accounts: B.TYPE_ACCOUNTS, expense_accounts: B.EXPENSE_ACCOUNTS, loud: [...GLOBAL_LOUD], symbols: SYMBOLS, image_sides: SIDES, loyalty_defaults: DEFAULTS })) {
  const ok = canon(php[k]) === canon(ts); if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  [c3] constant ${k}`)
  if (!ok) console.log('   php', canon(php[k]).slice(0, 400), '\n   ts ', canon(ts).slice(0, 400))
}
process.exit(bad ? 1 : 0)
