// C16 — يُجهّز طفراتِ المكتوب بيد (server/app/t11/gen/*.ts): كلُّ if وثلاثيّةٍ و&&/|| في شرطٍ يمرّ بـ‎__c16mut(رقم، …)‎. تشغّله c16/mutate.sh بـC16_HAND=1 على نسخة اختبارٍ وتعيد الملفّات.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), DIR = resolve(POC, 'server/app/t11/gen'), ts = createRequire(resolve(POC, 'server/package.json'))('typescript'), LIST = {}
let n = 0
for (const f of ['controller.ts', 'admin.ts', 'serve.ts', 'conf.ts', 'ascii.ts', 'jobs.ts', 'platform_bell.ts', 'native/ledger.ts', 'native/pdf.ts']) {
  const src = readFileSync(resolve(DIR, f), 'utf8'), tree = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true), cuts = []
  const visit = (x) => { const c = ts.isIfStatement(x) ? x.expression : ts.isConditionalExpression(x) ? x.condition : null; if (c) { const at = n++; LIST[at] = `hand/${f}:${tree.getLineAndCharacterOfPosition(c.getStart()).line + 1} ${c.getText().slice(0, 100)}`; cuts.push([c.getStart(), `(globalThis as any).__c16mut(${at}, `], [c.getEnd(), ')']) } ts.forEachChild(x, visit) }
  visit(tree)
  let out = src; for (const [at, x] of cuts.map((c, i) => [...c, i]).sort((a, b) => b[0] - a[0] || (b[1] === ')' ? 1 : 0) - (a[1] === ')' ? 1 : 0) || b[2] - a[2])) out = out.slice(0, at) + x + out.slice(at)
  writeFileSync(resolve(DIR, f), out)
}
writeFileSync(resolve(DIR, 'generated/mutants.json'), JSON.stringify(LIST)); console.log(`${n} طفرة`)
