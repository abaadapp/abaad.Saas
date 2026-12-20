// T5A — اختبار الطفرات: عيبٌ صغيرٌ واحد في كود AdonisJS (رصيد الفرع بدل الإجماليّ، إسقاط استثناء الأمانة من القيمة، عتبة الحالة، قلب علامة الصلاحية، ترقيم ينقص صفحة،
// إسقاط مرشّح المستأجر، تجاهل اللغة، قلب اتّجاه الترتيب، إسقاط تطبيع البحث، تجاهل قفل الباقة …) ثمّ يُعاد تشغيل الخادم وتُشغَّل المجموعة المعنيّة فيجب أن تسقط.
// يعاد الملفّ بايتًا ببايت (try/finally وإشارتا SIGINT/SIGTERM) وتُفحص الشجرة بـgit diff في النهاية.
// الاستعمال: ABAAD_POC_DB=abaad_mig node t5a/mutate.mjs [--only id1,id2] [--out results/t5a-mutation.json]
import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const POC = resolve(import.meta.dirname, '..')
const REPO = resolve(POC, '..')
const APP = 'node-migration/server/app'
const env0 = { ...process.env, ABAAD_POC_DB: process.env.ABAAD_POC_DB ?? 'abaad_mig' }
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1].split(',') : null
const outFile = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out') + 1] : resolve(POC, 'results/t5a-mutation.json')

