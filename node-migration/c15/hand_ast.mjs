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
  // خانةٌ في جدول ثوابت: عمودُها وموضعُها، فيُبدأ بالفحص الذي يقرؤها
  const cell = (n) => (ts.isNumericLiteral(n) && ts.isArrayLiteralExpression(n.parent) && ts.isPropertyAssignment(n.parent.parent) ? { cell: `${n.parent.parent.name.getText()} ${n.parent.elements.indexOf(n)}` } : {})
  // الاسمُ يدلّ على موضعٍ واحد: القصيرُ (رقمٌ أو null) يُكتب معه ما هو فيه، ولا يُعذر غيرُه بعذره
  const flat = (n) => n.getText().replace(/\s+/g, ' '), say = (n) => { const t = flat(n); let p = n.parent; if (t.length > 5) return t.slice(0, 110); while (p.parent && flat(p).length < t.length + 4) p = p.parent; return `${t} في ${flat(p).slice(0, 100)}` }
  const id = (n, kind) => { const { line } = sf.getLineAndCharacterOfPosition(n.getStart()); S.list.push({ file: short, line: line + 1, kind, text: say(n), ...cell(n) }); return S.list.length }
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
/** أسماءٌ لا تتكرّر: ما تشابه نصُّه في ملفٍّ واحدٍ يُرقَّم، فعذرُ موضعٍ لا يعذر أخاه */
export function names(list) {
  const seen = new Map()
  return list.map((m) => { const k = `${m.file.replace(/\.[jt]s$/, '')} ${m.kind}: ${m.text}`, n = (seen.get(k) ?? 0) + 1; seen.set(k, n); return n > 1 ? `${k} (${n})` : k })
}
/** الحكم: قُتل، أو مكافئٌ مسمًّى بسببه في hand-equivalent.json، أو سقط. وعذرٌ لا موضعَ له أو لطفرةٍ قُتلت يُسقط أيضًا */
export function verdict(title, list, done, eq, all = true) {
  const nm = names(list), n = { k: 0, e: 0, l: 0, u: 0 }, per = {}, used = new Set(), mine = new Set(list.map((m) => m.file.replace(/\.[jt]s$/, '')))
  for (const d of done.sort((a, b) => a.id - b.id)) {
    const m = list[d.id - 1], name = nm[d.id - 1], z = (per[m.file] ??= [0, 0, 0]); z[2]++
    if (d.by) { n.k++; z[0]++ } else if (eq[name]) { n.e++; z[1]++; used.add(name) } else { d.tried ? n.l++ : n.u++; console.log(`${d.tried ? '✗ حيّ' : '✗ غيرُ مبلوغ'} #${d.id} سطر ${m.line} · ${name} (${d.tried})`) }
  }
  const idle = all ? Object.keys(eq).filter((k) => mine.has(k.split(' ')[0]) && !used.has(k)) : []; for (const k of idle) console.log('✗ عذرٌ بلا طفرةٍ حيّة: ' + k)
  console.log(Object.entries(per).map(([k, [a, b, c]]) => `${k} ${a}+${b}/${c}`).join(' · ')); const bad = n.l + n.u + idle.length + (all && done.length !== list.length ? 1 : 0)
  console.log(`${title} ${bad ? 'FAIL' : 'PASS'} ${done.length}/${list.length} طفرة: قُتل ${n.k} · مكافئٌ بسببه ${n.e} · حيّ ${n.l} · غيرُ مبلوغ ${n.u}`); return bad ? 1 : 0
}
