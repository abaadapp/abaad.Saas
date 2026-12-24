// C5 — الطفرات: كلُّ شرطٍ وحدٍّ وعمليّةِ حسابٍ وتقريبٍ وكتابةٍ وقيدِ SQL (المتجر، الفرع، القفل، المحذوف) في app/pos يُفسَد وحدَه، ويجب أن يرى سيناريو واحدٌ على الأقلّ فرقًا.
// الطفراتُ كلُّها في بناءٍ واحدٍ من نسخة الاختبار (‎$m(رقم) ? الفاسد : الأصل‎) ويختارها ‎/__mut/رقم‎، فلا إعادةَ تشغيلٍ لكلّ واحدة.
//   node c5/mutate.mjs build                      يكتب النسخةَ المفخَّخة فوق server/app/pos في نسخة الاختبار وحدها، وقائمتَها في c5/results/mutants.json
//   node c5/mutate.mjs cover [--shard 1/3]        أيُّ سيناريو يمرّ بأيّ طفرة (وكلُّها بلا طفرةٍ مطابقة)
//   node c5/mutate.mjs report [--left]           الحصيلةُ من كلّ الأجزاء والمتّجهات
//   node c5/mutate.mjs kill  [--shard 1/3] [--group 24] [--files a,b] [--ids 1,2]
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
// ‎C5_MUT=crm‎: ‎server/app/crm‎ بعالَم C12 وسيناريوهات crm.mjs؛ وإلّا فالصندوق
const CRM = process.env.C5_MUT === 'crm', W = await import(CRM ? '../c12/world.mjs' : './world.mjs')
const { N, POC, world } = W, // ‎W.id‎ لا نسخةٌ منه: البذرةُ تعيد إسناده
  limit = W.limit ?? {}, OUT = CRM ? resolve(POC, 'c5/results/crm') : W.OUT, PRE = CRM ? 'crm/' : ''
if (CRM) mkdirSync(OUT, { recursive: true })
const [mode] = process.argv.slice(2), opt = (f, d) => { const i = process.argv.indexOf(f); return i > 0 ? process.argv[i + 1] : d }
const [part, of] = opt('--shard', '1/1').split('/').map(Number), LIST = resolve(OUT, 'mutants.json'), DIR = resolve(POC, 'server/app', CRM ? 'crm' : 'pos')

