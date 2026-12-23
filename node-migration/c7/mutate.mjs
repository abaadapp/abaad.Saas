// C7 — الطفرات: كلُّ شرطٍ ومعاملٍ وطرفِ قيدٍ وكتابةٍ واستعلامٍ في server/app/finance يُبدَّل في نسخةٍ، ويُسأل: أيُّ فحصٍ يسقط؟
//   node c7/mutate.mjs [--only <regex على المعرّف>] [--workers 3]
// جوابُ Laravel يُسجَّل مرّةً (السيناريوهاتُ والصفحاتُ ومتّجهاتُ PHP)، ثمّ يعمل Node الطافرُ وحده: لكلّ عاملٍ مجلّدٌ وقاعدةٌ منسوخةٌ ومنفذ.
// الدوالُّ الصرفة على المتّجهات. ما نجا ولم يُعلَّل في equivalent-mutants.json يُسقط الخطوة.
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), SRC = resolve(POC, 'server/app/finance'), OUT = resolve(import.meta.dirname, 'results'), A = process.argv.slice(2)
const opt = (f, d) => (A.includes(f) ? A[A.indexOf(f) + 1] : d), only = new RegExp(opt('--only', '.')), worker = opt('--worker', null), W = Number(opt('--workers', 3))
mkdirSync(OUT, { recursive: true })

/** الملفّ ← ما يفحصه: [صفحات، سيناريوهات] أو المتّجهات */
const TESTS = {
  'chart.ts': [/finance\/chart/, /ledger\/chart/], 'journal.ts': [/finance\/journal/, /ledger\/journal|closed\/(قيد|عكس)/], 'banks.ts': [/finance$|statement\/?\d*$/, /ledger\/banks|closed\/(بنك|ledger\/banks)/],
  'assets.ts': [/finance\/assets/, /ledger\/assets|closed\/(أصل|إهلاك|استبعاد)/], 'overview.ts': [/balance-sheet|summary|dues/, null], 'movements.ts': [/transactions/, /receivables\/حركة/], 'receivables.ts': [/receivables/, /ائتمان/],
  'cheques.ts': [/cheques/, /شيك/], 'uncollected.ts': [/uncollected/, null], 'bank_lines.ts': [null, /^bank\//], 'payroll.ts': [/payroll/, /payroll\/(?!صرف|سلفة|نهاية|نسبة)/], 'payroll_payments.ts': [/payroll/, /payroll\/(صرف|سلفة|نهاية|نسبة)/],
  'settlements.ts': [/paymob|payment-links/, /^paymob/], 'support/paymob_settlements.ts': [/paymob/, /^paymob/],
  'core.ts': [/finance\/(journal|transactions)|payroll/, /ledger\/(journal|chart)|closed\//], 'support/bank.ts': [/finance$|statement\/?\d*$|summary|cheques/, /ledger\/banks|^bank\//], 'support/ledger.ts': [/chart|balance|finance$|summary|receivables$/, /ledger\/(journal|banks|assets)|شيك/],
  'support/receivables.ts': [/receivables|uncollected|summary/, null], 'support/payroll.ts': [/payroll/, /payroll\//], 'support/boutique.ts': [/dues|summary/, /شيك\/تحصيل$/], 'support/reports.ts': [/payroll|transactions|summary/, /payroll\/سطر/],
  'support/payroll_rules.ts': 'vectors', 'support/depreciation.ts': 'vectors', 'support/statement_file.ts': 'vectors', 'support/sheet.ts': 'vectors', 'support/dates.ts': 'vectors',
}
function mutants() {
  const ts = createRequire(resolve(POC, 'server/package.json'))('typescript'), list = []
  const FLIP = { '===': '!==', '!==': '===', '<': '<=', '<=': '<', '>': '>=', '>=': '>', '&&': '||', '||': '&&', '-': '+' }
  const SQL = [[/ desc\b/g, ' asc'], [/deleted_at is null/g, 'true'], [/ != /g, ' = '], [/ >= /g, ' > '], [/ <= /g, ' < '], [/ < /g, ' <= '], [/ > /g, ' >= '], [/ is not null/g, ' is null'], [/= true\b/g, '= false'], [/= false\b/g, '= true'], [/ limit \d+/g, ' limit 1']]
  for (const file of Object.keys(TESTS)) {
    const code = readFileSync(resolve(SRC, file), 'utf8'), tree = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
    const add = (a, b, to) => { const { line } = tree.getLineAndCharacterOfPosition(a); list.push({ id: `${file} «${code.slice(a, b).replace(/\s+/g, ' ').slice(0, 60)}»⇒«${to.slice(0, 30)}» @${code.split('\n')[line].trim().slice(0, 90)}`, file, a, b, to }) }
    const walk = (n) => {
      if (ts.isTypeNode(n) || ts.isImportDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isExportDeclaration(n)) return
      if (ts.isBinaryExpression(n) && FLIP[n.operatorToken.getText()]) add(n.operatorToken.getStart(), n.operatorToken.getEnd(), FLIP[n.operatorToken.getText()])
      if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.ExclamationToken) add(n.getStart(), n.operand.getStart(), '')
      if (ts.isConditionalExpression(n)) add(n.condition.getStart(), n.condition.getEnd(), `!(${n.condition.getText()})`)
      if (ts.isIfStatement(n)) add(n.expression.getStart(), n.expression.getEnd(), 'false')
      if (n.kind === ts.SyntaxKind.TrueKeyword) add(n.getStart(), n.getEnd(), 'false')
      if (n.kind === ts.SyntaxKind.FalseKeyword) add(n.getStart(), n.getEnd(), 'true')
      // كتابةٌ تُحذف
      if (ts.isExpressionStatement(n) && ts.isAwaitExpression(n.expression)) add(n.getStart(), n.getEnd(), ';')
      // طرفا القيد يتبدّلان
      if (ts.isPropertyAssignment(n) && ['debit', 'credit'].includes(n.name.getText())) add(n.name.getStart(), n.name.getEnd(), n.name.getText() === 'debit' ? 'credit' : 'debit')
      if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || n.kind === ts.SyntaxKind.TemplateHead || n.kind === ts.SyntaxKind.TemplateMiddle || n.kind === ts.SyntaxKind.TemplateTail) && /\b(select|from|where|order by|and|update|delete)\b| \$\d|desc$/.test(n.text ?? ''))
        for (const [re, to] of SQL) for (const m of n.getText().matchAll(re)) add(n.getStart() + m.index, n.getStart() + m.index + m[0].length, to)
      n.forEachChild(walk)
    }
    walk(tree)
  }
  const seen = {}
  for (const m of list) { const k = (seen[m.id] = (seen[m.id] ?? 0) + 1); if (k > 1) m.id += ` #${k}` }
  return list
}
const CACHE = resolve(OUT, 'laravel-answers.json')

