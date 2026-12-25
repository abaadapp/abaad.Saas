// C6 — يُجهّز طفراتِ المكتوب بيد في هذه النسخة: كلُّ شرطٍ (if، ثلاثيّة، حلقة) بأجزائه، وكلُّ حارسٍ (‎&&‎ و‎||‎)، يمرّ برقمه. تشغّله c6/mutate_all.sh وتعيد الملفّات.
import { createRequire } from 'node:module'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), DIR = resolve(POC, 'server/app/invoices'), ts = createRequire(resolve(POC, 'server/package.json'))('typescript'), K = ts.SyntaxKind
const LIST = { ...JSON.parse(readFileSync(resolve(DIR, 'generated/mutants.json'), 'utf8')) }
let n = 100000
for (const f of [...readdirSync(DIR).filter((x) => x.endsWith('.ts')), ...readdirSync(resolve(DIR, 'render')).filter((x) => x.endsWith('.ts')).map((x) => 'render/' + x)]) {
  const src = readFileSync(resolve(DIR, f), 'utf8'), tree = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true), cuts = [], done = new Set()
  const put = (x, fn, depth) => { const at = n++; LIST[at] = `hand/${f}:${tree.getLineAndCharacterOfPosition(x.getStart()).line + 1} ${x.getText().replace(/\s+/g, ' ').slice(0, 120)}`; cuts.push([x.getStart(), 1, depth, `(globalThis as any).${fn}(${at}, (`], [x.getEnd(), 0, -depth, '))']) }
  const logic = (x) => ts.isBinaryExpression(x) && (x.operatorToken.kind === K.AmpersandAmpersandToken || x.operatorToken.kind === K.BarBarToken)
  /** أجزاءُ الشرط: كلُّ طرفٍ وحده */
  const parts = (x, depth) => {
    done.add(x)
    if (ts.isParenthesizedExpression(x)) return parts(x.expression, depth + 1)
    if (ts.isPrefixUnaryExpression(x) && x.operator === K.ExclamationToken) return parts(x.operand, depth + 1)
    if (logic(x)) { parts(x.left, depth + 1); return parts(x.right, depth + 1) }
    if (x.kind !== K.TrueKeyword && x.kind !== K.FalseKeyword) put(x, '__c6mut', depth)
  }
  const visit = (x, depth) => {
    const c = ts.isIfStatement(x) || ts.isWhileStatement(x) || ts.isDoStatement(x) ? x.expression : ts.isConditionalExpression(x) || ts.isForStatement(x) ? x.condition : null
    if (c) parts(c, depth + 1)
    else if (logic(x) && !done.has(x)) { done.add(x); if (!logic(x.left)) put(x.left, '__c6val', depth + 1) } // حارسٌ في موضع قيمة: طرفُه الأيسر
    ts.forEachChild(x, (y) => visit(y, depth + 1))
  }
  visit(tree, 0)
  let out = src
  for (const [at, , , x] of cuts.sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2])) out = out.slice(0, at) + x + out.slice(at)
  writeFileSync(resolve(DIR, f), out)
}
writeFileSync(resolve(POC, 'c6/results/all-mutants.json'), JSON.stringify(LIST))
console.log(`${Object.keys(LIST).length} طفرة: المولَّد ${Object.keys(LIST).length - n + 100000}، والمكتوبُ بيد ${n - 100000}`)
