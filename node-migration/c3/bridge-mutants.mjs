// C3 — طفراتُ الجسور إلى شيفرة C9 وC16 (في الشجرة المدموجة وحدها).   node c3/bridge-mutants.mjs   بعد bash c3/run.sh --template
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), APP = resolve(POC, 'server/app')
if (!existsSync(resolve(APP, 't11/gen/jobs.ts')) || !existsSync(resolve(APP, 'website/front/generated/classes/PaidIntents.ts'))) { console.log('SKIP  c3-bridge-mutants (C9 and C16 code is not in this tree; not run)'); process.exit(0) }
const PREP = 'commands/invoices_reconcile_preparations.ts', FP = 'commands/store_fulfil_paid_intents.ts'
const M = [
  ['(control) preparations, unchanged copy', PREP, '', ''], ['(control) paid intents, unchanged copy', FP, '', ''],
  ['paid-order message not sent', PREP, "    await classOf('App\\\\Support\\\\WhatsAppOrders').prepared(invoiceId)\n", ''],
  ['status message not sent', PREP, "    await classOf('App\\\\Support\\\\WhatsAppAutomation').handlePreparation(s.bid, s.id, null, FIRST)\n", ''],
  ['messages sent for a quiet (old) activation', PREP, 'if (!quiet) shown =', 'if (true) shown ='],
  ['another shop asked', PREP, 'handlePreparation(s.bid,', 'handlePreparation(s.bid + 1,'],
  ['made and left swapped', FP, 'made++; else left++', 'left++; else made++'],
  ['every intent, not only retryable', FP, "R.call(P.retryable(), 'orderBy', ['id'])", "R.call(classOf('App\\\\Models\\\\StorePaymentIntent').query(), 'orderBy', ['id'])"],
  ['nothing fulfilled', FP, 'if (await P.fulfil(intent)) made++', 'if (false) made++'],
  ['no change stamp', 'generated.ts', '  x.heard(wrote)\n', ''],
  ['live clock instead of the command clock', 'generated.ts', 'now: isFrozen() ? now().toMillis() + 4 * 3600 * 1000 : null', 'now: null'],
]
// شيفرةُ C9 وC16 تستورد console/ بمساره، فنسخةٌ باسمٍ آخر تصير وحدتين: تُكتب الطفرةُ في الملفّ نفسه ويُعاد — في شجرةٍ مؤقّتة وحدَها (--in-place)
if (!process.argv.includes('--in-place')) { console.log('REFUSED: this writes mutants into server/app/console; run it in a throwaway merged tree with --in-place'); process.exit(2) }
let alive = 0
for (const [name, file, a, b] of M.filter((m) => !m[2] || !process.env.ONLY || m[0].includes(process.env.ONLY))) {
  const p = resolve(APP, 'console', file), s = readFileSync(p, 'utf8'); if (a && s.split(a).length !== 2) { console.log(`ERROR  ${name}: site found ${s.split(a).length - 1} times`); alive++; continue }
  let r; try { writeFileSync(p, s.replace(a, () => b)); r = spawnSync(process.execPath, ['c3/run-scenarios.mjs', '--jobs', '4', '--quiet', '--only', file === PREP ? 'customer-invoices:reconcile-preparations' : 'store:'], { cwd: POC, encoding: 'utf8', timeout: 200000 }) } finally { writeFileSync(p, s) }
  const why = [...r.stdout.matchAll(/^FAIL +\[c3\] (\S+)/gm)].map((m) => m[1].split('/')[1]).join(', ')
  if (!a) { console.log(`${r.status === 0 ? 'ok' : 'INVALID'}  ${name} ${why}`); if (r.status) process.exit(2); continue }
  if (r.status === 0) alive++; console.log(`${r.status === 0 ? 'SURVIVED' : 'killed'}  ${name}${why ? ' — ' + why : ''}`)
}
console.log(`${M.length - 2} mutants: ${M.length - 2 - alive} killed, ${alive} survived`); process.exit(alive ? 1 : 0)
