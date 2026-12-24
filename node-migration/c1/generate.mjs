// C1 — يولّد إعلانات القواعد لكلّ موضعٍ من الجرد: server/app/core/validation/generated/<متحكّم>.ts (لا تُحرَّر باليد)
//   php c1/inventory.php && C1_ENV=2 php c1/inventory.php && node c1/generate.mjs
// ما يختلف بين البيئتين يصير معاملًا: bid للمتجر، وid للصفّ، وuserId للمستخدم، وtoday لليوم (بمنطقة التطبيق)، وما سمّاه c1/contexts.php في params.
// ولا تُجمَّد قيمةٌ من بيانات الاختبار: يفشل التوليد إن (1) اختلفت قيمةٌ ولا معامل لها، أو (2) قرأت القواعد جدولًا أو مدخلًا أو حقلَ مستخدمٍ لم يُراجَع في c1/reads.php،
// أو تطابق سياقان لموضعٍ واحد بلا سببٍ مكتوب، أو (3) بقي في الناتج معرّفٌ رقميّ حرفيّ داخل قاعدة، أو نصٌّ من البذور.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), OUT = resolve(POC, 'server/app/core/validation/generated')
const A = JSON.parse(readFileSync(resolve(POC, 'c1/rules.json'), 'utf8')).sites, B2 = JSON.parse(readFileSync(resolve(POC, 'c1/results/rules-env2.json'), 'utf8')).sites
const J = (s) => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r') + "'"
const key = (k) => (/^[A-Za-z_]\w*$/.test(k) ? k : J(k))
const refused = [], refuse = (why) => { refused.push(`${where}: ${why}`); return 'undefined' }
let params, where, own // own: [[الاسم، النوع، قيمته في البيئة 1، وفي 2]…] من contexts.php
const TYPE = { id: 'Id', 'id?': 'Id | null', number: 'number | string', string: 'string', strings: 'string[]' }
const eq = (x, y) => String(x) === String(y)
/** قيمةٌ في البيئتين ⇒ تعبير TypeScript */
const value = (a, b) => {
  for (const [name, kind, v1, v2] of own) if (kind !== 'strings' && eq(a, v1) && eq(b, v2)) { params.set(name, TYPE[kind]); return `p.${name}` }
  if (JSON.stringify(a) === JSON.stringify(b)) return /^[1-9]\d*$/.test(String(a)) ? refuse(`معرّفٌ حرفيّ ${a}`) : typeof a === 'string' ? J(a) : JSON.stringify(a)
  if (Number(a) === 1 && Number(b) === 2) { params.set('bid', 'Id'); return 'p.bid' }
  if (Number(a) === 990001 && Number(b) === 990003) { params.set('id', 'Id'); return 'p.id' }
  return refuse(`${JSON.stringify(a)} / ${JSON.stringify(b)}`)
}
const quoted = (s) => (/^(?:not_)?in:"/.test(s) ? [...s.slice(s.indexOf(':') + 1).matchAll(/"((?:[^"]|"")*)"(?:,|$)/g)].map((m) => m[1].replaceAll('""', '"')) : null)
const string = (a, b) => {
  if (a === b) return /^(unique|exists):/.test(a) && /"[1-9]\d*"/.test(a) ? refuse(`معرّفٌ حرفيّ ${a}`) : J(a)
  // قائمةٌ فيها ما يأتي من جدولٍ أو صفّ
  const [la, lb] = [quoted(a), quoted(b)]
  if (la && lb) for (const [name, kind, v1, v2] of own) {
    const [x, y] = [v1, v2].map((v) => [v].flat().map(String)), at = la.findIndex((_, k) => x.every((v, q) => la[k + q] === v))
    if (!x.length || at < 0 || JSON.stringify(la.toSpliced(at, x.length, ...y)) !== JSON.stringify(lb)) continue
    params.set(name, TYPE[kind]); used.add('Rule')
    const spread = kind === 'strings' ? `...p.${name}` : `p.${name}`
    return `Rule.${a.startsWith('not_') ? 'notIn' : 'in'}(${la.length === x.length && kind === 'strings' ? `p.${name}` : `[${[...la.slice(0, at).map(J), spread, ...la.slice(at + x.length).map(J)].join(', ')}]`})`
  }
  const tick = (s) => s.replace(/[`\\]|\$\{/g, '\\$&')
  let t = tick(a), check = a
  // الأطول أوّلًا، والرقمُ لا يُستبدل داخل رقمٍ أطول
  const swap = (v1, v2, name, type) => {
    if (check === b) return
    const re = new RegExp(`(?<![\\d.])${String(v1).replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}(?![\\d]|\\.\\d)`, 'g')
    if (!re.test(check)) return
    const next = check.replace(re, () => String(v2))
    params.set(name, type); t = t.replace(re, () => `\${p.${name}}`); check = next
  }
  for (const [name, kind, v1, v2] of [...own].sort((x, y) => String(y[2]).length - String(x[2]).length)) if (kind !== 'strings') swap(v1, v2, name, TYPE[kind])
  if (check !== b && check.includes('business_id,"1"') && b.includes('business_id,"2"')) { t = t.replaceAll('business_id,"1"', 'business_id,"${p.bid}"'); check = check.replaceAll('business_id,"1"', 'business_id,"2"'); params.set('bid', 'Id') }
  if (check !== b && check.includes('"990001"')) { t = t.replaceAll('"990001"', '"${p.id}"'); check = check.replaceAll('"990001"', '"990003"'); params.set('id', 'Id') }
  for (const [u1, u2] of USERS) if (check !== b && /^unique:users/.test(a) && a.includes(`"${u1}"`) && b.includes(`"${u2}"`)) { t = t.replaceAll(`"${u1}"`, '"${p.userId}"'); check = check.replaceAll(`"${u1}"`, `"${u2}"`); params.set('userId', 'Id') }
  // ما يُحسب من اليوم: السنة الحاليّة، أو اليوم ± أيّامًا
  if (check !== b && check.includes('2026') && check.replaceAll('2026', '2028') === b && !/\d{4}-/.test(b)) { params.set('today', 'string'); return '`' + t.replaceAll('2026', '${p.today.slice(0, 4)}') + '`' }
  const da = /^([a-z_]+:)(\d{4}-\d\d-\d\d)$/.exec(check), dbb = /^([a-z_]+:)(\d{4}-\d\d-\d\d)$/.exec(b)
  if (da && dbb) { const n = (Date.parse(da[2]) - Date.parse('2026-12-23')) / 864e5; if (n === (Date.parse(dbb[2]) - Date.parse('2028-03-04')) / 864e5) { params.set('today', 'string'); used.add('addDays'); return `\`${da[1]}\${addDays(p.today, ${n})}\`` } }
  return check === b ? '`' + t + '`' : refuse(`${a} / ${b}`)
}
/** [المستخدم في البيئة 1، وفي 2]: صاحبُ المتجر، ومديرُ المنصّة */
const USERS = [[3, 15], [1, 990009]]
/** مواضعُ أكثرُ قواعدها إعدادات: دالّةٌ مكتوبة يدًا، والسياقات عيّناتٌ لفحصها */
const HAND = { 'Support\\Store\\WebCheckout@validated#1': ['checkout_rules', 'webCheckoutRules'] }
const CL = { 'App\\Support\\Boutiques::refuseNewLink': (x, y) => ['refuseNewLink', x.businessId, y.businessId, x.kept, y.kept], 'App\\Support\\Customers::phoneRule': (x, y) => ['customerPhone', x.businessId, y.businessId, x.exceptId, y.exceptId] }
let used
const node = (a, b, attr) => {
  if (a === null) return 'null'
  if (typeof a === 'string') return string(a, b)
  if (Array.isArray(a)) return `[${a.map((x, i) => node(x, b[i], attr)).join(', ')}]`
  if (a.db) { used.add('DbRule'); return `DbRule.raw(${string(a.db, b.db)}, [${a.using.map((u, i) => wheres(u, b.using[i])).join(', ')}])` }
  if ('when' in a) { used.add('Rule'); return `Rule.when(${a.when}, ${node(a.rules, b.rules, attr)}${a.else.length ? `, ${node(a.else, b.else, attr)}` : ''})` }
  if (a.closure) {
    if (a.closure === '{inline}') { const n = attr === 'attachment' ? 'automationImage' : 'automationButtonUrl'; used.add(n); return n }
    if (a.closure.endsWith('ProductController::boutiqueRule')) { used.add('archivedBoutique'); params.set('bid', 'Id'); return `archivedBoutique(p.bid, ${value(a.vars.keep, b.vars.keep)})` }
    const [n, x, y, k, m] = CL[a.closure](a.vars, b.vars); used.add(n); return `${n}(${value(x, y)}, ${value(k, m)})`
  }
  const c = a.class.split('\\').pop()
  used.add(c)
  if (c === 'Password') return `Password.min(${a.props.min})${a.props.max ? `.max(${a.props.max})` : ''}${['mixedCase', 'letters', 'numbers', 'symbols'].filter((k) => a.props[k]).map((k) => `.${k}()`).join('')}`
  return `new ${c}()`
}
const wheres = (a, b) => `[${a.map((w, i) => `{ t: '${w.t}', ${w.c ? `c: ${J(w.c)}, ` : ''}${w.o ? `o: ${J(w.o)}, ` : ''}${'v' in w ? `v: ${value(w.v, b[i].v)}, ` : ''}${w.w ? `w: ${wheres(w.w, b[i].w)}, ` : ''}b: '${w.b}' }`).join(', ')}]`
const texts = (m, n) => {
  if (!m) return null
  const line = (l) => m[l].map(([k, v], i) => `${key(k)}: ${typeof v === 'string' ? string(v, n[l][i][1]) : JSON.stringify(v)}`).join(', ')
  const [ar, en] = [line('ar'), line('en')]
  return ar === en ? `both({ ${ar} })` : `{\n    ar: { ${ar} },\n    en: { ${en} },\n  }`
}
const files = new Map()
const safe = (n) => (/^(delete|import|export|new|switch|default|return|function|class|in|do|if|for|void|with|try|catch|throw|var|let|const|case|enum|static|yield|await|package|public|private)$/.test(n) ? `${n}Rules` : n)
const slug = (id) => id.split('@')[0].replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/\\/g, '_').toLowerCase()
A.forEach((s, i) => {
  const f = slug(s.id), [method, n] = s.id.split('@')[1].split('#'), name = (method || 'main') + (n === '1' ? '' : n)
  if (!files.has(f)) files.set(f, { used: new Set(), out: [], ids: [] })
  const file = files.get(f)
  where = s.id
  for (const x of s.sets) for (const [k, l] of Object.entries(x.reads ?? {})) for (const v of l) if (!s.reviewed?.[`${k}:${v}`]) refuse(`تقرأ ${k}:${v} ولم تُراجَع في c1/reads.php`)
  const twins = new Map()
  for (const x of s.sets) { const k = JSON.stringify([x.rules, x.messages, x.attributes]); if (twins.has(k) && !s.reviewed?.same) refuse(`السياقان ${twins.get(k)} و${x.context} متطابقان: أأثّر الثاني أصلًا؟`); twins.set(k, x.context) }
  const hand = HAND[s.id]
  if (hand) { (file.hand ??= []).push(`/** ${s.id} — ${s.at} (مكتوبةٌ يدًا: أكثرُها إعدادات) */\nexport { ${hand[1]} as ${safe(name)} } from '../${hand[0]}.js'\n`); file.ids.push([s.id, safe(name)]); return }
  used = file.used; params = new Map()
  const bodies = s.sets.map((x, j) => {
    where = `${s.id} [${x.context}]`
    const y = B2[i].sets[j]
    own = Object.entries(x.params ?? {}).map(([k, v]) => [k, v.kind, v.v, y.params[k].v])
    for (const [k, , v1, v2] of own) if (JSON.stringify(v1) === JSON.stringify(v2)) refuse(`المعامل ${k} واحدٌ في البيئتين فلا يُرى أثرُه`)
    const rules = `{\n${x.rules.map(([k, r], q) => `    ${key(k)}: ${node(r, y.rules[q][1], k)},`).join('\n')}\n  }`
    for (const [k] of x.rules) if (/^\d+$/.test(k)) throw new Error(`مفتاح عدديّ ${where} ${k}`)
    const m = texts(x.messages, y.messages), a = texts(x.attributes, y.attributes)
    for (const [k] of own) if (!params.has(k)) refuse(`المعامل ${k} لا يظهر في القواعد`)
    if (m?.startsWith('both') || a?.startsWith('both')) used.add('both')
    return `{\n  rules: ${rules},${m ? `\n  messages: ${m},` : ''}${a ? `\n  attributes: ${a},` : ''}\n}`
  })
  const P = [...params].sort(([x], [y]) => (x < y ? -1 : 1)), ctx = s.sets.length > 1 ? s.sets.map((x) => J(x.context)).join(' | ') : null
  const sig = P.length || ctx ? `p: { ${[...(ctx ? [`context: ${ctx}`] : []), ...P.map(([x, t]) => `${x}: ${t}`)].join('; ')} }` : ''
  // ما يقرؤه المصدر من متغيّراتٍ ودوالّ: تذكيرٌ للناقل بما قد يتبدّل وقت التشغيل ولم تلتقطه البيئتان
  const free = [...new Set((s.source.match(/\$(?!this->bid|fail|q\b|value|attribute|v\b)\w+(?:->\w+)?|\bconfig\([^)]*\)|\b(?:self|static|[A-Z]\w+)::[a-z]\w*(?=\()/g) ?? []).filter((x) => !/^Rule::|^\$request->validate/.test(x)))]
  file.out.push(`/** ${s.id} — ${s.at}${free.length ? `\n * في المصدر: ${free.join('، ')}` : ''} */\nexport const ${safe(name)} = (${sig}): RuleSet => ${ctx ? `{\n  switch (p.context) {\n${s.sets.map((x, j) => `    case ${J(x.context)}: return ${bodies[j].replace(/\n/g, '\n    ')}`).join('\n')}\n  }\n}` : `(${bodies[0]})`}\n`)
  file.ids.push([s.id, safe(name)])
})
const RULE = ['DbRule', 'Rule'], APP = ['SafeLink', 'PrinterAddress', 'PlatformEmailDomain', 'refuseNewLink', 'archivedBoutique', 'customerPhone', 'automationButtonUrl', 'automationImage']
const seeded = /99000\d|C1 |C1CODE|C1SKU|c1-|\.test\b/
for (const [f, { out }] of files) for (const x of out) if (seeded.test(x.slice(x.indexOf('export')))) { where = f; refuse(`في الناتج نصٌّ من البذور: ${seeded.exec(x.slice(x.indexOf('export')))[0]}`) }
if (refused.length) { console.log(`لم يُولَّد شيء — ${refused.length} قيمةً بلا معامل:\n  ${refused.join('\n  ').slice(0, 6000)}`); process.exit(1) }
mkdirSync(OUT, { recursive: true })
for (const f of readdirSync(OUT)) rmSync(resolve(OUT, f))
for (const [f, { used: u, out, hand = [] }] of files) {
  const imp = []
  const from = (list, path) => { const l = list.filter((x) => u.has(x)); if (l.length) imp.push(`import { ${l.join(', ')} } from '${path}'`) }
  from(APP, '../app_rules.js'); from(['RealAttachment'], '../attachment.js'); if (u.has('Password')) imp.push(`import { Password } from '../password.js'`); from(RULE, '../rule.js')
  const id = out.some((x) => /: Id\b/.test(x))
  const kit = [...(u.has('addDays') ? ['addDays'] : []), ...(u.has('both') ? ['both'] : []), ...(id ? ['type Id'] : []), 'type RuleSet']
  if (out.length) imp.push(`import { ${kit.join(', ')} } from '../rule_set.js'`)
  writeFileSync(resolve(OUT, `${f}.ts`), `/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */\n${imp.join('\n')}\n\n${[...hand, ...out].join('\n')}`)
}
writeFileSync(resolve(OUT, 'index.ts'), `/* مولَّد من c1/generate.mjs — معرّف الموضع في الجرد ⇒ [الملفّ، الدالّة] */\nexport const SITES: Record<string, [() => Promise<any>, string]> = {\n${[...files].flatMap(([f, { ids }]) => ids.map(([id, n]) => `  ${J(id)}: [() => import('./${f}.js'), ${J(n)}],`)).join('\n')}\n}\n`)
execFileSync('npx', ['prettier', '--write', '--log-level', 'warn', 'app/core/validation/generated', 'app/core/validation/lang_data.ts'], { cwd: resolve(POC, 'server'), stdio: 'inherit' })
console.log(`generated: ${A.length} موضعًا في ${files.size} ملفًّا`)
