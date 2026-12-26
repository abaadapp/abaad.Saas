// C4 — طفراتُ الخدمات: كلُّ معاملٍ وشرطٍ ونفيٍ وثابتٍ منطقيّ في شجرة صياغة الوحدات النقيّة، على نواتج Laravel المحفوظة (services.mjs --replay).
import { spawn } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { OUT, POC } from './lib.mjs'
const ts = createRequire(resolve(POC, 'server/package.json'))('typescript'), SRC = resolve(POC, 'server/app/settings')
const FLIP = { '===': '!==', '!==': '===', '<': '<=', '<=': '<', '>': '>=', '>=': '>', '&&': '||', '||': '&&', '??': null }
const list = []
for (const file of ['permissions.ts', 'business.ts', 'account.ts', 'human.ts', 'till_health.ts']) {
  const code = readFileSync(resolve(SRC, file), 'utf8'), tree = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true)
  const add = (a, b, to) => { const { line } = tree.getLineAndCharacterOfPosition(a); list.push({ id: `${file} «${code.slice(a, b).slice(0, 50)}»⇒«${to.slice(0, 40)}» @${code.split('\n')[line].trim().slice(0, 80)} #${a - tree.getPositionOfLineAndCharacter(line, 0)}`, file, code: code.slice(0, a) + to + code.slice(b) }) }
  const walk = (n) => {
    if (ts.isTypeNode(n) || ts.isImportDeclaration(n) || ts.isTypeAliasDeclaration(n)) return
    if (ts.isBinaryExpression(n) && FLIP[n.operatorToken.getText()]) add(n.operatorToken.getStart(), n.operatorToken.getEnd(), FLIP[n.operatorToken.getText()])
    if (ts.isPrefixUnaryExpression(n) && n.operator === ts.SyntaxKind.ExclamationToken) add(n.getStart(), n.operand.getStart(), '')
    if (ts.isConditionalExpression(n)) add(n.condition.getStart(), n.condition.getEnd(), `!(${n.condition.getText()})`)
    if (ts.isIfStatement(n)) add(n.expression.getStart(), n.expression.getEnd(), 'false')
    if (n.kind === ts.SyntaxKind.TrueKeyword) add(n.getStart(), n.getEnd(), 'false')
    if (n.kind === ts.SyntaxKind.FalseKeyword) add(n.getStart(), n.getEnd(), 'true')
    n.forEachChild(walk)
  }
  walk(tree)
}
const known = existsSync(resolve(POC, 'c4/equivalent-mutants.json')) ? JSON.parse(readFileSync(resolve(POC, 'c4/equivalent-mutants.json'), 'utf8')) : {}
// نسخةٌ بجوار الأصل كي تصحّ استيراداتُها النسبيّة
const dir = (w) => resolve(SRC, '..', `c4mut_${w}`)
const test = (w) => new Promise((ok) => { const p = spawn('node', ['c4/services.mjs', '--replay'], { cwd: POC, stdio: 'ignore', env: { ...process.env, C4_SRC: dir(w) } }); const t = setTimeout(() => p.kill('SIGKILL'), 60000); p.on('exit', (c) => { clearTimeout(t); ok(c) }) })
const killed = [], survived = []; let next = 0
const worker = async (w) => {
  rmSync(dir(w), { recursive: true, force: true }); cpSync(SRC, dir(w), { recursive: true })
  if ((await test(w)) !== 0) throw new Error('النسخة السليمة لا تنجح')
  for (let i = next++; i < list.length; i = next++) { const m = list[i]; writeFileSync(resolve(dir(w), m.file), m.code); (await test(w)) === 0 ? survived.push(m.id) : killed.push(m.id); writeFileSync(resolve(dir(w), m.file), readFileSync(resolve(SRC, m.file))) }
}
mkdirSync(OUT, { recursive: true })
try { await Promise.all([0, 1, 2, 3].map(worker)) } finally { for (const w of [0, 1, 2, 3]) rmSync(dir(w), { recursive: true, force: true }) }
const open = survived.filter((s) => !known[s]); writeFileSync(resolve(OUT, 'mutants-services.json'), JSON.stringify({ killed: killed.length, survived }, null, 1))
for (const s of survived) console.log(known[s] ? `  = نجت، مكافئة: ${s} — ${known[s]}` : `  ✗ نجت: ${s}`)
console.log(`${open.length ? 'FAIL' : 'PASS'}  [c4] طفرات الخدمات — ${list.length}: قُتلت ${killed.length}، مكافئة ${survived.length - open.length}، ناجية ${open.length}`)
process.exit(open.length ? 1 : 0)