// [المعرّف، الملفّ، ما يُستبدل (مرّةً واحدة بالضبط)، بديله، المجموعات، وصف العيب، وضع الترتيب]
const M = (id, file, find, repl, groups, what, sort = 'bytes') => ({ id, file: `${APP}/${file}`, find, repl, groups, what, sort })
const MUTANTS = [
  M('m01', 't5/shared.ts', 'const qty = here ? hereQty : total', 'const qty = total', ['I', 'T'], 'the branch quantity is replaced by the company total'),
  M('m02', 't5/shared.ts', 'status: here ? statusAt(tracked, hereQty, alert) : statusAt(tracked, total, alert),', 'status: statusAt(tracked, total, alert),', ['I', 'T'], 'the status ignores the branch balance'),
  M('m03', 't5/shared.ts', '((p.tracks_stock ?? true) && !p.boutique_id ? round3', '((p.tracks_stock ?? true) ? round3', ['I'], 'consigned (boutique) goods enter the stock value'),
  M('m04', 't5/shared.ts', '((p.tracks_stock ?? true) && !p.boutique_id ? round3', '(!p.boutique_id ? round3', ['I'], 'an untracked item gets a stock value'),
  M('m05', 't5/round.ts', 'qty <= 0 ? OUT : qty < alert ? LOW : OK', 'qty <= 0 ? OUT : qty <= alert ? LOW : OK', ['I', 'P'], 'wrong low-stock threshold (<= instead of <)'),
  M('m06', 'controllers/t5a_controller.ts', "mayAdjustStock: P.may(e.user, 'stock.adjust'),", "mayAdjustStock: !P.may(e.user, 'stock.adjust'),", ['P'], 'the mayAdjustStock flag is flipped'),
  M('m07', 'controllers/t5a_controller.ts', 'rows.slice((pageNo - 1) * perPage, pageNo * perPage)', 'rows.slice((pageNo - 1) * perPage + 1, pageNo * perPage + 1)', ['I'], 'inventory pagination is off by one'),
  M('m08', 't5/shared.ts', 'from products where business_id = $1 and deleted_at is null order by id", [bid])', 'from products where $1::int > 0 and deleted_at is null order by id", [bid])', ['I'], 'the tenant filter is dropped from the inventory query'),
  M('m09', 't5/shared.ts', "locale === 'en' && en !== null && en !== ''", "false && en !== null && en !== ''", ['I', 'P'], 'the locale is ignored for names (ln)'),
  M('m10', 'controllers/t5a_controller.ts', "const dir = get('dir') === 'asc' ? 1 : -1", "const dir = get('dir') === 'asc' ? -1 : 1", ['I'], 'the in-memory sort direction is flipped'),
  M('m11', 'controllers/t5a_controller.ts', 't = [...t].map((ch) => { const i = from.indexOf(ch); return i >= 0 ? to[i] : ch }).join(\'\')', 't = t', ['P'], 'Arabic search normalisation (hamza/alef/ya folding) is dropped in the product search'),
  M('m12', 't5/plan.ts', 'out[k] = allowedBy(plan, k)', 'out[k] = true', ['I'], 'plan feature gates are ignored (planFeatures)'),
  M('m13', 'controllers/t4_controller.ts', '...(planFeatures ? { translations: translations(locale) } : {}),', '...(planFeatures ? { translations: null } : {}),', ['I'], 'the English translation dictionary is not shared'),
  M('m14', 'controllers/t5a_controller.ts', "stock_status: statusAt(p.tracks_stock ?? true, Number(p.quantity), Number(p.alert_qty)) })),\n      updated_at", "stock_status: statusAt(true, Number(p.quantity), Number(p.alert_qty)) })),\n      updated_at", ['S'], 'stock-feed treats untracked items as tracked'),
  M('m15', 'controllers/t5a_controller.ts', "const loss = all.filter((a: any) => Number(a.quantity_delta) < 0)", "const loss = all.filter((a: any) => Number(a.quantity_delta) > 0)", ['A'], 'adjustments loss summary takes the gains'),
  M('m16', 'controllers/t5a_controller.ts', 'perPage = Math.min(100, asked)', 'perPage = Math.min(1000, asked)', ['A'], 'the per_page ceiling is wrong'),
  M('m17', 'controllers/t5a_controller.ts', "if (reason !== undefined && reason !== '0') {", "if (false) {", ['A'], 'the adjustments reason filter is dropped'),
  M('m18', 'controllers/t5a_controller.ts', "jsonOut(ctx, 401, { message: 'Unauthenticated.' })", "jsonOut(ctx, 403, { message: 'Unauthenticated.' })", ['S'], 'a JSON client without a session gets 403 instead of 401'),
  M('m19', 'controllers/t5a_controller.ts', "let where = 'a.business_id = $1'", "let where = '$1::int > 0'", ['A'], 'the tenant filter is dropped from the adjustments query'),
  M('m20', 'controllers/t5a_controller.ts', "if (Boolean(biz?.boutiques_enabled) || (await db.query('select 1 from boutiques", "if (false && (await db.query('select 1 from boutiques", ['D'], 'the boutique guard is dropped from the addons screen (should be 501)'),
  M('m21', 't5/php.ts', ".sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))", "", ['I'], 'the Inertia page url keeps the query keys unsorted'),
  M('m22', 't5/php.ts', "pairs.push(['page', String(p)])", "pairs.unshift(['page', String(p)])", ['I'], 'the page parameter is put first in pagination links'),
  M('m23', 'controllers/t5a_controller.ts', ".some((k) => !keys.has(k))) return notPorted(ctx, 'Ledger::ensureSystemAccounts", ".some((k) => false)) return notPorted(ctx, 'Ledger::ensureSystemAccounts", ['W'], 'a missing system account no longer stops the read (would hide Laravel writing it)'),
  M('m24', 'controllers/t5a_controller.ts', "const SORT_MODE = process.env.T5_SORT_ORDER === 'bytes' ? 'bytes' : 'collator'", "const SORT_MODE = 'bytes'", ['C'], 'the production-faithful collator order is lost', 'collator'),
  M('m25', 'controllers/t5a_controller.ts', "currentBranchId: here,\n    })", "currentBranchId: null,\n    })", ['I'], 'the current branch id is not reported'),
  M('m26', 'controllers/t5a_controller.ts', "if (stockFilter === 'نفد المخزون') conds.push('p.quantity <= 0')", "if (stockFilter === 'نفد المخزون') conds.push('p.quantity < 0')", ['P'], 'wrong out-of-stock filter threshold'),
]

