// C9 — كلُّ if وثلاثيّةٍ في ملفٍّ تُلفّ برقمها: globalThis.__c9(رقم، شرط). يعيد الشيفرةَ الجديدة ويزيد أسماءها على القائمة
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { POC } from './world.mjs'
const ts = createRequire(resolve(POC, 'server/package.json'))('typescript')
/** في الخادم يحلّ محلَّها ما يضعه routes_c9.ts؛ وفي أمرٍ بعمليّةٍ منفصلة (c9/fulfil.mjs) رقمُ الطفرة من البيئة، وما بلغه يُكتب عند خروجه */
const CHILD = "(globalThis as any).__c9 ??= (() => { const h = new Set<number>(), p = process as any, m = Number(p.env.C9_MUT ?? -1); if (p.env.C9_HITS) p.on('exit', () => p.getBuiltinModule('node:fs').appendFileSync(p.env.C9_HITS, [...h].join(' ') + ' ')); return (i: number, x: any) => { h.add(i); return i === m ? !x : x } })();"
export function instrument(f, src, LIST) {
  const tree = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true), cuts = []
  const visit = (n) => { const c = ts.isIfStatement(n) ? n.expression : ts.isConditionalExpression(n) ? n.condition : null; if (c) { const at = LIST.push(`${f}:${tree.getLineAndCharacterOfPosition(c.getStart()).line + 1} ${c.getText().slice(0, 90)}`) - 1; cuts.push([c.getStart(), `(globalThis as any).__c9(${at}, `], [c.getEnd(), ')']) } ts.forEachChild(n, visit) }
  visit(tree)
  let out = src; for (const [at, x] of cuts.map((c, i) => [...c, i]).sort((a, b) => b[0] - a[0] || (b[1] === ')' ? 1 : 0) - (a[1] === ')' ? 1 : 0) || b[2] - a[2])) out = out.slice(0, at) + x + out.slice(at)
  return CHILD + out
}
