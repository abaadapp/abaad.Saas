// C1 — الطفرات: نسخةٌ محرَّفة من المحرّك تُشغَّل على المتّجهات المحفوظة ونواتج Laravel لها؛ كلّ طفرةٍ يجب أن تُكشف.
//   node c1/mutate.mjs [rules|sets|validator.ts|arr.ts|…]…   (يحتاج تشغيلًا سابقًا لـparity وparity --sets وprims)
// أربعة مولِّدات: كلّ قاعدةٍ ثابتة true/false، كلّ بديل رسالةٍ محذوف، كلّ عنصرٍ محذوف من قوائم القواعد، وكلّ معاملٍ وشرطٍ وثابتٍ منطقيّ في شجرة الصياغة.
import { spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { POC, V } from './lib/codec.mjs'
const tsc = createRequire(resolve(POC, 'server/package.json'))('typescript')
const { RULES, REPLACERS } = await V('validator.ts')
const SRC = resolve(POC, 'server/app/core/validation'), OUT = resolve(POC, 'c1/results/mutants')
const FILES = { 'checkout_rules.ts': 'genv gen', 'validator.ts': 'api sets parity', 'arr.ts': 'prims sets parity http', 'database.ts': 'sets parity', 'app_rules.ts': 'api parity sets', 'password.ts': 'api sets parity', 'rule.ts': 'rules api sets', 'multipart.ts': 'mp hunit', 'custom_rules.ts': 'prims country', 'normalise.ts': 'prims api http', 'strings.ts': 'prims sets', 'pcre.ts': 'prims sets', 'php.ts': 'prims api sets', 'timelib.ts': 'prims sets', 'translator.ts': 'api sets parity http', 'files.ts': 'api hunit sets parity http', 'http.ts': 'hunit http', 'mime.ts': 'mime att', 'attachment.ts': 'att parity' }
const listOnly = process.argv.includes('--list'), again = process.argv.includes('--again') // --again: ما نجا في التشغيل السابق وحده
const want = process.argv.slice(2).filter((x) => !x.startsWith('--')), on = (k) => !want.length || want.includes(k)
const RUN = {
  att: ['c1/attachment.mjs', '--cached'],
  genv: ['c1/generated_env2.mjs'], gen: ['c1/parity.mjs', '--cached', '--generated', '--first'], mp: ['c1/multipart.mjs', '--replay', '--first'], country: ['c1/prims.mjs', '--cached', '--first'], sets: ['c1/parity.mjs', '--sets', '--cached', '--first'], parity: ['c1/parity.mjs', '--cached', '--first'], prims: ['c1/prims.mjs', '--cached', '--first'], mime: ['c1/mime.mjs', '--cached'], http: ['c1/http.mjs', '--replay'], rules: ['c1/rule_unit.mjs', '--replay'], api: ['c1/api_unit.mjs'], hunit: ['c1/http_unit.mjs', '--replay'],
}
// أسماءُ الأوّليّات التي تمرّ بكلّ ملفّ
const PRIMS = {"php.ts": "csv snake studly ucfirst upper lower trim mblen strlen is fstr is_numeric toint int loose same cmp bignum jsonv jsond jsone parsestr", "timelib.ts": "strtotime carbon date cff dates2 cff2 cff3 dfmt", "strings.ts": "url email email_rfc", "pcre.ts": "preg", "custom_rules.ts": "scheme safelink printer platmail waphone custphone", "normalise.ts": "strtrim norm ascii parsestr", "arr.ts": "forget aget dget dset"}
const known = existsSync(resolve(POC, 'c1/equivalent-mutants.json')) ? JSON.parse(readFileSync(resolve(POC, 'c1/equivalent-mutants.json'), 'utf8')) : {}
const list = [], seen = new Map() // المعرّف نصُّ السطر وعموده؛ والمكرَّر يُرقَّم
if (on('rules')) {
  for (const r of Object.keys(RULES)) for (const v of ['true', 'false']) if (RULES[r].toString().replace(/\s/g, '') !== `()=>${v}`) list.push({ id: `rule ${r} ⇒ ${v}`, args: ['--rule', `${r}=${v}`], suites: ['sets', 'parity'] })
  for (const r of Object.keys(REPLACERS)) list.push({ id: `replacer ${r} ⇒ ∅`, args: ['--no-replacer', r], suites: ['sets', 'parity'] })
}
if (on('sets')) {
  const code = readFileSync(resolve(SRC, 'validator.ts'), 'utf8')
  for (const name of ['FILE_RULES', 'IMPLICIT', 'DEPENDENT', 'EXCLUDE', 'SIZE', 'NUMERIC']) {
    const at = code.indexOf(`const ${name} = `), end = code.indexOf('\n', at), line = code.slice(at, end)
    for (const m of line.matchAll(/(?<=[ '(])[A-Z][A-Za-z]+(?=[ '])/g)) list.push({ id: `validator.ts ${name} − ${m[0]}`, file: 'validator.ts', edit: () => code.slice(0, at) + line.slice(0, m.index) + 'Nope' + line.slice(m.index + m[0].length) + code.slice(end), suites: ['sets', 'parity'] })
  }
}
const FLIP = { '===': '!==', '!==': '===', '<': '<=', '<=': '<', '>': '>=', '>=': '>', '&&': '||', '||': '&&' }
for (const [file, suites] of Object.entries(FILES)) {
  if (!on(file) || !existsSync(resolve(SRC, file))) continue
  const code = readFileSync(resolve(SRC, file), 'utf8'), tree = tsc.createSourceFile(file, code, tsc.ScriptTarget.Latest, true)
  const add = (node, from, to, rep) => { const { line } = tree.getLineAndCharacterOfPosition(from); const src = code.split('\n')[line].trim(); list.push({ id: `${file} «${code.slice(from, to).slice(0, 40)}»⇒«${rep.slice(0, 40)}» @${src.slice(0, 90)}#${from - tree.getPositionOfLineAndCharacter(line, 0)}`, line: line + 1, file, edit: () => code.slice(0, from) + rep + code.slice(to), suites: suites.split(' ') }) }
  const walk = (n) => {
    if (tsc.isTypeNode(n) || tsc.isInterfaceDeclaration(n) || tsc.isTypeAliasDeclaration(n) || tsc.isImportDeclaration(n)) return
    if (tsc.isThrowStatement(n) && /new Error\(/.test(n.getText())) return // أخطاء «غير منقول» ليست سلوكًا يُقابَل
    if (tsc.isBinaryExpression(n)) { const o = n.operatorToken; const r = FLIP[o.getText()]; if (r) add(n, o.getStart(), o.getEnd(), r) }
    if (tsc.isPrefixUnaryExpression(n) && n.operator === tsc.SyntaxKind.ExclamationToken) add(n, n.getStart(), n.operand.getStart(), '')
    if (tsc.isConditionalExpression(n)) add(n, n.condition.getStart(), n.condition.getEnd(), `!(${n.condition.getText()})`)
    if (tsc.isIfStatement(n)) add(n, n.expression.getStart(), n.expression.getEnd(), 'false')
    if (n.kind === tsc.SyntaxKind.TrueKeyword) add(n, n.getStart(), n.getEnd(), 'false')
    if (n.kind === tsc.SyntaxKind.FalseKeyword) add(n, n.getStart(), n.getEnd(), 'true')
    n.forEachChild(walk)
  }
  walk(tree)
}
for (const m of list) { const k = (seen.get(m.id) ?? 0) + 1; seen.set(m.id, k); if (k > 1) m.id += ` ~${k}` }
const log = resolve(POC, 'c1/results/mutants.json'), past = existsSync(log) ? JSON.parse(readFileSync(log, 'utf8')) : {}
if (again) { const left = new Set(Object.values(past).flatMap((x) => x.survived)); list.splice(0, list.length, ...list.filter((m) => left.has(m.id))) }
console.log(`mutants to run: ${list.length}`)
if (listOnly) { const n = {}; for (const m of list) n[m.file ?? 'rules'] = (n[m.file ?? 'rules'] ?? 0) + 1; console.log(n); process.exit(0) }
mkdirSync(OUT, { recursive: true })
for (const d of readdirSync(resolve(SRC, '..'))) if (d.startsWith('mut_')) rmSync(resolve(SRC, '..', d), { recursive: true })
const exec = (args, env) => new Promise((ok) => {
  const p = spawn('node', args, { cwd: POC, env: { ...process.env, ...env }, stdio: 'ignore', detached: true })
  const t = setTimeout(() => { try { process.kill(-p.pid, 'SIGKILL') } catch { /* انتهى */ } ok('timeout') }, 25000)
  p.on('exit', (c) => { clearTimeout(t); ok(c) })
})
// المحرّك السليم ينجح في كلّ فحصٍ قبل الطفرات وبعدها، وإلّا كان «القتل» من البيئة لا من الطفرة
const baseline = async (when) => {
  for (const s of new Set(list.flatMap((m) => m.suites))) if ((await exec(RUN[s], { C1_DIR: 'validation', ...(s === 'country' ? { META_WHATSAPP_COUNTRY_CODE: '971' } : {}) })) !== 0) { console.log(`الفحص ${s} يفشل بلا طفرة (${when}) — النتيجة باطلة`); process.exit(2) }
}
await baseline('قبل')
const survived = [], equivalent = []
let next = 0, killed = 0
const t0 = Date.now(), jobs = Number(process.env.C1_JOBS ?? 4)
await Promise.all(Array.from({ length: jobs }, async (_, w) => {
  const dir = resolve(SRC, '..', `mut_${w}`)
  cpSync(SRC, dir, { recursive: true })
  while (next < list.length) {
    const m = list[next++]
    if (m.file) writeFileSync(resolve(dir, m.file), m.edit())
    let dead = false
    for (const s of m.suites) { if (!existsSync(resolve(POC, RUN[s][0]))) continue; if ((await exec([...RUN[s], ...(s === 'prims' ? (PRIMS[m.file]?.split(' ') ?? []) : []), ...(m.args ?? [])], { C1_DIR: m.file ? `mut_${w}` : 'validation', ...(s === 'country' ? { META_WHATSAPP_COUNTRY_CODE: '971' } : {}) })) !== 0) { dead = true; break } }
    if (m.file) cpSync(resolve(SRC, m.file), resolve(dir, m.file))
    if (dead) killed++
    else if (known[m.id]) equivalent.push(m)
    else { survived.push(m); console.log(`SURVIVED ${m.line ?? ''} ${m.id}`) }
  }
  rmSync(dir, { recursive: true })
}))
await baseline('بعد')
console.log(`mutants: ${list.length} — killed ${killed}, equivalent ${equivalent.length}, survived ${survived.length} (${((Date.now() - t0) / 1000).toFixed(0)}s)`)
// حصيلةٌ لكلّ ملفّ، يُحدَّث منها ما شُغّل
const names = (l) => new Set(l.map((m) => m.id)), [alive, same] = [names(survived), names(equivalent)]
for (const f of new Set(list.map((m) => m.file ?? 'rules'))) {
  const mine = list.filter((m) => (m.file ?? 'rules') === f), s = mine.filter((m) => alive.has(m.id)).map((m) => m.id), e = mine.filter((m) => same.has(m.id)).map((m) => m.id)
  past[f] = again ? { ...past[f], equivalent: [...past[f].equivalent, ...e], survived: s } : { total: mine.length, equivalent: e, survived: s }
}
writeFileSync(log, JSON.stringify(past, null, 1))
console.log(Object.entries(past).map(([f, x]) => `${f}: ${x.total} · قُتل ${x.total - x.equivalent.length - x.survived.length} · مكافئ ${x.equivalent.length} · نجا ${x.survived.length}`).join('\n'))
process.exit(survived.length ? 1 : 0)
