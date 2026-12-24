// C12 — طفراتٌ مولَّدة آليًّا من شجرة TypeScript لكلّ ملفّات القسم. تُزرع كلُّها معًا مرّةً في نسخة الاختبار (`__m(رقم) ? المطفَّر : الأصل`) فلا يُعاد تشغيل Node لكلّ طفرة.
//   ١) تشغيلٌ أساسيّ يسجّل أيُّ سيناريو يمرّ بأيّ طفرة، ويحفظ نتيجة Laravel   ٢) لكلّ طفرةٍ يُشغَّل Node وحده على سيناريوهاتها حتى تُقتل
//   node c12/mutate.mjs --plant [ملفّ…]     يزرع (ثمّ servers.sh restart-node)
//   node c12/mutate.mjs --run [--out ملفّ] [--shard i/n] [--ids 1,2,…] [--prior ملفّ]   (prior: ما قُتل في تشغيلٍ سابقٍ لنصٍّ لم يتغيّر لا يُعاد)
// طفرةٌ تُدخل Node في حلقةٍ لا تنتهي: مهلةٌ ⇒ مقتولة، ثمّ يُقتل الخادم ويُعاد تشغيله ويُنتظر حتى يجيب قبل الطفرة التالية (وإلّا قُتلت التاليةُ زورًا). والنتائج تُكتب أوّلًا بأوّل.
// المؤثّرات: شرطُ if ⇒ false وtrue، شرطُ ?: مقلوبًا، && ↔ ||، ?? ⇒ يمينُها، المقارنات، + − × ÷، حدودُ الأعداد. النصوصُ والقوالب لا تُمسّ (يحرسها فحصُ النصوص وتطابقُ الصفوف).
import { createRequire } from 'node:module'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { readlinkSync } from 'node:fs'
const POC = resolve(import.meta.dirname, '..'), SRC = resolve(POC, 'server/app/platform_accounts'), OUT = resolve(POC, 'c12/results'), PLAN = resolve(OUT, 'mutants.json'), CTL = resolve(OUT, 'mutant.ctl'), HITS = resolve(OUT, 'mutant.hits')
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null }
if (process.argv.includes('--plant')) {
  const ts = createRequire(resolve(POC, 'server/package.json'))('typescript'), S = ts.SyntaxKind, plan = []
  const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(resolve(d, e.name)) : e.name.endsWith('.ts') && !['constants.ts', '__mut.ts', 'http.ts'].includes(e.name) ? [resolve(d, e.name)] : []))
  const SWAP = new Map([[S.AmpersandAmpersandToken, S.BarBarToken], [S.BarBarToken, S.AmpersandAmpersandToken], [S.LessThanToken, S.LessThanEqualsToken], [S.LessThanEqualsToken, S.LessThanToken], [S.GreaterThanToken, S.GreaterThanEqualsToken], [S.GreaterThanEqualsToken, S.GreaterThanToken],
    [S.EqualsEqualsEqualsToken, S.ExclamationEqualsEqualsToken], [S.ExclamationEqualsEqualsToken, S.EqualsEqualsEqualsToken], [S.AsteriskToken, S.SlashToken], [S.SlashToken, S.AsteriskToken], [S.MinusToken, S.PlusToken], [S.PlusToken, S.MinusToken]])
  const only = process.argv.slice(process.argv.indexOf('--plant') + 1).filter((a) => !a.startsWith('--'))
  for (const file of files(SRC).filter((f) => !only.length || only.some((o) => f.endsWith(o)))) {
    const text = readFileSync(file, 'utf8'), sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true), F = ts.factory, rel = relative(SRC, file)
    if (text.includes('__mut.js')) throw new Error('مزروعٌ من قبل: ' + rel)
    const stringish = (n) => ts.isStringLiteralLike(n) || ts.isTemplateExpression(n) || (ts.isParenthesizedExpression(n) && stringish(n.expression)) || (ts.isConditionalExpression(n) && (stringish(n.whenTrue) || stringish(n.whenFalse))) || (ts.isBinaryExpression(n) && n.operatorToken.kind === S.PlusToken && (stringish(n.left) || stringish(n.right)))
    const add = (node, what) => { const { line } = sf.getLineAndCharacterOfPosition(node.getStart()); plan.push({ id: plan.length + 1, file: rel, line: line + 1, what, src: node.getText().slice(0, 140).replace(/\s+/g, ' ') }); return plan.length }
    const pick = (id, mutated, original) => F.createParenthesizedExpression(F.createConditionalExpression(F.createCallExpression(F.createIdentifier('__m'), undefined, [F.createNumericLiteral(id)]), undefined, mutated, undefined, original))
    const paren = (n) => F.createParenthesizedExpression(n)
    const inType = (n) => ts.isTypeNode(n) || ts.isTypeAliasDeclaration(n) || ts.isInterfaceDeclaration(n) || ts.isImportDeclaration(n)
    const r = ts.transform(sf, [(c) => { const visit = (n) => {
      if (inType(n)) return n
      if (ts.isIfStatement(n)) { const a = add(n.expression, 'if → false'), b = add(n.expression, 'if → true'); return F.updateIfStatement(n, pick(a, F.createFalse(), pick(b, F.createTrue(), ts.visitNode(n.expression, visit))), ts.visitNode(n.thenStatement, visit), n.elseStatement && ts.visitNode(n.elseStatement, visit)) }
      if (ts.isConditionalExpression(n)) { const a = add(n.condition, '?: مقلوب'); return F.updateConditionalExpression(n, pick(a, F.createLogicalNot(paren(n.condition)), ts.visitNode(n.condition, visit)), n.questionToken, ts.visitNode(n.whenTrue, visit), n.colonToken, ts.visitNode(n.whenFalse, visit)) }
      if (ts.isBinaryExpression(n)) {
        const k = n.operatorToken.kind, v = () => ts.visitEachChild(n, visit, c)
        if (k === S.QuestionQuestionToken && ![S.NullKeyword].includes(n.right.kind) && !(ts.isStringLiteralLike(n.right) && n.right.text === '')) return pick(add(n, '?? → يمينها'), paren(n.right), v())
        if (SWAP.has(k) && !(k === S.PlusToken && stringish(n))) return pick(add(n, `${n.operatorToken.getText()} → ${ts.tokenToString(SWAP.get(k))}`), paren(F.createBinaryExpression(paren(n.left), SWAP.get(k), paren(n.right))), v())
        return v()
      }
      if (ts.isPrefixUnaryExpression(n) && n.operator === S.ExclamationToken && !ts.isIfStatement(n.parent)) return pick(add(n, 'حذف !'), paren(n.operand), ts.visitEachChild(n, visit, c))
      if (ts.isNumericLiteral(n) && !ts.isPropertyAssignment(n.parent) && !ts.isElementAccessExpression(n.parent) && !ts.isLiteralTypeNode(n.parent)) return pick(add(n, `${n.text} → ${Number(n.text) + 1}`), F.createNumericLiteral(Number(n.text) + 1), n)
      return ts.visitEachChild(n, visit, c)
    }; return (n) => ts.visitNode(n, visit) }])
    const depth = rel.split('/').length - 1
    writeFileSync(file, `import { __m } from '${depth ? '../'.repeat(depth) : './'}__mut.js'\n` + ts.createPrinter().printFile(r.transformed[0]))
  }
  writeFileSync(resolve(SRC, '__mut.ts'), `import { readFileSync, writeFileSync } from 'node:fs'\nlet on = 0\nlet hits = new Set<number>()\nexport const __m = (id: number) => { hits.add(id); return id === on }\nlet run = ''\nexport const begin = () => { const c = readFileSync(${JSON.stringify(CTL)}, 'utf8'); on = Number(c.split(' ')[0]) || 0; if (c !== run) { run = c; hits = new Set() } }\nexport const end = () => writeFileSync(${JSON.stringify(HITS)}, [...hits].join(','))\n`)
  // بابُ القسم: يقرأ الطفرةَ المطلوبة قبل كلّ طلب ويكتب ما مرّ به بعده
  const http = resolve(SRC, 'http.ts')
  writeFileSync(http, "import { begin, end } from './__mut.js'\n" + readFileSync(http, 'utf8').replace('export async function platform(ctx', 'export async function platform(ctx: HttpContext, handler: Handler, kind: Kind = \'super\'): Promise<unknown> { begin(); try { return await __platform(ctx, handler, kind) } finally { end() } }\nasync function __platform(ctx'))
  writeFileSync(CTL, '0'); writeFileSync(PLAN, JSON.stringify(plan)); console.log(`زُرعت ${plan.length} طفرة`)
} else {
  const { id, world, actor, L, N } = await import('./world.mjs'), { side, compare } = await import('./runner.mjs')
  const plan = JSON.parse(readFileSync(PLAN, 'utf8')), [i, n] = (arg('--shard') ?? '1/1').split('/').map(Number), wanted = arg('--ids')?.split(',').map(Number), t0 = Date.now()
  let table
  const seen = new Map(), keyOf = (m) => { const k = [m.file, m.what, m.src].join('|'); return k }
  const keyed = (list) => { const c = new Map(); return list.map((m) => { const k = keyOf(m), n = (c.get(k) ?? 0) + 1; c.set(k, n); return [`${k}#${n}`, m] }) }
  if (arg('--prior')) for (const [k, m] of keyed(JSON.parse(readFileSync(arg('--prior'), 'utf8')))) if (m.state === 'killed' && !/timeout|fetch failed/.test(m.by)) seen.set(k, m)
  const keys = new Map(keyed(plan).map(([k, m]) => [m.id, k])), file = arg('--out') ?? resolve(OUT, `mutation-${i}.json`)
  const reborn = async () => {
    writeFileSync(CTL, '0')
    for (const p of readdirSync('/proc').filter((x) => /^\d+$/.test(x))) try { if (readlinkSync(`/proc/${p}/cwd`) === resolve(POC, 'server') && readFileSync(`/proc/${p}/cmdline`, 'utf8').includes('server.ts')) process.kill(Number(p), 'SIGKILL') } catch { /* انتهت */ }
    spawnSync('bash', [resolve(POC, 'servers.sh'), 'restart-node'], { stdio: 'ignore' })
    for (let t = 0; t < 60; t++) { if (await fetch(N + '/login', { signal: AbortSignal.timeout(3000) }).then((r) => r.status < 500, () => false)) return; await new Promise((r) => setTimeout(r, 1000)) }
    throw new Error('لم يعد خادمُ Node بعد طفرةٍ عالقة')
  }
  const limit = (p) => { let t; return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('timeout: الخادم عالق')), 25000) })]).finally(() => clearTimeout(t)) }
  await world(['super', 'psales', 'admin_a'], async () => {
    const dir = resolve(import.meta.dirname, 'scenarios'), all = []
    if (process.argv.includes('--config')) all.push(...(await import('./scenarios/config/server.mjs')).ready(id)) // من profiles.mjs --run
    else for (const f of readdirSync(dir).filter((x) => x.endsWith('.mjs')).sort()) all.push(...(await import(resolve(dir, f))).default(id))
    const part = arg('--scen')?.split('|') // --scen: جولةٌ ثانيةٌ لما بقي حيًّا، على سيناريوهاتٍ كُتبت له وحدها
    const defs = all.filter((d) => !d.steps.some((s) => s.parallel) && (!part || part.some((o) => d.name.includes(o)))), cover = new Map(), laravel = new Map()
    // ١) الأساس: كلُّ سيناريو بجولةٍ مرقّمة، فتُصفَّر الإصابات بينها
    let round = 0
    const fallen = [] // لا يقتل طفرةً سيناريو لا ينجح بلا طفرة
    for (const d of defs) {
      writeFileSync(CTL, `0 ${++round}`); writeFileSync(HITS, '')
      const l = await side(L, d), m = await side(N, d), c = compare(d, structuredClone(l), m)
      if (!c.ok) { fallen.push(d); console.log('الأساس ساقط، فاستُبعد: ' + d.name + ' ' + JSON.stringify(c.diffs[0]).slice(0, 300)); continue }
      laravel.set(d, l); cover.set(d, new Set(readFileSync(HITS, 'utf8').split(',').filter(Boolean).map(Number)))
    }
    const cost = new Map(defs.map((d) => [d, d.steps.length]))
    table = []
    for (const m of plan.filter((p) => (wanted ? wanted.includes(p.id) : p.id % n === i - 1))) {
      const mine = defs.filter((d) => cover.get(d)?.has(m.id)).sort((a, b) => cost.get(a) - cost.get(b))
      const old = seen.get(keys.get(m.id))
      if (old && mine.length) { table.push({ ...m, state: 'killed', by: old.by, tried: 0, prior: true }); continue }
      let by = null, tried = 0
      writeFileSync(CTL, String(m.id))
      for (const d of mine) { tried++; const r = await limit(side(N, d)).then((x) => compare(d, structuredClone(laravel.get(d)), x), (e) => ({ ok: false, diffs: [{ what: String(e.message) }] })); if (!r.ok) { by = `${d.name} — ${r.diffs[0].what}`; if (/timeout|fetch failed/.test(by)) await reborn(); break } }
      table.push({ ...m, state: !mine.length ? 'uncovered' : by ? 'killed' : 'survived', by, tried })
      if (table.length % 25 === 0) writeFileSync(file, JSON.stringify(table, null, 1))
    }
    writeFileSync(CTL, '0'); void actor
  })
  const count = (s) => table.filter((t) => t.state === s).length
  writeFileSync(arg('--out') ?? resolve(OUT, `mutation-${i}.json`), JSON.stringify(table, null, 1))
  console.log(`طفرات=${table.length} مقتولة=${count('killed')} باقية=${count('survived')} غير مغطّاة=${count('uncovered')} ثوانٍ=${Math.round((Date.now() - t0) / 1000)}`)
}
