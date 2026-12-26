// C7 — سياساتُ الرواتب وهي مفتوحة: السلفُ ونهايةُ الخدمة والحمايةُ الاجتماعيّة والجزاءاتُ والصرفُ الجزئيّ والبنكُ المختار وحصّةُ الشهر.
// السجلُّ في Laravel يغلقها (available=false) ويبقى كذلك: تُفتح في نسختين مؤقّتتين (laravel-ref وserver) بقاعدةٍ منسوخة، ويُشغَّل عليهما scenarios/policies.mjs والصفحات.
//   node c7/policies.mjs [--mutants]     والثانيةُ تحكم على ما نجا من c7/mutate.mjs في ملفّات الرواتب: أتقتله السياساتُ المفتوحة؟
import { spawnSync } from 'node:child_process'
import { appendFileSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import '../slot.mjs'
import { cloneDatabase, dropDatabase, edit, POC, sandbox } from './sandbox.mjs'
const KEYS = ['employee_advances_enabled', 'payroll_deduction_treatment', 'payroll_part_payment', 'payroll_eosb', 'payroll_social_protection', 'payroll_penalty_liability', 'payroll_proration', 'outflow_bank_choice']
const database = `${process.env.ABAAD_POC_DB}_policies`
const main = Number(process.env.ABAAD_LARAVEL_PORT ?? 8000)
cloneDatabase([database])
const box = sandbox('c7_policies', { database, laravelPort: main + 60, nodePort: Number(process.env.ABAAD_NODE_PORT ?? 3333) + 60, laravel: true })
const run = (cmd, args) => spawnSync(cmd, args, { cwd: box.dir, env: box.env, encoding: 'utf8', maxBuffer: 1 << 28 })
let bad = 0
try {
  const registry = resolve(box.dir, 'laravel-ref/app/Support/AccountingPolicies.php')
  let php = readFileSync(registry, 'utf8')
  for (const k of KEYS) { const at = php.indexOf(`'${k}' => [`), off = php.indexOf("'available' => false", at); if (at < 0 || off < 0) throw new Error('السجلّ: ' + k); php = php.slice(0, off) + "'available' => true" + php.slice(off + "'available' => false".length) }
  writeFileSync(registry, php)
  edit(resolve(box.dir, 'server/app/console/support/policies.ts'), "available: k === 'boutique_line_rounding'", `available: ${JSON.stringify([...KEYS, 'boutique_line_rounding'])}.includes(k)`)
  const psql = (s) => { const r = run('psql', ['-qAtc', s]); if (r.status) throw new Error(r.stderr) }
  for (const k of KEYS) psql(`insert into settings (business_id, key, value, created_at, updated_at) values (1, 'accounting_policy.${k}', '2026-10-01T00:00:00+04:00', now(), now())`)
  psql(`update users set covered_by_art61 = true, social_protection_covered = true, hired_on = '2026-09-11' where email = 'accountant_a@poc.test'; update users set social_protection_covered = true, left_on = '2026-12-10' where email = 'sales_a@poc.test'; update users set covered_by_art61 = true where email = 'manager_a@poc.test'`)
  const up = run('bash', ['servers.sh', 'start']); if (!/laravel 200 \| adonis 419/.test(up.stdout)) throw new Error('لم يُقلع: ' + up.stdout + up.stderr)
  if (process.argv.includes('--mutants')) { const r = spawnSync('node', ['c7/mutate.mjs', '--from', resolve(POC, 'c7/results/survivors.txt'), '--workers', '3'], { cwd: box.dir, env: { ...box.env, C7_SET: 'policies' }, encoding: 'utf8', maxBuffer: 1 << 28 }); process.stdout.write(r.stdout + r.stderr.slice(-1500)); copyFileSync(resolve(box.dir, 'c7/results/survivors.txt'), resolve(POC, 'c7/results/survivors-policies.txt')); if (r.status) bad++ }
  else for (const args of [['c7/run-scenarios.mjs', 'policies'], ['c7/pages.mjs', '--only', 'payroll']]) { const r = run('node', args); process.stdout.write(r.stdout + r.stderr.slice(-1500)); if (r.status) bad++ }
  // ثمّ وتسوياتُ Paymob موقوفةٌ من المنصّة (متغيّرُ بيئةٍ يقرؤه الخادمان)
  if (!process.argv.includes('--mutants')) {
    appendFileSync(resolve(box.dir, 'laravel-ref/.env'), '\nPAYMOB_SETTLEMENTS_PAUSED=true\n')
    run('bash', ['servers.sh', 'stop-keep-db']); const again = run('bash', ['servers.sh', 'start']); if (!/laravel 200 \| adonis 419/.test(again.stdout)) throw new Error('لم يُقلع: ' + again.stdout + again.stderr)
    const r = run('node', ['c7/run-scenarios.mjs', 'paused']); process.stdout.write(r.stdout + r.stderr.slice(-1500)); if (r.status) bad++
  }
} finally {
  run('bash', ['servers.sh', 'stop-keep-db']); dropDatabase(database)
  if (!process.argv.includes('--keep')) box.remove()
}
console.log(bad ? 'FAIL policies' : 'ok policies: سياساتُ الرواتب الثماني مفتوحةً في نسختين مؤقّتتين')
process.exit(bad ? 1 : 0)
