// C8 — التحصيلُ والإلغاءُ وقطعُ البوتيك والسياساتُ المحاسبيّةُ مشغَّلة. السجلُّ على main يغلقها إلّا تقريبَ البند، ويبقى كذلك:
// تُفتح في نسختين مؤقّتتين (laravel-ref وserver) بقاعدةٍ منسوخة، وتُبذر عليهما طلباتُ القسم وهي مشغَّلة، ثمّ تُشغَّل السيناريوهاتُ والتزامنُ أنفسُها.
//   node c8/policies.mjs [بادئات السيناريوهات] [--only=writes,races,each] [--keep]     من مسارٍ لم تُبذر فيه C8؛ لا يمسّ قاعدتَه ولا شيفرتَه
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import '../slot.mjs'
import { cloneDatabase, dropDatabase, sandbox } from '../c7/sandbox.mjs'
const want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'cod/,boutique/,cancel/,status/,question/,edit/,journey/,policy/'
/** ما يمسّ الطلبَ والفاتورةَ والبوتيك من السجلّ؛ والباقي رواتبُ ومصروفات */
const KEYS = ['boutique_cash_rows', 'boutique_invoice_dues', 'boutique_invoice_pieces', 'boutique_agreed_price', 'boutique_line_rounding', 'invoice_stock', 'boutique_commission_before_vat', 'invoice_corrections', 'loyalty_return_rules', 'boutique_partial_returns', 'boutique_return_netting', 'boutique_sale_accrual', 'boutique_order_scoped_notes']
const database = `${process.env.ABAAD_POC_DB}_policies`, main = Number(process.env.ABAAD_LARAVEL_PORT ?? 8000)
cloneDatabase([database])
const box = sandbox('c8_policies', { database, laravelPort: main + 60, nodePort: Number(process.env.ABAAD_NODE_PORT ?? 3333) + 60, laravel: true })
const env = { ...box.env, C8_POLICIES: KEYS.join() }, run = (cmd, args) => spawnSync(cmd, args, { cwd: box.dir, env, encoding: 'utf8', maxBuffer: 1 << 28 })
/** يفتح المفتاحَ في السجلّ كما هو في كلّ نسخةٍ تقرؤه على مسارات القسم؛ وما لم يوجد يُسقط الفحص */
function open(file, off, on) {
  const path = resolve(box.dir, file); let s = readFileSync(path, 'utf8')
  for (const k of KEYS) {
    const at = Math.max(s.indexOf(`'${k}'`, s.search(/REGISTRY/)), s.indexOf(`"${k}"`, s.search(/REGISTRY/))), i = s.indexOf(off, at), was = s.indexOf(on, at)
    if (at < 0 || (i < 0 && was < 0)) throw new Error(`${file}: ${k}`)
    if (k !== 'boutique_line_rounding') s = s.slice(0, i) + on + s.slice(i + off.length)
  }
  writeFileSync(path, s)
}
let bad = 0
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7) // writes,races,each
try {
  open('laravel-ref/app/Support/AccountingPolicies.php', "'available' => false", "'available' => true")
  for (const t of ['invoices/generated', 'pdf/generated', 't11/gen/generated', 'website/front/generated']) { const f = `server/app/${t}/classes/AccountingPolicies.ts`, q = readFileSync(resolve(box.dir, f), 'utf8').includes("'available'") ? "'" : '"'; open(f, `[${q}available${q}, false]`, `[${q}available${q}, true]`) }
  { const p = resolve(box.dir, 'server/app/console/support/policies.ts'), s = readFileSync(p, 'utf8'), a = "available: k === 'boutique_line_rounding'"; if (!s.includes(a)) throw new Error('policies.ts'); writeFileSync(p, s.replace(a, `available: ${JSON.stringify(KEYS)}.includes(k)`)) }
  const seed = run('bash', ['c8/db.sh', 'seed']); if (seed.status || !/laravel 200 \| adonis 419/.test(seed.stdout)) throw new Error('البذور: ' + (seed.stdout + seed.stderr).slice(-2500))
  console.log(seed.stdout.split('\n').filter((x) => x.includes('c8 seed')).join())
  if (only?.includes('each')) {
    // ما يعتمد على مطفأةٍ يُطفأ معها، كما يفرض السجلُّ
    const NEEDS = { boutique_invoice_dues: ['boutique_invoice_pieces'], loyalty_return_rules: ['boutique_partial_returns', 'boutique_return_netting'], boutique_partial_returns: ['boutique_return_netting'] }, dir = resolve(box.dir, 'results/each')
    mkdirSync(dir, { recursive: true })
    for (const name of ['on1', 'on2', ...KEYS.map((k) => `no-${k}`)]) {
      const off = name.startsWith('no-') ? [name.slice(3), ...(NEEDS[name.slice(3)] ?? [])] : []; env.C8_POLICIES = KEYS.filter((k) => !off.includes(k)).join()
      const s = run('bash', ['c8/db.sh', 'seed']); if (s.status) throw new Error(`البذور ${name}: ` + (s.stdout + s.stderr).slice(-1500))
      const r = run('node', ['c8/policy_effect.mjs', `--dump=${dir}/${name}.json`]); process.stdout.write(r.stdout + r.stderr.slice(-800)); if (r.status) bad++
    }
    process.stdout.write(run('node', ['c8/policy_effect.mjs', `--compare=${dir}`]).stdout)
  }
  for (const args of [['c8/writes.mjs', want, '--quiet'], ['c8/races.mjs']].filter(([f]) => !only || only.split(',').some((o) => f.includes(o)))) { const r = run('node', args); process.stdout.write(r.stdout + r.stderr.slice(-1500)); if (r.status) bad++ }
} finally {
  run('bash', ['servers.sh', 'stop-keep-db'])
  if (!process.argv.includes('--keep')) { dropDatabase(database); dropDatabase(`${database}_c8keep`); box.remove() }
}
console.log(`${bad ? 'FAIL' : 'PASS'}  [c8] والسياساتُ المحاسبيّةُ الثلاث عشرة مشغَّلة`)
process.exit(bad ? 1 : 0)
