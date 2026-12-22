// T3D — اختبار الطفرات: يُطبَّق عيبٌ صغيرٌ واحد في كود AdonisJS (قلب مدين/دائن، بيسةٌ زائدة، ترك ردّ المخزون أو النقاط، عكس ترتيب التخصيص، إسقاط فحص الفترة أو التكرار …)،
// يُعاد تشغيل الخادم، وتُشغَّل الحزمة المعنيّة فيجب أن تسقط (الطفرة «قُتلت»). ثمّ يُعاد الملفّ بايتًا ببايت (try/finally وإشارتا SIGINT/SIGTERM) وتُفحَص الشجرة بـgit diff.
// الاستعمال: ABAAD_POC_DB=abaad_mig node t3d/mutate.mjs [--only id1,id2] [--out results/t3d-mutation.json]
// الطفرة التي تنجو فجوةٌ في الحزمة: تُضاف فحوصٌ حتّى تُقتل، أو يُوثَّق لماذا هي مكافئة. تعثُّر الخادم عن الإقلاع يُحسب «غير صالحة» لا «مقتولة».
import '../slot.mjs' // حارس الفتحة: ‎.slot‎ (يملأ ABAAD_POC_DB… ويرفض المخالِف)
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { execFileSync, spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const POC = resolve(import.meta.dirname, '..')
const REPO = resolve(POC, '..')
const APP = 'node-migration/server/app'
const env0 = { ...process.env, ABAAD_POC_DB: process.env.ABAAD_POC_DB ?? 'abaad_mig' }
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null
const outFile = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : resolve(POC, 'results/t3d-mutation.json')

// الحزم: [الوصف، الأمر، البيئة]
const S = {
  P: ['t3d P (closed periods)', 't3d/run.mjs', { T3D_GROUPS: 'P' }],
  C: ['t3d C (cancel of an invoiced credit sale)', 't3d/run.mjs', { T3D_GROUPS: 'C' }],
  R: ['t3d R (partial returns)', 't3d/run.mjs', { T3D_GROUPS: 'R' }],
  X: ['t3d X (races)', 't3d/run.mjs', { T3D_GROUPS: 'X' }],
  B: ['t3c B/K (collections)', 't3c/run.mjs', { T3C_GROUPS: 'B' }],
  D: ['t3c D (cash cancel)', 't3c/run.mjs', { T3C_GROUPS: 'D' }],
}

// [المعرّف، الملفّ، ما يُستبدل (مرّةً واحدة بالضبط)، بديله، الحزم، وصف العيب]
const M = (id, file, find, repl, suites, what) => ({ id, file: `${APP}/${file}`, find, repl, suites, what })
const MUTANTS = [
  // ── الفترة المقفلة ──
  M('cp1', 't3d/period.ts', 'if (closed === null || day > closed) return', 'if (closed === null || day >= closed) return', ['P'], 'the closing day itself is treated as open'),
  M('cp2', 't3d/period.ts', 'const byVat = filed !== null && (books === null || filed >= books)', 'const byVat = filed !== null && (books === null || filed > books)', ['P'], 'on equal dates the books message wins over the VAT one'),
  M('cp3', 't3/sale.ts', '  await assertOpen(c, bid, at)\n', '', ['P'], 'Ledger::post no longer asks whether the period is open'),
  M('cp4', 't3d/ledger.ts', "    await assertOpen(c, bid, (await c.query(`select ((now() at time zone '${K.APP_TZ}')::date)::text d`)).rows[0].d)\n", '', ['P', 'R'], 'a reversal (cancel or return) ignores a closed period'),
  M('cp5', 't3c/cancel.ts', 'if (filed !== null) return await danger(', 'if (false) return await danger(', ['P'], 'a VAT-filed sale can still be cancelled'),
  M('cp6', 't3d/period.ts', "{ through: closed, date: day }", "{ through: closed, date: closed }", ['P'], 'the refusal names the closing date instead of the entry date'),
  // ── إلغاء الآجل بفاتورة ──
  M('cc1', 't3d/billed.ts', "const tax = round3(Math.max(0, f(order.tax)))", 'const tax = 0', ['C'], 'the credit note carries no tax'),
  M('cc2', 't3d/billed.ts', '  if (amount <= 0) return\n', '  if (true) return\n', ['C'], 'no credit note is issued when an invoiced order is cancelled'),
  M('cc3', 't3d/billed.ts', 'if (f(order.total) > f(invoice.total) + 0.0005 || f(order.tax) > f(invoice.tax_total) + 0.0005) {', 'if (f(order.tax) > f(invoice.tax_total) + 0.0005) {', ['C'], 'the invoice may be smaller than the cancelled order'),
  M('cc4', 't3d/billed.ts', 'if (f(order.total) > f(invoice.total) + 0.0005 || f(order.tax) > f(invoice.tax_total) + 0.0005) {', 'if (f(order.total) > f(invoice.total) + 0.0005) {', ['C'], 'the invoice tax may be smaller than the order tax'),
  M('cc5', 't3d/billed.ts', "round3(Math.min(f(order.total), round3(outstanding + paid)))", 'round3(Math.min(f(order.total), outstanding))', ['C'], 'the credit-note amount ignores what was already collected'),
  M('cc6', 't3c/cancel.ts', "(onInvoice ? 'غير مدفوع' : 'مدفوع')", "(onInvoice ? 'مدفوع' : 'مدفوع')", ['C'], 'wrong payment status expected for an invoiced credit sale'),
  M('cc7', 't3c/cancel.ts', '  await assertUnderLock(c, fresh, locale, Danger)\n', '', ['C'], 'the invoice refusal is not asked again under the shop lock'),
  // ── إلغاء البيعة النقديّة (T3C) ──
  M('cx1', 't3c/cancel.ts', 'if (redeemed > 0) {', 'if (false && redeemed > 0) {', ['D'], 'redeemed points are not given back on cancel'),
  M('cx2', 't3c/cancel.ts', "const take = Math.min(earned, Number(customer.points))", 'const take = earned', ['D', 'X'], 'earned points are taken back even when the customer already spent them'),
  M('cx3', 't3c/cancel.ts', 'const delta = Number(item.quantity)\n', 'const delta = Number(item.quantity) - 1\n', ['D'], 'the shelf gets back one unit too few'),
  M('cx4', 't3c/cancel.ts', "used_count = used_count - 1", 'used_count = used_count', ['D'], 'the coupon use is not released'),
  M('cx5', 't3c/cancel.ts', "select $1, account_id, credit, debit, memo", 'select $1, account_id, debit, credit, memo', ['D'], 'the reversal does not flip debit and credit'),
  M('cx6', 't3c/cancel.ts', "values ($1,$2,null,'إلغاء',$3,$4::numeric,$4::numeric,$5,$6,$7,${STAMP},${STAMP})", "values ($1,$2,null,'بند',$3,$4::numeric,$4::numeric,$5,$6,$7,${STAMP},${STAMP})", ['D'], 'the correction row has the wrong kind'),
  // ── التحصيل (T3C) ──
  M('co1', 't3c/collect.ts', "order by due_at, id`, [bid, customer.id]", "order by id`, [bid, customer.id]", ['B'], 'allocation is no longer oldest-due-first'),
  M('co2', 't3c/collect.ts', 'const share = round3(Math.min(wanted, outstanding, left))', 'const share = round3(Math.min(wanted, left))', ['B'], 'a collection may exceed what the invoice still owes'),
  M('co3', 't3c/collect.ts', 'left = round3(left - share)', 'left = round3(left - share + 0.001)', ['B'], 'one baisa is left over after each allocation'),
  M('co4', 't3c/collect.ts', 'if (askIfRepeated) {\n    const earlier', 'if (false && askIfRepeated) {\n    const earlier', ['B'], 'the identical-collection warning is dropped'),
  M('co5', 't3c/collect.ts', "[{ account: side, debit: amount }, { account: 'receivable', credit: amount }], pay.occurred_at, B.RECEIPT.SOURCE", "[{ account: side, credit: amount }, { account: 'receivable', debit: amount }], pay.occurred_at, B.RECEIPT.SOURCE", ['B'], 'the receipt entry has debit and credit flipped'),
  // ── المرتجع الجزئيّ ──
  M('rt1', 't3d/ret.ts', "await c.query(`update products set quantity = quantity + $2, updated_at = ${STAMPQ} where id = $1`, [p.id, delta])", "await c.query(`update products set quantity = quantity + $2, updated_at = ${STAMPQ} where id = $1`, [p.id, delta - 1])", ['R'], 'the product shelf gets back one unit too few'),
  M('rt2', 't3d/ret.ts', "where branch_id = $1 and product_id = $2`, [branchId, p.id, delta])", "where branch_id = $1 and product_id = $2`, [branchId === 1 ? 2 : 1, p.id, delta])", ['R'], 'stock goes back to the wrong branch'),
  M('rt3', 't3d/ret.ts', 'if (back > 0 && order.customer_id) {', 'if (false) {', ['R'], 'redeemed points are not given back on a partial return'),
  M('rt4', 't3d/ret.ts', 'ceilDiv(p * discount, l)', '(p * discount) / l', ['R'], 'points kept are rounded down instead of up'),
  M('rt5', 't3d/ret.ts', '[bid, order.id, newQty === 0 ? null : itemId, D.LINE_KIND,', '[bid, order.id, newQty === 0 ? null : itemId, D.CANCEL_KIND,', ['R'], 'the correction row has the wrong kind'),
  M('rt6', 't3d/ret.ts', "if (await billed(client)) return await refuse(DM.billed)", "if (false) return await refuse(DM.billed)", ['R'], 'an invoiced order can be corrected line by line'),
  M('rt7', 't3d/ret.ts', "if (!order0.same_day) return await refuse(DM.not_same_day)", "if (false) return await refuse(DM.not_same_day)", ['R'], 'an old invoice can be corrected'),
  M('rt8', 't3d/ret.ts', "d = Math.max(d, -Number(cu.points))", "d = d", ['R'], 'earned points are taken back below zero'),
  M('rt9', 't3d/ret.ts', "if (wasQty !== oldQty) throw new Danger(DM.line_changed)", "", ['R', 'X'], 'a line changed by another device is overwritten (lost update)'),
  M('rt10', 't3d/ret.ts', "if (newQty === 0 && items0.length <= 1) return await refuse(DM.last_line)", "", ['R'], 'the last line of an invoice can be deleted'),
  M('rt11', 't3d/ret.ts', "tax = round3(tax)", "tax = Math.round(tax * 100) / 100", ['R'], 'tax is rounded to hundredths instead of thousandths'),
  M('rt12', 't3d/ledger.ts', "lines.push({ account: debit, debit: paid })", "lines.push({ account: debit, credit: paid })", ['R'], 'the re-posted sale entry credits the cash side'),
  M('rt13', 't3d/ledger.ts', "if (charged > 0) await post(", "if (false) await post(", ['R'], 'the cost entry is not re-posted after a return'),
  M('rt14', 't3d/ret.ts', "[cu.id, back])).rows[0].points", "[cu.id, -back])).rows[0].points", ['R'], 'the customer balance moves the wrong way when points are given back'),
  M('rt15', 't3d/ret.ts', "and i.status <> 'ملغاة'`, [order0.id])", "and i.status = 'صادرة'`, [order0.id])", ['R'], 'a draft invoice no longer blocks line corrections (wrong invoice status)'),
  M('rt16', 't3d/ret.ts', "await reverseLive(c, bid, Number(user.id), Number(order.id), M, DM.fix_prefix + reason)", "", ['R'], 'the old sale entries are not reversed before re-posting'),
]

// ── الحماية: لا تُترك طفرةٌ في الشجرة ──
const originals = new Map()
const restore = () => { for (const [file, buf] of originals) writeFileSync(resolve(REPO, file), buf) }
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { restore(); process.exit(130) })
process.on('exit', restore)

