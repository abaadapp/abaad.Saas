// C1 — يولّد إعلانات القواعد لكلّ موضعٍ من الجرد: server/app/core/validation/generated/<متحكّم>.ts (لا تُحرَّر باليد)
//   php c1/inventory.php && C1_ENV=2 php c1/inventory.php && node c1/generate.mjs
// ما يختلف بين متجر 1 (صفّ 990001) ومتجر 2 (صفّ 990003) يصير معاملًا: bid للمتجر وid للصفّ وuserId للمستخدم وtoday لليوم (بمنطقة التطبيق)؛ وما لا يُفسَّر بها يبقى في DYNAMIC ليكتبه الناقل من المصدر.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), OUT = resolve(POC, 'server/app/core/validation/generated')
const A = JSON.parse(readFileSync(resolve(POC, 'c1/rules.json'), 'utf8')).sites, B2 = JSON.parse(readFileSync(resolve(POC, 'c1/results/rules-env2.json'), 'utf8')).sites
const J = (s) => "'" + s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r') + "'"
const key = (k) => (/^[A-Za-z_]\w*$/.test(k) ? k : J(k))
const dynamic = []
let params, where
/** قيمةٌ في البيئتين ⇒ تعبير TypeScript */
const value = (a, b) => {
  if (JSON.stringify(a) === JSON.stringify(b)) return typeof a === 'string' ? J(a) : JSON.stringify(a)
  if (Number(a) === 1 && Number(b) === 2) { params.add('bid'); return 'p.bid' }
  if (Number(a) === 990001 && Number(b) === 990003) { params.add('id'); return 'p.id' }
  dynamic.push(`${where}: ${JSON.stringify(a)} / ${JSON.stringify(b)}`); return `/* DYNAMIC: ${JSON.stringify(b)} في متجر 2 */ ${JSON.stringify(a)}`
}
const string = (a, b) => {
  if (a === b) return J(a)
  const tick = (s) => s.replace(/[`\\]|\$\{/g, '\\$&')
  let t = tick(a), check = a
  if (check.includes('business_id,"1"') && b.includes('business_id,"2"')) { t = t.replaceAll('business_id,"1"', 'business_id,"${p.bid}"'); check = check.replaceAll('business_id,"1"', 'business_id,"2"'); params.add('bid') }
  if (check !== b && check.includes('"990001"')) { t = t.replaceAll('"990001"', '"${p.id}"'); check = check.replaceAll('"990001"', '"990003"'); params.add('id') }
  if (check !== b && /^unique:users/.test(a)) { t = t.replaceAll('"3"', '"${p.userId}"'); check = check.replaceAll('"3"', '"15"'); params.add('userId') }
  // ما يُحسب من اليوم: السنة الحاليّة، أو اليوم ± أيّامًا
  if (check !== b && check.includes('2026') && check.replaceAll('2026', '2028') === b && !/\d{4}-/.test(b)) { params.add('today'); return '`' + t.replaceAll('2026', '${p.today.slice(0, 4)}') + '`' }
  const da = /^([a-z_]+:)(\d{4}-\d\d-\d\d)$/.exec(check), dbb = /^([a-z_]+:)(\d{4}-\d\d-\d\d)$/.exec(b)
  if (da && dbb) { const n = (Date.parse(da[2]) - Date.parse('2026-12-23')) / 864e5; if (n === (Date.parse(dbb[2]) - Date.parse('2028-03-04')) / 864e5) { params.add('today'); used.add('addDays'); return `\`${da[1]}\${addDays(p.today, ${n})}\`` } }
  if (check === b) return '`' + t + '`'
  dynamic.push(`${where}: ${a} / ${b}`); return `/* DYNAMIC: ${b.replaceAll('*/', '* /')} في متجر 2 */ ${J(a)}`
}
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
    if (a.closure.endsWith('ProductController::boutiqueRule')) { used.add('archivedBoutique'); params.add('bid'); return `archivedBoutique(p.bid, ${value(a.vars.keep, b.vars.keep)})` }
    const [n, x, y, k, m] = CL[a.closure](a.vars, b.vars); used.add(n); return `${n}(${value(x, y)}, ${value(k, m)})`
  }
  const c = a.class.split('\\').pop()
  used.add(c)
  if (c === 'Password') return `Password.min(${a.props.min})${a.props.max ? `.max(${a.props.max})` : ''}${['mixedCase', 'letters', 'numbers', 'symbols'].filter((k) => a.props[k]).map((k) => `.${k}()`).join('')}`
  return `new ${c}()`
}
const wheres = (a, b) => `[${a.map((w, i) => `{ t: '${w.t}', ${w.c ? `c: ${J(w.c)}, ` : ''}${w.o ? `o: ${J(w.o)}, ` : ''}${'v' in w ? `v: ${value(w.v, b[i].v)}, ` : ''}${w.w ? `w: ${wheres(w.w, b[i].w)}, ` : ''}b: '${w.b}' }`).join(', ')}]`
const texts = (m) => { if (!m) return null; const o = (l) => `{ ${m[l].map(([k, v]) => `${key(k)}: ${typeof v === 'string' ? J(v) : JSON.stringify(v)}`).join(', ')} }`; return JSON.stringify(m.ar) === JSON.stringify(m.en) ? `both(${o('ar')})` : `{\n    ar: ${o('ar')},\n    en: ${o('en')},\n  }` }
const files = new Map()
const safe = (n) => (/^(delete|import|export|new|switch|default|return|function|class|in|do|if|for|void|with|try|catch|throw|var|let|const|case|enum|static|yield|await|package|public|private)$/.test(n) ? `${n}Rules` : n)
const slug = (id) => id.split('@')[0].replace(/([a-z0-9])([A-Z])/g, '$1_$2').replace(/\\/g, '_').toLowerCase()
A.forEach((s, i) => {
  const f = slug(s.id), [method, n] = s.id.split('@')[1].split('#'), name = (method || 'main') + (n === '1' ? '' : n)
  if (!files.has(f)) files.set(f, { used: new Set(), out: [], ids: [] })
  const file = files.get(f)
  used = file.used; params = new Set()
  const bodies = s.sets.map((x, j) => {
    where = `${s.id} [${x.context}]`
    const y = B2[i].sets[j]
    const rules = `{\n${x.rules.map(([k, r], q) => `    ${key(k)}: ${node(r, y.rules[q][1], k)},`).join('\n')}\n  }`
    for (const [k] of x.rules) if (/^\d+$/.test(k)) throw new Error(`مفتاح عدديّ ${where} ${k}`)
    const m = texts(x.messages), a = texts(x.attributes)
    if (m?.startsWith('both') || a?.startsWith('both')) used.add('both')
    return `{\n  rules: ${rules},${m ? `\n  messages: ${m},` : ''}${a ? `\n  attributes: ${a},` : ''}\n}`
  })
  const P = [...params].sort(), ctx = s.sets.length > 1 ? s.sets.map((x) => J(x.context)).join(' | ') : null
  const sig = P.length || ctx ? `p: { ${[...(ctx ? [`context: ${ctx}`] : []), ...P.map((x) => `${x}: ${x === 'today' ? 'string' : 'Id'}`)].join('; ')} }` : ''
  // ما يقرؤه المصدر من متغيّراتٍ ودوالّ: تذكيرٌ للناقل بما قد يتبدّل وقت التشغيل ولم تلتقطه البيئتان
  const free = [...new Set((s.source.match(/\$(?!this->bid|fail|q\b|value|attribute|v\b)\w+(?:->\w+)?|\bconfig\([^)]*\)|\b(?:self|static|[A-Z]\w+)::[a-z]\w*(?=\()/g) ?? []).filter((x) => !/^Rule::|^\$request->validate/.test(x)))]
  file.out.push(`/** ${s.id} — ${s.at}${free.length ? `\n * في المصدر: ${free.join('، ')}` : ''} */\nexport const ${safe(name)} = (${sig}): RuleSet => ${ctx ? `{\n  switch (p.context) {\n${s.sets.map((x, j) => `    case ${J(x.context)}: return ${bodies[j].replace(/\n/g, '\n    ')}`).join('\n')}\n  }\n}` : `(${bodies[0]})`}\n`)
  file.ids.push([s.id, safe(name)])
})
mkdirSync(OUT, { recursive: true })
for (const f of readdirSync(OUT)) rmSync(resolve(OUT, f))
const RULE = ['DbRule', 'Rule'], APP = ['SafeLink', 'PrinterAddress', 'PlatformEmailDomain', 'refuseNewLink', 'archivedBoutique', 'customerPhone', 'automationButtonUrl', 'automationImage']
for (const [f, { used: u, out }] of files) {
  const imp = []
  const from = (list, path) => { const l = list.filter((x) => u.has(x)); if (l.length) imp.push(`import { ${l.join(', ')} } from '${path}'`) }
  from(APP, '../app_rules.js'); if (u.has('Password')) imp.push(`import { Password } from '../password.js'`); from(RULE, '../rule.js')
  const id = out.some((x) => /: Id\b/.test(x))
  const kit = [...(u.has('addDays') ? ['addDays'] : []), ...(u.has('both') ? ['both'] : []), ...(id ? ['type Id'] : []), 'type RuleSet']
  imp.push(`import { ${kit.join(', ')} } from '../rule_set.js'`)
  writeFileSync(resolve(OUT, `${f}.ts`), `/* مولَّد من c1/generate.mjs — لا يُحرَّر باليد */\n${imp.join('\n')}\n\n${out.join('\n')}`)
}
writeFileSync(resolve(OUT, 'index.ts'), `/* مولَّد من c1/generate.mjs — معرّف الموضع في الجرد ⇒ [الملفّ، الدالّة] */\nexport const SITES: Record<string, [() => Promise<any>, string]> = {\n${[...files].flatMap(([f, { ids }]) => ids.map(([id, n]) => `  ${J(id)}: [() => import('./${f}.js'), ${J(n)}],`)).join('\n')}\n}\n`)
execFileSync('npx', ['prettier', '--write', '--log-level', 'warn', 'app/core/validation/generated', 'app/core/validation/lang_data.ts'], { cwd: resolve(POC, 'server'), stdio: 'inherit' })
console.log(`generated: ${A.length} موضعًا في ${files.size} ملفًّا، ${dynamic.length} قيمة DYNAMIC`)
for (const d of dynamic) console.log('  ' + d.slice(0, 200))
