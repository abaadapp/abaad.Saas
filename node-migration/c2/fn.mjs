// C2 — مقارنة دالّيّة لخدمات التقارير: node c2/fn.mjs [report…|small|services] [--scale N] [--jobs N] [--show N]. يخرج 1 عند أيّ فرق.
import { spawn } from 'node:child_process'
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { call, same, keyOrder, db, PHP, X } from './lib.mjs'
import { KEYS, reportVectors, smallVectors, serviceVectors, salesVectors, listVectors, dashboardVectors, dashboardPageVectors, LISTS } from './vectors.mjs'
const A = process.argv.slice(2), opt = (f, d) => (A.includes(f) ? Number(A[A.indexOf(f) + 1]) : d), scale = opt('--scale', 2), jobs = opt('--jobs', 3), show = opt('--show', 3)
const names = A.filter((x, i) => !x.startsWith('--') && !A[i - 1]?.startsWith('--')), todo = names.length ? names : [...KEYS, 'sales', 'dashboard', 'dashboard-page', ...LISTS.map((x) => 'list-' + x), 'services', 'small']
const REUSE = A.includes('--reuse'), BAIL = A.includes('--bail') // --reuse: متّجهاتُ آخر تشغيلٍ ونواتجُ Laravel المحفوظة (للطفرات)؛ --bail: يقف عند أوّل فرق
const DIR = process.env.C2_DIR ?? resolve(import.meta.dirname, '../results/c2'); mkdirSync(DIR, { recursive: true })
const oracle = (n) => new Promise((ok, no) => { let e = ''; const p = spawn('php', [resolve(import.meta.dirname, 'oracle.php'), '--in', `${DIR}/${n}.in.jsonl`, '--out', `${DIR}/${n}.out.jsonl`]); p.stderr.on('data', (d) => (e += d)); p.stdout.on('data', (d) => (e += d)); p.on('close', (c) => (c ? no(new Error(`oracle ${n}: ${e.slice(0, 600)}`)) : ok())) })
const START = PHP.stamp(X.appNow())
const res = []
async function one(name) {
  const t0 = Date.now(), vs = REUSE ? readFileSync(`${DIR}/${name}.in.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : name === 'small' ? smallVectors() : name === 'sales' ? await salesVectors(scale) : name.startsWith('list-') ? await listVectors(name.slice(5), scale) : name === 'dashboard-page' ? await dashboardPageVectors(scale) : name === 'dashboard' ? await dashboardVectors(scale) : name === 'services' ? await serviceVectors() : await reportVectors(name, scale)
  // «الآن» الحقيقيّ يُثبَّت لحظةَ التوليد في كلّ متّجهٍ لم يسمِّه: الأوراكلُ وNode يقرآن اللحظةَ نفسَها، وإعادةُ الاستعمال (الطفرات) لا تتغيّر بمرور الساعة
  if (!REUSE) for (const v of vs) v.now ??= START
  if (!REUSE) writeFileSync(`${DIR}/${name}.in.jsonl`, vs.map((v) => JSON.stringify(v)).join('\n') + '\n')
  if (!REUSE) await oracle(name)
  const want = readFileSync(`${DIR}/${name}.out.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l))
  const dropped = new Set(); let bad = 0, refused = 0, order = 0, rows = 0; const ex = []
  for (let i = 0; i < vs.length; i++) {
    const got = await call(vs[i]), d = same(want[i], got)
    if (want[i].abort || want[i].throws) refused++; else { if (!keyOrder(want[i], got)) order++; rows += want[i].out?.rows?.length ?? want[i].out?.fills?.length ?? 0 }
    if (d.length) { if (BAIL) { console.log('KILLED', name, JSON.stringify(vs[i]).slice(0, 200), JSON.stringify(d[0]).slice(0, 160)); process.exit(1) } bad++; dropped.add(i); if (ex.length < show) ex.push({ v: vs[i], d: d.slice(0, 4) }) }
  }
  // --prune (القاعدةُ العدائيّة وحدها): ما اختلف قبل أيّ طفرةٍ يُحذف من المتّجهات فلا يُحسب قتلًا؛ وعددُه يُطبع
  if (A.includes('--prune') && dropped.size) for (const [file, rowsOf] of [['in', vs], ['out', want]]) writeFileSync(`${DIR}/${name}.${file}.jsonl`, rowsOf.filter((_, i) => !dropped.has(i)).map((x) => JSON.stringify(x)).join('\n') + '\n')
  res.push({ name, vectors: vs.length, bad, refused, order, rows, ms: Date.now() - t0 })
  console.log(`${bad ? 'FAIL' : 'PASS'}  [c2-fn] ${name} — ${vs.length} متّجهًا، ${bad} فروق، ${refused} رفضًا مشتركًا، ${rows} صفًّا${order ? `، ترتيب مفاتيح مختلف ${order}` : ''} (${Date.now() - t0} ms)`)
  for (const e of ex) console.log('   ✗', JSON.stringify(e.v).slice(0, 260), '\n      ', e.d.map((x) => JSON.stringify(x).slice(0, 300)).join('\n       '))
}
const queue = [...todo]; const fails = []
await Promise.all(Array.from({ length: jobs }, async () => { while (queue.length) { const n = queue.shift(); try { await one(n) } catch (e) { fails.push(n); console.log(`FAIL  [c2-fn] ${n} — ${e.message}`) } } }))
await db.end()
const bad = res.reduce((s, r) => s + r.bad, 0) + fails.length
if (!REUSE) writeFileSync(`${DIR}/fn.json`, JSON.stringify(res, null, 1))
console.log(`\nC2-FN specs=${todo.length} vectors=${res.reduce((s, r) => s + r.vectors, 0)} rows=${res.reduce((s, r) => s + r.rows, 0)} mismatches=${bad}`)
process.exit(bad ? 1 : 0)