const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: POC, env: { ...env0, ...(opts.env ?? {}) }, encoding: 'utf8', timeout: opts.timeout ?? 600000, maxBuffer: 64 * 1024 * 1024 })
const restartNode = () => sh('bash', ['servers.sh', 'restart-node'], { env: { T4_SESSION_OWNER: 'laravel' }, timeout: 120000 })
const healthy = async () => { for (let i = 0; i < 20; i++) { try { const r = await fetch(`http://127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}/admin/branches`, { redirect: 'manual', signal: AbortSignal.timeout(4000) }); if (r.status < 600) return true } catch {} await new Promise((r) => setTimeout(r, 1500)) } return false }
const reseed = () => { for (const f of ['t3/seed.php', 't3c/seed.php', 't3d/seed.php']) { const r = sh('php', [f]); if (r.status !== 0) throw new Error('seed failed: ' + f + r.stderr.slice(0, 200)) } }

const dirty = sh('git', ['diff', '--quiet', '--', APP], { timeout: 20000 }); if (dirty.status !== 0) { console.error('server/app has uncommitted changes — commit first so the mutants can be restored from git'); process.exit(2) }
sh('php', ['t3c/oracle.php']); sh('php', ['t3d/oracle.php'])
const results = []
try {
  for (const m of MUTANTS) {
    if (only && !only.includes(m.id)) continue
    const path = resolve(REPO, m.file); const src = readFileSync(path)
    originals.set(m.file, src)
    const text = src.toString('utf8'); const count = text.split(m.find).length - 1
    if (count !== 1) { results.push({ id: m.id, what: m.what, status: 'invalid', note: `target occurs ${count} times` }); console.log(m.id, 'INVALID (target ×' + count + ')'); originals.delete(m.file); continue }
    writeFileSync(path, text.replace(m.find, () => m.repl))
    let status = 'survived'; let by = null; const t = Date.now()
    try {
      restartNode()
      if (!(await healthy())) { status = 'invalid'; by = 'server did not boot' } else {
        reseed()
        for (const sName of m.suites) {
          const [label, script, env] = S[sName]
          const r = sh('node', [script], { env: { ...env, MUTATE_FAILFAST: '1' }, timeout: 900000 })
          const text = (r.stdout ?? '') + (r.stderr ?? '')
          const hit = /KILLED_BY (.*)/.exec(text)
          if (r.status === 3 && hit) { status = 'killed'; by = `${label}: ${hit[1].slice(0, 160)}`; break }
          if (r.error?.code === 'ETIMEDOUT') { status = 'killed'; by = `${label}: timeout (hang)`; break }
          const failed = /"failed":(\d+)/.exec(text)
          if (failed && Number(failed[1]) > 0) { status = 'killed'; by = `${label}: ${failed[1]} failed checks`; break }
          if (!failed) { status = 'invalid'; by = `${label}: no summary (${text.slice(-200).replace(/\s+/g, ' ')})`; break }
        }
      }
    } finally { writeFileSync(path, src); originals.delete(m.file) }
    results.push({ id: m.id, file: m.file, what: m.what, suites: m.suites, status, by, seconds: Math.round((Date.now() - t) / 1000) })
    console.log(m.id, status.toUpperCase(), by ?? '', `(${Math.round((Date.now() - t) / 1000)}s)`)
    writeFileSync(outFile, JSON.stringify({ results }, null, 1))
  }
} finally {
  restore()
  // الشجرة الأصليّة تُعاد إلى الخادم أيضًا
  try { restartNode() } catch {}
}
const tally = (s) => results.filter((r) => r.status === s).length
const summary = { total: results.length, killed: tally('killed'), survived: tally('survived'), invalid: tally('invalid') }
writeFileSync(outFile, JSON.stringify({ summary, results }, null, 1))
console.log(JSON.stringify(summary))
const clean = sh('git', ['diff', '--exit-code', '--', APP], { timeout: 20000 })
if (clean.status !== 0) { console.error('TREE NOT CLEAN after mutation run!\n' + clean.stdout.slice(0, 500)); process.exit(4) }
console.log('git diff --exit-code -- ' + APP + ': clean')
process.exit(summary.survived || summary.invalid ? 1 : 0)
