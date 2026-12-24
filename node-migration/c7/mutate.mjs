// C7 — الطفرات: كلُّ شرطٍ ومعاملٍ وطرفِ قيدٍ وكتابةٍ واستعلامٍ في server/app/finance يُبدَّل في نسخةٍ، ويُسأل: أيُّ فحصٍ يسقط؟
//   node c7/mutate.mjs [--only <regex على المعرّف>] [--workers 3]
// جوابُ Laravel يُسجَّل مرّةً (السيناريوهاتُ والصفحاتُ ومتّجهاتُ PHP)، ثمّ يعمل Node الطافرُ وحده: لكلّ عاملٍ مجلّدٌ وقاعدةٌ منسوخةٌ ومنفذ.
// الدوالُّ الصرفة على المتّجهات. ما نجا ولم يُعلَّل في equivalent-mutants.json يُسقط الخطوة.
import { spawn, spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { cloneDatabase, dropDatabase, sandbox } from './sandbox.mjs'
const POC = resolve(import.meta.dirname, '..'), SRC = resolve(POC, 'server/app/finance'), OUT = resolve(import.meta.dirname, 'results'), A = process.argv.slice(2)
const opt = (f, d) => (A.includes(f) ? A[A.indexOf(f) + 1] : d), only = new RegExp(opt('--only', '.')), worker = opt('--worker', null), W = Number(opt('--workers', 3))
mkdirSync(OUT, { recursive: true })

/** الملفّ ← ما يفحصه: [صفحات، سيناريوهات] أو المتّجهات */
const TESTS = {
  'chart.ts': [/finance\/chart/, /ledger\/chart|edges\/(شجرة|بلا)/], 'journal.ts': [/finance\/journal/, /ledger\/journal|closed\/(قيد|عكس)|edges\/(?!بنك)/], 'banks.ts': [/finance$|statement\/?\d*$/, /ledger\/banks|closed\/(بنك|ledger\/banks)|edges\/(بنك|شجرة|بلا)/],
  'assets.ts': [/finance\/assets/, /ledger\/assets|closed\/(أصل|إهلاك|استبعاد)|edges\/شجرة/], 'overview.ts': [/balance-sheet|summary|dues/, /views\/(المستحقّات|الملخّص)|edges\/شجرة/], 'movements.ts': [/transactions/, /receivables\/حركة|views\/الحركات|edges\/(مبلغ|بلا)/], 'receivables.ts': [/receivables/, /ائتمان|الذمم/],
  'billing.ts': [null, /^billing\/(?!ورقة)/], 'paper.ts': [null, /^billing\/ورقة/], 'cheques.ts': [/cheques/, /شيك/], 'uncollected.ts': [/uncollected/, /views\/ما-لم/], 'bank_lines.ts': [null, /^bank\//], 'payroll.ts': [/payroll/, /payroll\/(?!صرف|سلفة|نهاية|نسبة|عالَم\/صرف)|edges\/شجرة/], 'payroll_payments.ts': [/payroll/, /payroll\/(صرف|سلفة|نهاية|نسبة|عالَم\/(صرف|صفحات|سباق))|edges\/شجرة/],
  'settlements.ts': [/paymob|payment-links/, /^paymob/], 'support/paymob_settlements.ts': [/paymob/, /^paymob|closed\/مسوّدة/],
  'payment_links.ts': [null, /^links\//], '../invoices/links.ts': [null, /^links\//], '../invoices/paymob_api.ts': [null, /^links\//],
  '../t2/expense.ts': [null, /^together\/(مصروف|عاديّ)/],
  'core.ts': [/finance\/(journal|transactions)|payroll/, /ledger\/(journal|chart)|closed\/|edges\//], 'support/bank.ts': [/finance$|statement\/?\d*$|summary|cheques/, /ledger\/banks|^bank\/|edges\/(بنك|كشف)/], 'support/ledger.ts': [/chart|balance|finance$|summary|receivables$/, /ledger\/(journal|banks|assets)|شيك|edges\//],
  '../console/support/ledger_reverse.ts': [null, /عكس|ارتداد|banks\/تعديل/], 'support/receivables.ts': [/receivables|uncollected|summary/, /views\/(ما-لم|الملخّص|الذمم)/], 'support/payroll.ts': [/payroll/, /payroll\//], 'support/boutique.ts': [/dues|summary/, /شيك\/تحصيل$|views\/المستحقّات|بوتيك/], 'support/reports.ts': [/payroll|transactions|summary/, /payroll\/سطر/],
  'support/payroll_rules.ts': 'vectors', 'support/depreciation.ts': 'vectors', 'support/statement_file.ts': 'vectors', 'support/sheet.ts': 'vectors', 'support/dates.ts': 'vectors',
}
// C7_SET=policies: داخل نسخة السياسات المفتوحة (c7/policies.mjs --mutants) — ملفّاتُ الرواتب على سيناريوهاتها
const POLICIES = process.env.C7_SET === 'policies'
if (POLICIES) for (const f of Object.keys(TESTS)) if (/payroll/.test(f) && TESTS[f] !== 'vectors') TESTS[f] = [/payroll/, /^policies/]; else delete TESTS[f]
const OURS = { '../t2/expense.ts': [/for \(const key of E\.POLICY_KEYS\)[^]*?\n/, /const M = E\.MESSAGES[^]*?return \{ replayed: null/], '../invoices/links.ts': [/export async function cancel\([^]*?\n}\n/, /days \?\? DAYS/], '../invoices/paymob_api.ts': [/export async function cancelLink[^]*?\n}\n/] }
function mutants() {
  const ts = createRequire(resolve(POC, 'server/package.json'))('typescript'), list = []
  const FLIP = { '===': '!==', '!==': '===', '<': '<=', '<=': '<', '>': '>=', '>=': '>', '&&': '||', '||': '&&', '-': '+' }
  const SQL = [[/ desc\b/g, ' asc'], [/deleted_at is null/g, 'true'], [/ != /g, ' = '], [/ >= /g, ' > '], [/ <= /g, ' < '], [/ < /g, ' <= '], [/ > /g, ' >= '], [/ is not null/g, ' is null'], [/= true\b/g, '= false'], [/= false\b/g, '= true'], [/ limit \d+/g, ' limit 1']]
  for (const file of Object.keys(TESTS)) {
    const code = readFileSync(resolve(SRC, file), 'utf8'), tree = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
    const add = (a, b, to) => { if (code.slice(a, b) === to) return; const { line } = tree.getLineAndCharacterOfPosition(a); list.push({ id: `${file} «${code.slice(a, b).replace(/\s+/g, ' ').slice(0, 60)}»⇒«${to.slice(0, 30)}» @${code.split('\n')[line].trim().slice(0, 90)}`, file, a, b, to }) }
    const walk = (n) => {
      if (ts.isTypeNode(n) || ts.isImportDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isExportDeclaration(n)) return
      if (ts.isBinaryExpression(n) && FLIP[n.operatorToken.getText()]) add(n.operatorToken.getStart(), n.operatorToken.getEnd(), FLIP[n.operatorToken.getText()])
      if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.ExclamationToken) add(n.getStart(), n.operand.getStart(), '')
      if (ts.isConditionalExpression(n)) add(n.condition.getStart(), n.condition.getEnd(), `!(${n.condition.getText()})`)
      if (ts.isIfStatement(n)) add(n.expression.getStart(), n.expression.getEnd(), 'false')
      if (ts.isPropertyAssignment(n) && n.name.getText() === 'back') return // وسمُ نوع الردّ لا قيمتُه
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
    // من ملفّات C6 ما أضافه C7 وحدَه (الإلغاءُ والمدّة)؛ وباقيها في c6/mutate.mjs
    if (OURS[file]) { const spans = OURS[file].map((re) => { const m = re.exec(code); if (!m) throw new Error(`${file}: ${re}`); return [m.index, m.index + m[0].length] }); for (let i = list.length; i--;) if (list[i].file === file && !spans.some(([a, b]) => list[i].a >= a && list[i].b <= b)) list.splice(i, 1) }
  }
  const seen = {}
  for (const m of list) { const k = (seen[m.id] = (seen[m.id] ?? 0) + 1); if (k > 1) m.id += ` #${k}` }
  return list
}
/** اسمُ الفحص الذي قتل */
const nameOf = (by) => (/^\//.test(by) ? by.split(' ').slice(0, 3).join(' ') : by.split(' ')[0])
const FILES = POLICIES ? ['policies'] : ['edges', 'views', 'ledger', 'payroll', 'receivables', 'bank', 'billing', 'paymob', 'paymob_worlds', 'links', 'together', 'closed']
const CACHE = resolve(OUT, 'laravel-answers.json')

if (worker === null) {
  const { q, db, fetchPage, gaps, L } = await import('../auto/lib.mjs')
  const R = await import('./runner.mjs'), jarOf = R.jarOf, { jobs, settle } = await import('./page-list.mjs')
  const from = opt('--from', null), asked = from && new Set(readFileSync(from, 'utf8').split('\n'))
  // ‎--since <نتيجة دورةٍ صالحة>‎: ما قُتل فيها ولم يتبدّل سطرُه يبقى حكمُه، ويُحكم على الباقي (الناجي والجديد)، والجدولُ للكلّ
  const since = opt('--since', null), before = new Map(since ? JSON.parse(readFileSync(since, 'utf8')).filter((r) => r.by).map((r) => [r.id, r]) : [])
  const all = mutants(), kept = all.filter((m) => before.has(m.id)).map((m) => before.get(m.id))
  const list = all.filter((m) => !before.has(m.id) && only.test(m.id) && (!asked || asked.has(m.id))), slim = (r) => ({ status: r.status, location: r.location, ctype: r.ctype, headers: r.headers, page: r.page, json: r.json, text: r.page || r.json ? '' : r.text, bytes: r.bytes })
  const cache = { jars: {}, scenarios: {}, pages: [] }
  if (!A.includes('--reuse')) {
  const actors = new Set(jobs('ar').map((j) => j.a)); for (const f of FILES) for (const d of await R.load(f)) actors.add(d.actor)
  for (const a of actors) { const j = await jarOf(a); cache.jars[a] = { c: j.c, id: j.id } }
  console.log(`# ${list.length} طفرة؛ تسجيلُ أجوبة Laravel…`)
  await R.createBaseline(); const noise = gaps().db_noise.map((x) => x.table)
  for (const loc of ['ar', 'en']) {
    await q(`update users set locale = $1 where email like '%@poc.test'`, [loc]); const queue = jobs(loc)
    await Promise.all(Array.from({ length: 5 }, async () => { for (let j; (j = queue.shift());) cache.pages.push({ ...j, l: slim(settle(await fetchPage(L, await jarOf(j.a), j.u, { xhr: j.xhr }), j.u)) }) }))
  }
  await R.restoreBaseline(); await R.dropBaseline()
  for (const f of FILES) {
    if (f === 'closed') await R.books(q, R.CLOSED)
    if (f === 'links') await R.openGate()
    await R.createBaseline(); const baseDump = await R.dumpState(noise)
    for (const d of await R.load(f)) { const r = await R.runScenario(d, { baseDump, record: (x) => { cache.scenarios[d.name] = { ...x, res: x.res.map((s) => (s.parallel ? { parallel: s.parallel.map((p) => ({ status: p.status, r: slim(p.r) })) } : { ...s, r: slim(s.r) })) } } }); if (!R.verdict(d, r)) throw new Error('النسخة السليمة لا تنجح: ' + d.name) }
    await R.restoreBaseline(); await R.dropBaseline(); if (f === 'closed') await R.books(q, null)
    if (f === 'links') await R.closeGate()
  }
  writeFileSync(CACHE, JSON.stringify(cache))
  if (!POLICIES && spawnSync('node', ['c7/vectors.mjs'], { cwd: POC, env: { ...process.env, C7_RECORD: resolve(OUT, 'vectors.php.jsonl') } }).status !== 0) throw new Error('المتّجهات لا تنجح')
  } // --reuse: الأجوبةُ المسجَّلة من قبل (إن لم تتبدّل البذورُ ولا السيناريوهات)
  writeFileSync(resolve(OUT, 'mutants.json'), JSON.stringify(list))
  // قاعدةٌ ومجلّدٌ لكلّ عامل
  await db.end(); const names = Array.from({ length: W }, (_, w) => `${process.env.ABAAD_POC_DB}_m${w}`), t0 = Date.now(); cloneDatabase(names)
  const boxes = names.map((database, w) => sandbox(`c7_${database}`, { database, laravelPort: process.env.ABAAD_LARAVEL_PORT ?? 8000, nodePort: Number(process.env.ABAAD_NODE_PORT ?? 3333) + 10 + w }))
  const done = await Promise.all(boxes.map((box, w) => new Promise((ok) => {
    const p = spawn('node', ['c7/mutate.mjs', '--worker', `${w}/${W}`], { cwd: box.dir, env: box.env, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = '', seen = 0; p.stdout.on('data', (b) => { out += b; const n = out.split('\n{').length; if (n - seen >= 50) { seen = n; console.log(`# عامل ${w}: ${n}`) } for (const l of String(b).split('\n')) if (/نجت|خطأ/.test(l)) console.log(l) }); p.stderr.on('data', (b) => process.stdout.write(b)); p.on('exit', (code) => ok({ code, out }))
  })))
  names.forEach((n, w) => { dropDatabase(n); boxes[w].remove() })
  const said = done.map((d) => d.out.split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l)))
  // ما قتله فحصٌ يسقط على السليمة في العامل نفسه لم يُحكم عليه: يُعاد بـ‎--from results/void.txt‎
  const voided = said.flatMap((l) => { const v = new Set(l.filter((r) => r.void).map((r) => r.void)); return l.filter((r) => r.by && v.has(nameOf(r.by))) }), gone = new Set(voided.map((r) => r.id))
  const judged = said.flat().filter((r) => r.id && !gone.has(r.id)), rows = [...judged, ...kept]; writeFileSync(resolve(OUT, 'void.txt'), [...gone].join('\n') + '\n')
  for (const w of new Map(said.flat().filter((r) => r.void).map((r) => [r.void, r.why])).values()) console.log('فحصٌ لا يُعتمد عليه: ' + w)
  const file = resolve(import.meta.dirname, 'equivalent-mutants.json'), known = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  const lived = rows.filter((r) => !r.by), open = lived.filter((r) => !known[r.id])
  // فروعُ الرواتب خلف سياساتٍ مغلقة: ما نجا منها هنا يُحكم عليه وهي مفتوحة (c7/policies.mjs --mutants)
  const later = POLICIES ? [] : open.filter((r) => /payroll/.test(r.id.split(' ')[0])), left = open.filter((r) => !later.includes(r))
  writeFileSync(resolve(OUT, 'mutants-result.json'), JSON.stringify(rows, null, 1)); writeFileSync(resolve(OUT, 'survivors.txt'), (POLICIES ? left : later).map((r) => r.id).join('\n') + '\n')
  const complete = judged.length === list.length && done.every((d) => d.code === 0), table = {}
  for (const r of rows) { const t = (table[r.id.split(' ')[0]] ??= [0, 0, 0, 0]); t[0]++; t[r.by ? 1 : known[r.id] ? 2 : 3]++ }
  for (const [f, t] of Object.entries(table)) console.log(`| ${f} | ${t.join(' | ')} |`)
  for (const r of left) console.log(`ناجية: ${r.id}`)
  console.log(`${left.length || !complete ? 'FAIL' : 'ok'} mutants${POLICIES ? ' (السياساتُ مفتوحة)' : ''}: ${list.length + kept.length}${kept.length ? ` (${list.length} الآن و${kept.length} من دورةٍ سابقة)` : ''} — قُتلت ${rows.length - lived.length}، مكافئةٌ معلَّلة ${lived.length - open.length}، تنتظر السياسات ${later.length}، ناجية ${left.length}${complete ? '' : `، لم يُحكم على ${list.length - judged.length}`} (${Math.round((Date.now() - t0) / 1000)} ث)`)
  process.exit(left.length || !complete ? 1 : 0)
}

// ── عاملٌ في نسخته
const [w, of] = worker.split('/').map(Number), MAIN = resolve(POC, 'c7/results')
const list = JSON.parse(readFileSync(resolve(MAIN, 'mutants.json'), 'utf8')).filter((_, i) => i % of === w)
const { q, db, fetchPage, gaps, compareResponses, N } = await import('../auto/lib.mjs'), R = await import('./runner.mjs'), { settle } = await import('./page-list.mjs')
const cache = JSON.parse(readFileSync(resolve(MAIN, 'laravel-answers.json'), 'utf8')), gp = gaps()
for (const p of cache.pages) settle(p.l, p.u)
const jarFor = (a) => ({ ...cache.jars[a], ck: () => Object.entries(cache.jars[a].c).map(([k, v]) => `${k}=${v}`).join('; ') })
let server = null
await R.openGate()
// منفذٌ مشغولٌ بخادمٍ متروك يعني أنّ المفحوصَ غيرُ الطافر، فتنجو طفراتٌ لم تُفحص
if (await fetch(N).then(() => true, () => false)) throw new Error(`خطأ: المنفذ ${N} مشغولٌ بخادمٍ آخر`)
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { server?.kill('SIGKILL'); process.exit(1) })
async function restart() {
  if (server) { server.kill('SIGKILL'); await new Promise((r) => (server.exitCode !== null || server.signalCode ? r() : server.on('exit', r))) }
  server = spawn('node', ['--import', '@poppinss/ts-exec', 'bin/server.ts'], { cwd: resolve(POC, 'server'), stdio: 'ignore', env: { ...process.env, PORT: process.env.ABAAD_NODE_PORT, T4_SESSION_OWNER: 'laravel', ABAAD_PAYMOB_BASE: R.GATE, T5_PHP_UPLOAD_MAX_FILESIZE: '2M', T5_PHP_POST_MAX_SIZE: '8M' } })
  for (let i = 0; i < 150; i++) { const r = await fetch(`${N}/admin/finance/journal`, { method: 'POST' }).catch(() => null); if (r?.status === 419) return true; if (server.exitCode !== null) return false; await new Promise((r) => setTimeout(r, 40)) }
  return false
}
const killers = new Set(), kills = {}, group = {}; for (const f of FILES) for (const d of await R.load(f)) (group[f] ??= []).push(d)
/** يعيد اسمَ أوّل فحصٍ سقط، أو null */
async function judge(m, named = null) {
  const t = named ? [/./, /./] : TESTS[m.file]
  if (t === 'vectors') return spawnSync('node', ['c7/vectors.mjs'], { cwd: POC, stdio: 'ignore', timeout: 60000, env: { ...process.env, C7_REPLAY: resolve(MAIN, 'vectors.php.jsonl') } }).status === 0 ? null : 'vectors'
  if (!(await restart())) return 'لا يُقلع'
  if (t[0]) for (const loc of ['ar', 'en']) {
    await q(`update users set locale = $1 where email like '%@poc.test'`, [loc])
    const pages = cache.pages.filter((p) => p.loc === loc && (named ? named.has(`${p.u} ${p.a} ${loc}`) : t[0].test(p.u.replace(/\?.*/, '')))); let hit = null, why = null
    await Promise.all([0, 1, 2, 3].map(async () => { for (let p; !hit && (p = pages.shift());) { const n = settle0(await fetchPage(N, jarFor(p.a), p.u, { xhr: p.xhr }).catch(() => null), p.u); if (!(p.l.status === 500 && n?.status === 500) && (!n || (why = compareResponses(p.l, n, gp).diffs).length)) hit = `${p.u} ${p.a} ${loc} ${JSON.stringify(why?.[0] ?? null)?.slice(0, 200)}` } }))
    if (hit) { await q(`update users set locale = null where email like '%@poc.test'`); return hit }
  }
  await q(`update users set locale = null where email like '%@poc.test'`)
  // ما قتل من قبلُ يُسأل أوّلًا: الترتيبُ لا يبدّل الحكم (كلُّ سيناريو من لقطةٍ مستعادة) ويوفّر أكثر الوقت
  const picked = (f) => group[f].filter((d) => (named ? named.has(d.name) : t[1].test(d.name))).sort((a, b) => (kills[b.name] ?? 0) - (kills[a.name] ?? 0)), top = (f) => kills[picked(f)[0]?.name] ?? 0
  if (t[1]) for (const f of [...FILES].sort((a, b) => top(b) - top(a))) {
    const defs = picked(f); if (!defs.length) continue
    if (f === 'closed') await R.books(q, R.CLOSED)
    try {
      await R.createBaseline(); const baseDump = await R.dumpState(gp.db_noise.map((x) => x.table))
      for (const d of defs) { const r = await R.runScenario(d, { baseDump, replay: cache.scenarios[d.name], jarFor }).catch((e) => ({ threw: e })); if (r.threw || !R.verdict(d, r)) { kills[d.name] = (kills[d.name] ?? 0) + 1; await R.restoreBaseline(); return `${d.name} ${JSON.stringify(r.threw ? String(r.threw) : (r.respDiffs[0] ?? r.rowDiffs[0] ?? r.ledger ?? null))?.slice(0, 400)}` } }
    } finally { if (f === 'closed') await R.books(q, null) }
  }
  return null
}
const settle0 = (r, u) => { try { return settle(r, u) } catch { return null } }
try {
  for (const f of POLICIES ? ['payroll.ts'] : ['journal.ts', 'payroll.ts']) { const by = await judge({ file: f }); if (by) throw new Error(`خطأ: النسخةُ السليمة تسقط في العامل ${w}: ${by}`) }
  for (const m of list) {
    const path = resolve(POC, 'server/app/finance', m.file), code = readFileSync(path, 'utf8')
    writeFileSync(path, code.slice(0, m.a) + m.to + code.slice(m.b))
    let by; try { by = await Promise.race([judge(m), new Promise((r) => setTimeout(() => r('مهلة'), 300000))]) } finally { writeFileSync(path, code) }
    if (by) killers.add(nameOf(by))
    console.log(JSON.stringify({ id: m.id, by })); if (!by) console.log(`  نجت: ${m.id}`)
    // ما تجاوز المهلة لم يُحكم عليه: يتوقّف العاملُ بوضوح ولا يُعدّ قتلًا
    if (by === 'مهلة') throw new Error('خطأ: تجاوزت المهلة: ' + m.id)
  }
  // قد يتبدّل في القاعدة ما لا تراه المقارنةُ في أوّل الدورة: كلُّ فحصٍ قَتل يُعاد على النسخة السليمة، فإن سقط عليها بطلت أحكامُه
  const names = new Set(killers)
  for (let by; names.size && (by = await judge({ file: 'journal.ts' }, names)); ) {
    const name = nameOf(by); if (!names.delete(name)) throw new Error(`خطأ: لا يُعرف الفحصُ الساقط على السليمة: ${by}`)
    console.log(JSON.stringify({ void: name, why: by.slice(0, 300) }))
  }
} finally { server?.kill('SIGKILL') }
await db.end().catch(() => {}); process.exit(0)
