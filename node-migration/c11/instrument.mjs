// C11 — نسخةٌ من server/app/purchases فيها كلُّ الطفرات معًا، ساكنةً: كلُّ موضعٍ ‎`M(n) ? المطفَّر : الأصل`‎، وتُختار الطفرةُ بترويسة الطلب ‎x-c11-mutant‎.
// فلا يُعاد تشغيل الخادم لكلّ طفرة، ويُعرف أيُّ سيناريو يمرّ بأيّ موضع. تُكتب في نسخة الاختبار وحدها ويعيدها mutate.mjs كما كانت.
import { createRequire } from 'node:module'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), ts = createRequire(resolve(POC, 'server/package.json'))('typescript')
const SKIP = /(^|\/)(constants|views|plain_sheet_parts|stale_export|tables)\.ts$/
const WRITERS = /^(x\.insert|x\.update|Invoices\.update|update)$/
const S = ts.SyntaxKind
const FLIP = { [S.PlusToken]: '-', [S.MinusToken]: '+', [S.AsteriskToken]: '/', [S.SlashToken]: '*', [S.LessThanToken]: '<=', [S.GreaterThanToken]: '>=', [S.LessThanEqualsToken]: '<', [S.GreaterThanEqualsToken]: '>', [S.EqualsEqualsEqualsToken]: '!==', [S.ExclamationEqualsEqualsToken]: '===', [S.AmpersandAmpersandToken]: '||', [S.BarBarToken]: '&&' }
const PRELUDE = `;{ const g = globalThis as any; g.HITS ??= new Set<number>(); g.ON ??= 0; g.M ??= (n: number) => { g.HITS.add(n); return g.ON === n } }\n`
/** الملفّاتُ وحدها، بلا باب المسارات: المواضعُ والشيفرةُ المطفَّرة. ‎`writers`‎: نداءاتُ الكتابة التي تُفحص أعمدتُها، و‎`prelude`‎ رأسُ كلّ ملفّ (c13/flip.mjs) */
export function flip(dir, files, { writers = WRITERS, prelude = PRELUDE } = {}) {
  const sites = [null], out = {}
  for (const file of files) {
    const text = readFileSync(resolve(dir, file), 'utf8'), src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
    const site = (node, kind, to) => sites.push({ file, line: src.getLineAndCharacterOfPosition(node.getStart()).line + 1, kind, text: text.slice(node.getStart(), node.end).replace(/\s+/g, ' ').slice(0, 110), to }) - 1
    const isText = (n) => ts.isStringLiteralLike(n) || ts.isTemplateExpression(n) || (ts.isBinaryExpression(n) && n.operatorToken.kind === S.PlusToken && (isText(n.left) || isText(n.right)))
    const emit = (node) => {
      if (ts.isTypeNode(node) || ts.isInterfaceDeclaration(node) || ts.isTypeAliasDeclaration(node) || ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return text.slice(node.getFullStart(), node.end)
      let at = node.getFullStart(), body = ''
      const kids = []; ts.forEachChild(node, (c) => void kids.push(c)); kids.sort((a, b) => a.pos - b.pos)
      for (const c of kids) { if (c.pos < at) continue; body += text.slice(at, c.getFullStart()) + emit(c); at = c.end }
      body += text.slice(at, node.end)
      return wrap(node, body)
    }
    const alt = (node, kind, mutated, body) => { const lead = body.match(/^(?:\s|\/\*[^]*?\*\/|\/\/[^\n]*\n)*/)[0]; return `${lead}(globalThis.M(${site(node, kind, mutated.slice(0, 60))}) ? ${mutated} : ${body.slice(lead.length)})` }
    const guarded = (node, body) => { const lead = body.match(/^(?:\s|\/\*[^]*?\*\/|\/\/[^\n]*\n)*/)[0]; const a = site(node, 'شرط', 'true'), b = site(node, 'شرط', 'false'); return `${lead}(globalThis.M(${a}) ? true : globalThis.M(${b}) ? false : ${body.slice(lead.length)})` }
    const wrap = (node, body) => {
      const p = node.parent
      if (p && ((ts.isIfStatement(p) && p.expression === node) || (ts.isConditionalExpression(p) && p.condition === node) || (ts.isWhileStatement(p) && false))) return guarded(node, body)
      if (ts.isBinaryExpression(node) && FLIP[node.operatorToken.kind] && !isText(node)) {
        const op = node.operatorToken.kind, orig = text.slice(node.getStart(), node.end), l = text.slice(node.left.getStart(), node.left.end), r = text.slice(node.right.getStart(), node.right.end)
        if (/^(typeof|null$|undefined$)/.test(l) || r === 'undefined') return body
        return alt(node, 'عامل', `(${l} ${FLIP[op]} ${r})`, body) + (orig ? '' : '')
      }
      if (ts.isPropertyAssignment(node) && ts.isObjectLiteralExpression(p) && ts.isCallExpression(p.parent) && writers.test(p.parent.expression.getText()) && p.parent.arguments.indexOf(p) >= 1 && node.initializer.kind !== S.NullKeyword && p !== p.parent.arguments[3])
        return `${text.slice(node.getFullStart(), node.name.end)}: globalThis.M(${site(node, 'عمود', 'null')}) ? null :${body.slice(body.indexOf(':') + 1)}`
      if (ts.isExpressionStatement(node) && (ts.isAwaitExpression(node.expression) || ts.isCallExpression(node.expression))) {
        const lead = body.match(/^(?:\s|\/\*[^]*?\*\/|\/\/[^\n]*\n)*/)[0]
        return `${lead}{ globalThis.M(${site(node, 'نداء', 'يُحذف')}) ? undefined : (${body.slice(lead.length).replace(/;$/, '')}) }`
      }
      // نصُّ SQL: عزلُ المتجر يُبدَّل في النصّ نفسه
      if ((ts.isStringLiteralLike(node) || [S.TemplateHead, S.TemplateMiddle, S.TemplateTail].includes(node.kind)) && body.includes('business_id = $1')) {
        const pick = `globalThis.M(${site(node, 'عزل', '$1 is not null')}) ? '$1::bigint is not null' : 'business_id = $1'`, quoted = /^\s*['"]/.test(body)
        return quoted ? body.replace(/(['"])([^]*)business_id = \$1([^]*)\1/, (m, k, a, b) => `(${k}${a}${k} + (${pick}) + ${k}${b}${k})`) : body.replace('business_id = $1', () => `\${${pick}}`)
      }
      return body
    }
    const code = emit(src)
    // الوحداتُ تُقيَّم قبل من يستوردها: التعريفُ في رأس كلٍّ منها
    out[file] = prelude + code
  }
  return { sites, out }
}
export function instrument(dir) {
  const { sites, out } = flip(dir, readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.ts') && !SKIP.test(f)).sort())
  for (const [f, code] of Object.entries(out)) writeFileSync(resolve(dir, f), code)
  // الاختيارُ والتتبّع في باب المسارات
  const http = resolve(dir, 'http.ts'), src = readFileSync(http, 'utf8')
  writeFileSync(http, `let RUN = ''\n` + src.replace('async (ctx: HttpContext): Promise<unknown> => {', `async (ctx: HttpContext): Promise<unknown> => {
    const g = globalThis as any
    if (ctx.request.header('x-c11-hits')) return ctx.response.send(JSON.stringify([...g.HITS]))
    g.ON = Number(ctx.request.header('x-c11-mutant') ?? 0)
    const run = ctx.request.header('x-c11-run') ?? ''
    if (run !== RUN) { g.HITS.clear(); RUN = run }
`))
  return sites
}