const SQL = [
  [/ for update( of \w+)?/g, () => ''], [/((?:\w+\.)?(?:business_id|branch_id|customer_id|order_id|user_id|pos_device_id|shop_id)) = \$(\d+)/g, (m) => `$${m[2]}::bigint is not null`],
  [/(?:\w+\.)?deleted_at is null/g, () => 'true'], [/(?:\w+\.)?is_held = (?:true|false)/g, () => 'true'], [/(?:\w+\.)?(?:active|status) = (?:true|'[^']*')/g, () => 'true'],
  [/((?:\w+\.)?(?:status|channel|kind|type)) = \$(\d+)/g, (m) => `$${m[2]}::text is not null`], [/ desc\b/g, () => ' asc'],
]
const EDGE = { '<': '<=', '<=': '<', '>': '>=', '>=': '>' }, FLIP = { '===': '!==', '!==': '===' }, MATH = { '+': '-', '-': '+', '*': '/', '/': '*' }
function build() {
  const ts = createRequire(resolve(POC, 'server/package.json'))('typescript'), K = ts.SyntaxKind, list = []
  const files = readdirSync(DIR, { recursive: true }).map(String).filter((f) => f.endsWith('.ts') && !/constants\.ts|xxh128\.ts/.test(f)).sort()
  for (const file of files) {
    const path = resolve(DIR, file), text = readFileSync(path, 'utf8')
    if (text.includes('function $m(')) throw new Error('مفخَّخةٌ من قبل: أعد مزامنة المصدر أوّلًا — ' + file)
    const label = PRE + file, src = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true)
    const raw = (n) => text.slice(n.getStart(src), n.end)
    const add = (n, kind, to) => { list.push({ id: list.length + 1, file: label, line: src.getLineAndCharacterOfPosition(n.getStart(src)).line + 1, kind, code: raw(n).replace(/\s+/g, ' ').slice(0, 160), to: String(to).replace(/\s+/g, ' ').slice(0, 90) }); return list.length }
    const cond = (n, inner) => `$m(${add(n, 'cond', 'false')}) ? false : $m(${add(n, 'cond', 'true')}) ? true : (${inner})`
    const inside = (n) => { for (let p = n.parent; p; p = p.parent) if (ts.isFunctionLike(p)) return true; return false }
    const kids = (n) => { let out = '', at = n.getStart(src); ts.forEachChild(n, (c) => { const s = c.getStart(src); if (s < at) return; out += text.slice(at, s) + emit(c); at = c.end }); return out + text.slice(at, n.end) }
    function emit(n) {
      if (ts.isTypeNode(n) || ts.isInterfaceDeclaration(n) || ts.isTypeAliasDeclaration(n) || ts.isImportDeclaration(n)) return raw(n)
      if (!inside(n)) return kids(n)
      if (ts.isIfStatement(n)) return `if (${cond(n.expression, emit(n.expression))}) { ${emit(n.thenStatement)} }${n.elseStatement ? ` else ${emit(n.elseStatement)}` : ''}`
      if (ts.isConditionalExpression(n)) return `((${cond(n.condition, emit(n.condition))}) ? ${emit(n.whenTrue)} : ${emit(n.whenFalse)})`
      if (ts.isExpressionStatement(n) && ts.isAwaitExpression(n.expression)) return `{ if (!$m(${add(n, 'drop', '')})) { ${kids(n)} } }`
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && /^(r3|round3|round|roundTo)$/.test(n.expression.text)) return `($m(${add(n, 'round', raw(n.arguments[0]))}) ? (${raw(n.arguments[0])}) : ${kids(n)})`
      if (ts.isBinaryExpression(n)) {
        const op = n.operatorToken.getText(src), a = raw(n.left), b = raw(n.right), same = () => `(${emit(n.left)}) ${op} (${emit(n.right)})`
        if (op === '&&' || op === '||' || op === '??') return `($m(${add(n, 'left', a)}) ? (${a}) : $m(${add(n, 'right', b)}) ? (${b}) : ${same()})`
        const sole = ts.isIfStatement(n.parent) || (ts.isConditionalExpression(n.parent) && n.parent.condition === n)
        const to = EDGE[op] ?? (sole ? null : FLIP[op]) ?? (op === '+' && /['`"]/.test(a + b) ? null : MATH[op])
        if (to) return `($m(${add(n, 'op', `${op} ⇒ ${to}`)}) ? ((${a}) ${to} (${b})) : (${same()}))`
      }
      if ((ts.isStringLiteral(n) || ts.isTemplateLiteral(n)) && /\b(select|update|insert|delete|where)\b/.test(raw(n)) && !ts.isPropertyAssignment(n.parent)) {
        const body = raw(n); let out = kids(n)
        for (const [re, to] of SQL) for (const m of body.matchAll(re)) { const now = to(m); out = `$m(${add(n, 'sql', `${m[0].trim()} ⇒ ${now || '∅'}`)}) ? ${body.slice(0, m.index) + now + body.slice(m.index + m[0].length)} : ${out}` }
        return out.startsWith('$m') ? `(${out})` : out
      }
      return kids(n)
    }
    writeFileSync(path, text.slice(0, src.getStart(src)) + kids(src) + `\nfunction $m(n: number): boolean { const g = ((globalThis as any).__mut ??= { set: new Set(), hit: new Set() }); g.hit.add(n); return g.set.has(n) }\n`)
  }
  const routes = resolve(POC, 'server/start/routes_c5.ts'), r = readFileSync(routes, 'utf8')
  if (!r.includes('__mut')) writeFileSync(routes, r + `\nimport mutRouter from '@adonisjs/core/services/router'\nmutRouter.get('/__mut/:n', ({ params }: any) => { const g = ((globalThis as any).__mut ??= { set: new Set(), hit: new Set() }); const hit = [...g.hit]; g.hit.clear(); g.set = new Set(String(params.n).split(',').map(Number)); return hit })\n`)
  writeFileSync(LIST, JSON.stringify(list)); const by = {}; for (const m of list) by[m.file] = (by[m.file] ?? 0) + 1
  console.log(`${list.length} طفرة`, JSON.stringify(by))
}

const crmIds = async () => { W.id.crm_users ??= Object.fromEntries((await W.q('select id, email from users')).map((u) => [u.email.split('@')[0], u.id])); W.id.crm_doc ??= (await W.q('select max(id) as id from signup_request_documents where signup_request_id = $1', [W.id.sr_issued ?? 0]))[0].id }
const set = async (n) => (await fetch(`${N}/__mut/${[n].flat().join(',')}`, { signal: AbortSignal.timeout(5000) })).json()
const restart = () => { const r = spawnSync('bash', [resolve(POC, 'c5/node-up.sh')], { cwd: POC, encoding: 'utf8' }); if (r.stdout.includes('node 000')) throw new Error(r.stdout) }
async function defs() {
  if (CRM) { await crmIds(); return (await import('./scenarios/crm.mjs')).default(W.id) }
  const all = (await import('./scenarios/index.mjs')).default(W.id), pages = (await import('./scenarios/pages.mjs')).default(W.id)
  const WHO = ['admin_a', 'cashier_a', 'c5_fin@till1', 'c5_b2@till2', /* cashier_a@tillb: تهدم Laravel جلستَه (T4C) فتختلف كلُّ صفحةٍ بلا طفرة */ 'c5_set@tilloff', 'admin_g', 'support:admin_a']
  for (const path of pages) for (const locale of ['ar', 'en']) all.push({ name: `page/${locale}${path}`, as: 'admin_a', steps: WHO.map((as) => ({ method: 'GET', path, as, xhr: locale === 'en' })), before: locale === 'en' ? "update users set locale = 'en'" : undefined })
  return all.filter((d) => !d.outcomes) // سباقٌ له مآلان صحيحان لا يُثبت قتلًا
}
/** بعد تعديلٍ في المصدر تتبدّل الأرقام: ‎carry <قديم/mutants.json> <قديم/killed…>‎ ينقل ما قُتل في ملفٍّ لم يتغيّر، بنصّ الطفرة وترتيبها فيه */
function carry() {
  const [oldList, ...results] = process.argv.slice(3), same = opt('--same', '').split(','), files = results.filter((f) => f.endsWith('.json')), old = JSON.parse(readFileSync(oldList, 'utf8')), done = Object.assign({}, ...files.map((f) => JSON.parse(readFileSync(f, 'utf8'))))
  const keyed = (list) => { const seen = {}; return new Map(list.map((m) => { const k = `${m.file}|${m.kind}|${m.code}|${m.to}`; seen[k] = (seen[k] ?? 0) + 1; return [`${k}#${seen[k]}`, m.id] })) }
  const now = keyed(JSON.parse(readFileSync(LIST, 'utf8'))), out = {}
  for (const [k, was] of keyed(old)) if (same.includes(k.split('|')[0]) && done[was] && done[was] !== 'غير مغطّاة' && now.has(k)) out[now.get(k)] = done[was]
  writeFileSync(resolve(OUT, 'killed.carried.json'), JSON.stringify(out)); console.log('نُقل ' + Object.keys(out).length); process.exit(0)
}
/** ما قُتل من كلّ الأجزاء والمتّجهات، والباقي إمّا مشروحٌ في mutants-equivalent.json (بنصّ الطفرة لا برقمها) وإمّا يُعَدّ */
function report() {
  const list = JSON.parse(readFileSync(LIST, 'utf8')), done = {}
  for (const f of readdirSync(OUT).filter((f) => /^killed\.(\w+)\.json$/.test(f))) for (const [k, v] of Object.entries(JSON.parse(readFileSync(resolve(OUT, f), 'utf8')))) if (!done[k] || done[k] === 'غير مغطّاة') done[k] = v
  const file = resolve(import.meta.dirname, 'mutants-equivalent.json'), why = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  const key = (m) => `${m.file} | ${m.kind} | ${m.code} ⇒ ${m.to}`, by = {}, left = []
  for (const m of list) {
    const state = done[m.id] && done[m.id] !== 'غير مغطّاة' ? 'قُتل' : why[key(m)] ? 'مشروح' : done[m.id] === 'غير مغطّاة' ? 'غير مغطّاة' : m.id in done ? 'حيّة' : 'لم تُجرَّب'
    ;(by[m.file] ??= {})[state] = (by[m.file][state] ?? 0) + 1; (by['الكلّ'] ??= {})[state] = (by['الكلّ'][state] ?? 0) + 1
    if (!['قُتل', 'مشروح'].includes(state)) left.push({ ...m, state })
  }
  for (const [f, s] of Object.entries(by)) console.log(`  ${f}: ${Object.entries(s).map(([k, v]) => `${k} ${v}`).join('، ')}`)
  writeFileSync(resolve(OUT, 'survivors.json'), JSON.stringify(left, null, 1))
  if (process.argv.includes('--left')) for (const m of left.filter((m) => !opt('--files') || opt('--files').split(',').some((f) => m.file.includes(f)))) console.log(`${m.id} ${m.file}:${m.line} [${m.kind}] ${m.code} ⇒ ${m.to}  (${m.state})`)
  console.log(`${left.length ? 'FAIL' : 'PASS'}  [c5] الطفرات — ${list.length}، بلا قاتلٍ ولا شرح ${left.length}`)
  process.exit(left.length ? 1 : 0)
}
async function main() {
  const runner = await import(CRM ? '../c12/runner.mjs' : './runner.mjs'), { side } = runner
  // «آخرُ ظهور» في صفحةٍ يسبقها طلبٌ من صندوقٍ في السيناريو نفسه يعبر الثانية وحدَه: ليس قتلًا
  const judge = (d, l, n) => { const r = CRM ? runner.compare(d, structuredClone(l), n) : runner.judge(d, l, n); if (d.guestSession) { r.diffs = r.diffs.filter((x) => x.what !== 'الجلسة'); r.ok = !r.diffs.length } if (r.ok || !d.name.startsWith('page/')) return r; const diffs = r.diffs.filter((x) => !/\.lastSeen$/.test(x.what)); return { ...r, diffs, ok: !diffs.length } }
  const { actorsOf } = CRM ? { actorsOf: () => ['super', 'psales', 'admin_a'] } : await import('./scenarios/index.mjs'), { L } = W
  limit.node = 9000
  if (mode === 'cover') return world(actorsOf(await defs()), async () => {
    const out = {}, bad = [], mine = (await defs()).filter((d) => !opt('--only') || opt('--only').split(',').some((w) => d.name.startsWith(w))).filter((_, i) => i % of === part - 1)
    for (const d of mine) { const l = await side(L, d); await set(0); const r = judge(d, l, await side(N, d)); out[d.name] = await set(0); if (!r.ok) bad.push(d.name + ' (' + r.diffs[0]?.what + ')') }
    writeFileSync(resolve(OUT, `cover.${part}.json`), JSON.stringify(out)); console.log(`[c5] التغطية: ${mine.length} سيناريو، مختلفٌ بلا طفرة: ${bad.join('، ') || 'لا شيء'}`)
  })
  const list = JSON.parse(readFileSync(LIST, 'utf8')), cover = Object.assign({}, ...readdirSync(OUT).filter((f) => /^cover\.\d+\.json$/.test(f)).map((f) => JSON.parse(readFileSync(resolve(OUT, f), 'utf8'))))
  const files = opt('--files')?.split(','), ids = opt('--ids')?.split(',').map(Number), until = Date.now() + Number(opt('--seconds', 3000)) * 1000
  const names = Object.keys(cover).sort((a, b) => cover[a].length - cover[b].length), by = new Map(list.map((m) => [m.id, []]))
  for (const n of names) for (const m of cover[n]) by.get(m)?.push(n)
  const store = resolve(OUT, `killed.${part}.json`), done = existsSync(store) && !process.argv.includes('--fresh') ? JSON.parse(readFileSync(store, 'utf8')) : {}
  // ما قتلته المتّجهات أو نُقل من تشغيلٍ سابق لا يُعاد
  const before = Object.assign({}, ...['killed.vectors.json', 'killed.carried.json'].map((f) => resolve(OUT, f)).filter(existsSync).map((f) => JSON.parse(readFileSync(f, 'utf8'))))
  // --unexplained: ما شُرح في mutants-equivalent.json جُرّب من قبلُ على كلّ سيناريو يبلغه، فلا يُعاد
  const told = process.argv.includes('--unexplained') ? JSON.parse(readFileSync(resolve(import.meta.dirname, 'mutants-equivalent.json'), 'utf8')) : {}
  const want = list.filter((m) => !told[`${m.file} | ${m.kind} | ${m.code} ⇒ ${m.to}`] && (ids ? ids.includes(m.id) : m.id % of === part - 1 && !done[m.id] && !before[m.id]) && (!files || files.some((f) => m.file.includes(f)))), plan = new Map()
  for (const m of want) {
    const c = by.get(m.id); if (!c.length) { done[m.id] = 'غير مغطّاة'; continue }
    for (const n of c) plan.set(n, [...(plan.get(n) ?? []), m.id])
  }
  const only = opt('--names')?.split(','), order = names.filter((n) => plan.has(n) && (!only || only.some((w) => n.startsWith(w)))), killed = new Map()
  await world(actorsOf(await defs()), async () => {
    const real = new Map((await defs()).map((d) => [d.name, d]))
    for (const name of order) {
      if (Date.now() > until) break
      const alive = plan.get(name).filter((m) => !killed.has(m)); if (!alive.length) continue
      const d = real.get(name); if (!d) continue
      let l = await side(L, d), at = Date.now(); const found = []
      /** فرقٌ مع هذه المجموعة؟ نصُّه أو null. وما فيه تزامنٌ يُطلب منه الفرقُ مرّتين: مآلُه يتبدّل وحدَه */
      const probe = async (group) => {
        for (let k = d.steps.some((s) => s.parallel) ? 2 : 1; k; k--) {
          if (Date.now() - at > 40000) { l = await side(L, d); at = Date.now() }
          try { await set(group); const r = judge(d, l, await side(N, d)); if (r.ok) return null; if (k === 1) return r.diffs[0].what }
          catch (e) { if (/timeout|fetch|aborted/i.test(String(e))) restart(); return 'انقطع ' + String(e.message).slice(0, 60) }
        }
      }
      // المجموعةُ التي تمرّ كلُّها لا يقتلها هذا السيناريو؛ وما يفرّق يُشطر حتى تنفرد القاتلة. (طفرةٌ تحجب أخرى تُبقيها حيّةً لا مقتولة)
      const hunt = async (group) => {
        if (Date.now() > until || !group.length) return
        const why = await probe(group)
        if (why === null) return
        if (group.length === 1) return void found.push([group[0], `${name}: ${why}`.slice(0, 160)])
        const half = Math.ceil(group.length / 2)
        await hunt(group.slice(0, half)); await hunt(group.slice(half))
      }
      // الموضعُ الواحد لا يُفسَد بوجهين معًا: المتجاورةُ أرقامُها تتوزّع على المجموعات
      const size = Number(opt('--group', 24)), groups = Array.from({ length: Math.max(Math.ceil(alive.length / size), Math.min(4, alive.length)) }, () => [])
      alive.sort((a, b) => a - b).forEach((m, i) => groups[i % groups.length].push(m))
      for (const g of groups) await hunt(g)
      if (!found.length) continue
      await set(0); const clean = judge(d, await side(L, d), await side(N, d)) // قتلٌ لا يُحسب إن كان السيناريو نفسُه لا يمرّ بلا طفرة
      if (clean.ok) { for (const [m, why] of found) { killed.set(m, why); done[m] = why } writeFileSync(store, JSON.stringify(done, null, 1)) } else console.log('! أُهمل: ' + name)
    }
  })
  const over = Date.now() > until
  for (const m of want) if (killed.has(m.id)) done[m.id] = killed.get(m.id); else if (!done[m.id] && !over) done[m.id] = null
  writeFileSync(store, JSON.stringify(done, null, 1))
  const left = want.filter((m) => !killed.has(m.id))
  console.log(`[c5] الطفرات ${part}/${of}: ${want.length}، قُتل ${killed.size}، بقي ${left.length}${over ? ' (انتهى الوقتُ قبل تمامها)' : ''}`)
  if (ids || files) for (const m of left) console.log(`  حيّة ${m.id} ${m.file}:${m.line} [${m.kind}] ${m.code} ⇒ ${m.to}${done[m.id] ? ' — ' + done[m.id] : ''}`)
}
mode === 'build' ? (build(), process.exit(0)) : mode === 'report' ? report() : mode === 'carry' ? carry() : main().then(() => process.exit(0), (e) => { console.error(e); process.exit(1) })