if (worker === null) {
  const { q, db, jarOf, fetchPage, gaps, L } = await import('../auto/lib.mjs')
  const R = await import('./runner.mjs'), { jobs, settle } = await import('./page-list.mjs')
  const list = mutants().filter((m) => only.test(m.id)), slim = (r) => ({ status: r.status, location: r.location, ctype: r.ctype, headers: r.headers, page: r.page, json: r.json, text: r.page || r.json ? '' : r.text, bytes: r.bytes })
  const cache = { jars: {}, scenarios: {}, pages: [] }
  if (!A.includes('--reuse')) {
  const actors = new Set(jobs('ar').map((j) => j.a)); for (const f of R.FILES) for (const d of await R.load(f)) actors.add(d.actor)
  for (const a of actors) { const j = await jarOf(a); cache.jars[a] = { c: j.c, id: j.id } }
  console.log(`# ${list.length} طفرة؛ تسجيلُ أجوبة Laravel…`)
  await R.createBaseline(); const noise = gaps().db_noise.map((x) => x.table)
  for (const loc of ['ar', 'en']) {
    await q(`update users set locale = $1 where email like '%@poc.test'`, [loc]); const queue = jobs(loc)
    await Promise.all(Array.from({ length: 5 }, async () => { for (let j; (j = queue.shift());) cache.pages.push({ ...j, l: slim(settle(await fetchPage(L, await jarOf(j.a), j.u, { xhr: j.xhr }), j.u)) }) }))
  }
  await R.restoreBaseline(); await R.dropBaseline()
  for (const f of R.FILES) {
    if (f === 'closed') await R.books(q, R.CLOSED)
    await R.createBaseline(); const baseDump = await R.dumpState(noise)
    for (const d of await R.load(f)) { const r = await R.runScenario(d, { baseDump, record: (x) => { cache.scenarios[d.name] = { ...x, res: x.res.map((s) => (s.parallel ? { parallel: s.parallel.map((p) => ({ status: p.status, r: slim(p.r) })) } : { ...s, r: slim(s.r) })) } } }); if (!R.verdict(d, r)) throw new Error('النسخة السليمة لا تنجح: ' + d.name) }
    await R.restoreBaseline(); await R.dropBaseline(); if (f === 'closed') await R.books(q, null)
  }
  writeFileSync(CACHE, JSON.stringify(cache))
  if (spawnSync('node', ['c7/vectors.mjs'], { cwd: POC, env: { ...process.env, C7_RECORD: resolve(OUT, 'vectors.php.jsonl') } }).status !== 0) throw new Error('المتّجهات لا تنجح')
  } // --reuse: الأجوبةُ المسجَّلة من قبل (إن لم تتبدّل البذورُ ولا السيناريوهات)
  writeFileSync(resolve(OUT, 'mutants.json'), JSON.stringify(list))
  // قاعدةٌ لكلّ عامل: النسخُ من قالبٍ يلزمه أن لا يتّصل بها أحد
  await db.end(); const sql = (s) => execFileSync('psql', ['-d', 'postgres', '-qAtc', s]), name = process.env.ABAAD_POC_DB
  execFileSync('bash', ['servers.sh', 'stop-keep-db'], { cwd: POC, stdio: 'ignore' })
  for (let w = 0; w < W; w++) { sql(`drop database if exists ${name}_m${w} with (force)`); sql(`create database ${name}_m${w} template ${name}`) }
  spawn('bash', ['servers.sh', 'start'], { cwd: POC, stdio: 'ignore', detached: true }).unref()
  const dirs = Array.from({ length: W }, (_, w) => resolve(POC, '../..', `c7_mut${w}`, 'node-migration')), t0 = Date.now()
  const done = await Promise.all(dirs.map((dir, w) => new Promise((ok) => {
    rmSync(resolve(dir, '..'), { recursive: true, force: true }); mkdirSync(dir, { recursive: true })
    for (const f of readdirSync(POC)) if (!['pg-data', 'secrets', 'laravel-ref', 'results', 'server', '.slot'].includes(f)) cpSync(resolve(POC, f), resolve(dir, f), { recursive: true })
    cpSync(resolve(POC, 'server'), resolve(dir, 'server'), { recursive: true, filter: (p) => !p.endsWith('/node_modules'), verbatimSymlinks: true })
    // إصدارُ الأصول «1» كما في ace serve الذي سُجّلت عليه الأجوبة
    const cfg = resolve(dir, 'server/config/inertia.ts'); writeFileSync(cfg, readFileSync(cfg, 'utf8').replace('defineConfig({', "defineConfig({ assetsVersion: '1',"))
    for (const l of ['secrets', 'laravel-ref', 'server/node_modules']) symlinkSync(resolve(POC, l), resolve(dir, l))
    // الواجهةُ روابطُ إلى جذر المستودع
    for (const f of readdirSync(resolve(POC, '..'))) if (f !== 'node-migration' && f !== '.git') symlinkSync(resolve(POC, '..', f), resolve(dir, '..', f))
    mkdirSync(resolve(dir, 'results/auto'), { recursive: true })
    const slot = { ABAAD_POC_DB: `${name}_m${w}`, ABAAD_LARAVEL_PORT: process.env.ABAAD_LARAVEL_PORT, ABAAD_NODE_PORT: String(3341 + w) }
    writeFileSync(resolve(dir, '.slot'), Object.entries(slot).map(([k, v]) => `${k}=${v}\n`).join(''))
    const p = spawn('node', ['c7/mutate.mjs', '--worker', `${w}/${W}`], { cwd: dir, env: { ...process.env, ...slot, PGDATABASE: slot.ABAAD_POC_DB, MANIFEST_EVIDENCE_FILE: '' }, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''; let seen = 0; p.stdout.on('data', (b) => { out += b; const n = out.split('\n{').length; if (n - seen >= 50) { seen = n; console.log(`# عامل ${w}: ${n}`) } for (const l of String(b).split('\n')) if (/نجت|خطأ/.test(l)) console.log(l) }); p.stderr.on('data', (b) => process.stdout.write(b)); p.on('exit', (code) => ok({ code, out }))
  })))
  for (let w = 0; w < W; w++) { try { sql(`drop database if exists ${name}_m${w} with (force)`) } catch {} rmSync(resolve(dirs[w], '..'), { recursive: true, force: true }) }
  const rows = done.flatMap((d) => d.out.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)))
  const file = resolve(import.meta.dirname, 'equivalent-mutants.json'), known = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  const lived = rows.filter((r) => !r.by), open = lived.filter((r) => !known[r.id])
  writeFileSync(resolve(OUT, 'mutants-result.json'), JSON.stringify(rows, null, 1)); writeFileSync(resolve(OUT, 'survivors.txt'), open.map((r) => r.id).join('\n') + '\n')
  const complete = rows.length === list.length && done.every((d) => d.code === 0)
  console.log(`${open.length || !complete ? 'FAIL' : 'ok'} mutants: ${list.length} — قُتلت ${rows.length - lived.length}، مكافئةٌ معلَّلة ${lived.length - open.length}، ناجية ${open.length}${complete ? '' : `، لم يُحكم على ${list.length - rows.length}`} (${Math.round((Date.now() - t0) / 1000)} ث)`)
  process.exit(open.length || !complete ? 1 : 0)
}

