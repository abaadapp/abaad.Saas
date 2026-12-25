// C15 — طفراتُ الشيفرة المكتوبة بيد (لا المولَّدة): كلُّ شرطٍ يُقلب، وكلُّ طرفٍ من ‎&& ||‎ يُقلب وحده، وكلُّ ‎??‎ من جهتيه، وكلُّ نداءٍ لأثره يُحذف، وكلُّ حدٍّ عدديٍّ يزيد واحدًا.
import { createRequire } from 'node:module'
export const S = { on: 0, hits: new Set(), list: [] }
globalThis.__c15 = {
  c: (i, v) => (S.hits.add(i), S.on === i ? !v : v), // شرط
  n: (i, v) => (S.hits.add(i), S.on === i ? undefined : v), // ‎??‎: القيمةُ أو البديل يغيب
  s: (i) => (S.hits.add(i), S.on === i), // نداءٌ يُحذف
  v: (i, v) => (S.hits.add(i), S.on === i ? v + 1 : v), // عدد
}
export function instrument(file, src, root) {
  const ts = createRequire(root + '/package.json')('typescript'), sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, file.endsWith('.ts') ? ts.ScriptKind.TS : ts.ScriptKind.JS), K = ts.SyntaxKind, edits = [], short = file.split('/app/').at(-1).split('/start/').at(-1)
  const id = (n, kind) => { const { line } = sf.getLineAndCharacterOfPosition(n.getStart()); S.list.push({ file: short, line: line + 1, kind, text: n.getText().replace(/\s+/g, ' ').slice(0, 110) }); return S.list.length }
  const wrap = (n, a, b) => edits.push([n.getStart(), a, 0], [n.getEnd(), b, 1])
  const cond = (n) => { while (ts.isParenthesizedExpression(n)) n = n.expression; if (ts.isBinaryExpression(n) && [K.AmpersandAmpersandToken, K.BarBarToken].includes(n.operatorToken.kind)) { cond(n.left); cond(n.right); return } wrap(n, `__c15.c(${id(n, 'شرط')},(`, '))') }
  const visit = (n) => {
    if (ts.isIfStatement(n) || ts.isWhileStatement(n)) cond(n.expression)
    else if (ts.isConditionalExpression(n)) cond(n.condition)
    else if (ts.isForStatement(n) && n.condition) void 0 // قلبُ شرط الحلقة يُديمها ولا يفيد
    else if (ts.isBinaryExpression(n) && n.operatorToken.kind === K.QuestionQuestionToken) { wrap(n.left, `__c15.n(${id(n.left, '?? يسار')},(`, '))'); wrap(n.right, `__c15.n(${id(n.right, '?? يمين')},(`, '))') }
    else if (ts.isBinaryExpression(n) && [K.AmpersandAmpersandToken, K.BarBarToken].includes(n.operatorToken.kind)) { let p = n.parent; while (ts.isParenthesizedExpression(p) || (ts.isBinaryExpression(p) && [K.AmpersandAmpersandToken, K.BarBarToken].includes(p.operatorToken.kind))) p = p.parent; const top = (ts.isIfStatement(p) || ts.isWhileStatement(p)) || (ts.isConditionalExpression(p) && n.getEnd() <= p.condition.getEnd()); if (!top && !(ts.isBinaryExpression(n.parent))) cond(n) }
    else if (ts.isExpressionStatement(n)) { const e = n.expression; if (ts.isCallExpression(e) || ts.isAwaitExpression(e) || (ts.isBinaryExpression(e) && e.operatorToken.kind === K.EqualsToken)) wrap(e, `__c15.s(${id(e, 'حذف')})||(`, ')') }
    else if (ts.isNumericLiteral(n) && Number(n.text) > 1 && !ts.isPropertyAssignment(n.parent)) wrap(n, `__c15.v(${id(n, 'عدد')},`, ')')
    ts.forEachChild(n, visit)
  }
  visit(sf); edits.sort((a, b) => a[0] - b[0] || b[2] - a[2]) // إغلاقُ ما انتهى قبل فتح ما بدأ عنده
  // عند موضعٍ واحد: الفتحُ من الأوسع إلى الأضيق كما زير، والإغلاقُ عكسه
  const at = new Map(); for (const [p, t, close] of edits) { const e = at.get(p) ?? at.set(p, { open: '', close: '' }).get(p); if (close) e.close = t + e.close; else e.open += t }
  let out = '', last = 0; for (const p of [...at.keys()].sort((a, b) => a - b)) { out += src.slice(last, p) + at.get(p).close + at.get(p).open; last = p } return out + src.slice(last)
}