const originals = new Map()
const restore = () => { for (const [file, buf] of originals) writeFileSync(resolve(REPO, file), buf) }
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { restore(); process.exit(130) })
process.on('exit', restore)
const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: POC, env: { ...env0, ...(opts.env ?? {}) }, encoding: 'utf8', timeout: opts.timeout ?? 600000, maxBuffer: 64 * 1024 * 1024 })
const restartNode = (sort) => sh('bash', ['servers.sh', 'restart-node'], { env: { T4_SESSION_OWNER: 'laravel', T5_SORT_ORDER: sort }, timeout: 120000 })
const healthy = async () => { for (let i = 0; i < 20; i++) { try { const r = await fetch('http://127.0.0.1:3333/admin/branches', { redirect: 'manual', signal: AbortSignal.timeout(4000) }); if (r.status < 600) return true } catch {} await new Promise((r) => setTimeout(r, 1500)) } return false }

const dirty = sh('git', ['diff', '--quiet', '--', APP], { timeout: 20000 }); if (dirty.status !== 0) { console.error('server/app has uncommitted changes — commit first so the mutants can be restored from git'); process.exit(2) }
sh('php', ['t5/oracle.php']); sh('php', ['t5/seed.php'])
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
      restartNode(m.sort)
      if (!(await healthy())) { status = 'invalid'; by = 'server did not boot' } else {
        for (const g of m.groups) {
          const r = sh('node', ['t5a/run.mjs'], { env: { T5A_GROUPS: g, MUTATE_FAILFAST: '1', T5A_OUT: 't5a-mutant.json', ...(m.sort === 'bytes' ? { T5_SORT_ORDER: 'bytes' } : {}) }, timeout: 900000 })
          const out = (r.stdout ?? '') + (r.stderr ?? '')
          const hit = /KILLED_BY (.*)/.exec(out)
          if (r.status === 3 && hit) { status = 'killed'; by = `${g}: ${hit[1].slice(0, 160)}`; break }
          if (r.error?.code === 'ETIMEDOUT') { status = 'killed'; by = `${g}: timeout (hang)`; break }
          const total = /TOTAL (\d+) PASS (\d+) FAIL (\d+)/.exec(out)
          if (total && Number(total[3]) > 0) { status = 'killed'; by = `${g}: ${total[3]} failed checks`; break }
          if (!total) { status = 'invalid'; by = `${g}: no summary (${out.slice(-200).replace(/\s+/g, ' ')})`; break }
        }
      }
    } finally { writeFileSync(path, src); originals.delete(m.file) }
    results.push({ id: m.id, file: m.file, what: m.what, groups: m.groups, status, by, seconds: Math.round((Date.now() - t) / 1000) })
    console.log(m.id, status.toUpperCase(), by ?? '', `(${Math.round((Date.now() - t) / 1000)}s)`)
    writeFileSync(outFile, JSON.stringify({ results }, null, 1))
  }
} finally {
  restore()
  try { restartNode('') } catch {}
}
const tally = (s) => results.filter((r) => r.status === s).length
const summary = { total: results.length, killed: tally('killed'), survived: tally('survived'), invalid: tally('invalid') }
writeFileSync(outFile, JSON.stringify({ summary, results }, null, 1))
console.log(JSON.stringify(summary))
const clean = sh('git', ['diff', '--exit-code', '--', APP], { timeout: 20000 })
if (clean.status !== 0) { console.error('TREE NOT CLEAN after mutation run!\n' + clean.stdout.slice(0, 500)); process.exit(4) }
console.log('git diff --exit-code -- ' + APP + ': clean')
process.exit(summary.survived || summary.invalid ? 1 : 0)