// ── عاملٌ في نسخته
const [w, of] = worker.split('/').map(Number), MAIN = resolve(POC, 'c7/results')
const list = JSON.parse(readFileSync(resolve(MAIN, 'mutants.json'), 'utf8')).filter((_, i) => i % of === w)
const { q, db, fetchPage, gaps, compareResponses, N } = await import('../auto/lib.mjs'), R = await import('./runner.mjs'), { settle } = await import('./page-list.mjs')
const cache = JSON.parse(readFileSync(resolve(MAIN, 'laravel-answers.json'), 'utf8')), gp = gaps()
const jarFor = (a) => ({ ...cache.jars[a], ck: () => Object.entries(cache.jars[a].c).map(([k, v]) => `${k}=${v}`).join('; ') })
let server = null
async function restart() {
  if (server) { server.kill('SIGKILL'); await new Promise((r) => (server.exitCode !== null || server.signalCode ? r() : server.on('exit', r))) }
  server = spawn('node', ['--import', '@poppinss/ts-exec', 'bin/server.ts'], { cwd: resolve(POC, 'server'), stdio: 'ignore', env: { ...process.env, PORT: process.env.ABAAD_NODE_PORT, T4_SESSION_OWNER: 'laravel', T5_PHP_UPLOAD_MAX_FILESIZE: '2M', T5_PHP_POST_MAX_SIZE: '8M' } })
  for (let i = 0; i < 150; i++) { const r = await fetch(`${N}/admin/finance/journal`, { method: 'POST' }).catch(() => null); if (r?.status === 419) return true; if (server.exitCode !== null) return false; await new Promise((r) => setTimeout(r, 40)) }
  return false
}
const group = {}; for (const f of R.FILES) for (const d of await R.load(f)) (group[f] ??= []).push(d)
/** يعيد اسمَ أوّل فحصٍ سقط، أو null */
async function judge(m) {
  const t = TESTS[m.file]
  if (t === 'vectors') return spawnSync('node', ['c7/vectors.mjs'], { cwd: POC, stdio: 'ignore', timeout: 60000, env: { ...process.env, C7_REPLAY: resolve(MAIN, 'vectors.php.jsonl') } }).status === 0 ? null : 'vectors'
  if (!(await restart())) return 'لا يُقلع'
  if (t[0]) for (const loc of ['ar', 'en']) {
    await q(`update users set locale = $1 where email like '%@poc.test'`, [loc])
    const pages = cache.pages.filter((p) => p.loc === loc && t[0].test(p.u.replace(/\?.*/, ''))); let hit = null, why = null
    await Promise.all([0, 1, 2, 3].map(async () => { for (let p; !hit && (p = pages.shift());) { const n = settle0(await fetchPage(N, jarFor(p.a), p.u, { xhr: p.xhr }), p.u); if (!(p.l.status === 500 && n?.status === 500) && (!n || (why = compareResponses(p.l, n, gp).diffs).length)) hit = `${p.u} ${p.a} ${loc} ${JSON.stringify(why?.[0] ?? null)?.slice(0, 200)}` } }))
    if (hit) { await q(`update users set locale = null where email like '%@poc.test'`); return hit }
  }
  await q(`update users set locale = null where email like '%@poc.test'`)
  if (t[1]) for (const f of R.FILES) {
    const defs = group[f].filter((d) => t[1].test(d.name)); if (!defs.length) continue
    if (f === 'closed') await R.books(q, R.CLOSED)
    try {
      await R.createBaseline(); const baseDump = await R.dumpState(gp.db_noise.map((x) => x.table))
      for (const d of defs) { const r = await R.runScenario(d, { baseDump, replay: cache.scenarios[d.name], jarFor }).catch((e) => ({ threw: e })); if (r.threw || !R.verdict(d, r)) { await R.restoreBaseline(); return `${d.name} ${JSON.stringify(r.threw ? String(r.threw) : (r.respDiffs[0] ?? r.rowDiffs[0] ?? r.ledger ?? null))?.slice(0, 400)}` } }
    } finally { if (f === 'closed') await R.books(q, null) }
  }
  return null
}
const settle0 = (r, u) => { try { return settle(r, u) } catch { return null } }
try {
  for (const f of ['journal.ts', 'payroll.ts']) { const by = await judge({ file: f }); if (by) throw new Error(`خطأ: النسخةُ السليمة تسقط في العامل ${w}: ${by}`) }
  for (const m of list) {
    const path = resolve(POC, 'server/app/finance', m.file), code = readFileSync(path, 'utf8')
    writeFileSync(path, code.slice(0, m.a) + m.to + code.slice(m.b))
    let by; try { by = await Promise.race([judge(m), new Promise((r) => setTimeout(() => r('مهلة'), 45000))]) } finally { writeFileSync(path, code) }
    console.log(JSON.stringify({ id: m.id, by })); if (by?.startsWith('مهلة')) await restart(); if (!by) console.log(`  نجت: ${m.id}`)
  }
} finally { server?.kill('SIGKILL') }
await db.end().catch(() => {}); process.exit(0)
