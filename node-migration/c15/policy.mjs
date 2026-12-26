// C15 — السياساتُ المحاسبيّة لا تُقرأ «مطفأة» بصمت.
//  ١) السياسةُ تغيّر الرقمَ فعلًا في Node (وإلّا فمطابقةُ parity فراغ)   ٢) العيبُ القديم يُعاد بثلاث صور، وكلُّها يجب أن تُسقط المطابقة
//  ٣) على الخادمين الحيّين والسياسةُ مشغَّلة: أوراقُ التقارير، ثمّ فرقُ القاعدة كلِّها جدولًا جدولًا — والدفترُ لا يتحرّك
//   node c15/policy.mjs        (المطابقةُ نفسُها أمام Laravel حالاتُ «سياسة:» في money.mjs، تعمل مع parity)
import './ts.mjs'
import { spawn } from 'node:child_process'
import { L, N, q, db, jarOf, fetchPage } from '../auto/lib.mjs'
const env = await import('../server/app/t4/env.ts'), { cases } = await import('./cases.mjs'), { draw } = await import('./draw.mjs'), { R } = await import('./ops.mjs')
let bad = 0; const no = (m) => { bad++; console.log('✗ ' + m) }
const all = (await cases(env.db)).filter((c) => /^(fn\/)?مال:/.test(c.name) || /مال: /.test(c.name)), out = async (re, i = 0) => { const c = all.filter((x) => re.test(x.name))[i]; if (!c) return no('لا حالة ' + re); const g = await draw(c); return g.throws ? no(`${c.name}: ${g.throws} ${g.message}`) : R.toJs(g.out) }
const pairs = [
  ['تقريبُ حصّة البوتيك (المتاحةُ اليوم)', /مال: البوتيك 6 بنودٌ عاديّة~0/, /مال: البوتيك 6 بنودٌ عاديّة بالتقريب~0/], ['فواتيرُ العملاء في مستحقّ البوتيك', /مال: البوتيك 1 الفواتير~0/, /مال: سياسة: البوتيك 1 الفواتير~0/],
  ['كلفةُ المخزون', /كلفةُ المخزون بلا قيدtrue~0/, /كلفةُ المخزون بقيدٍ وحدهtrue~0/], ['عكسُ الكلفة', /كلفةُ المخزون بقيدٍ وحدهtrue~0/, /كلفةُ المخزون بقيدٍ وعكسهtrue~0/], ['القراءةُ نفسُها', /سياسة: تالفة «1» والسجلُّ متاح~0/, /سياسة: مشغَّلة والسجلُّ متاح~0/],
]
// التقريبُ يغيّر الرقمَ في بعض الفترات لا كلِّها (بيسةٌ تظهر أو لا تظهر بحسب البيانات): تكفي حالةٌ واحدة من العشرين الأولى تتغيّر، ولا تكفي صفر
const shift = (re, k) => new RegExp(re.source.replace(/~0$/, `~${k}$`))
for (const [n, a, b] of pairs) { let x, y; for (let k = 0; k < 20; k++) { if (k && !(all.some((c) => shift(a, k).test(c.name)) && all.some((c) => shift(b, k).test(c.name)))) continue; [x, y] = [JSON.stringify(await out(k ? shift(a, k) : a)), JSON.stringify(await out(k ? shift(b, k) : b))]; if (x !== y) break } if (x === y) no(`${n}: التشغيلُ لا يغيّر شيئًا`); else console.log(`✓ ${n}: التشغيلُ يغيّر الرقم`) }
// ٢) الطفرات
const mut = (kind) => new Promise((ok) => { let o = ''; const p = spawn(process.execPath, ['--no-warnings', import.meta.dirname + '/parity.mjs', '--only', 'سياسة: (مشغَّلة|بتوقيت Z)|البوتيك 6 بنودٌ عاديّة بالتقريب', '--show', '3'], { env: { ...process.env, C15_OLD_PARSER: kind } }); p.stdout.on('data', (d) => (o += d)).on('end', () => {}); p.stderr.on('data', (d) => (o += d)); p.on('close', (c) => ok([c, o])) })
for (const [k, want] of [['', 0], ['silent', 1], ['loud', 1], ['swallow', 1]]) {
  const [code, o] = await mut(k), line = /C15-HTML (\d+)\/(\d+)/.exec(o); if (!line || code !== want) no(`طفرة ${k || 'بلا'}: خرج بـ${code} والمنتظر ${want}\n${o.slice(-600)}`)
  else if (k === 'loud' && !o.includes('Node يرمي Error: C15: createFromFormat')) no('عجزُ المحلّل لم يعلُ باسمه'); else console.log(`✓ ${k ? 'المحلّلُ القديم (' + k + ') قُتل' : 'السليمُ يمرّ'}: ${line[1]}/${line[2]}`)
}
// ٣) الخادمان الحيّان: تاجرٌ شغّل السياسةَ المتاحة
const KEY = 'accounting_policy.boutique_line_rounding', was = (await q('select value from settings where business_id = 1 and key = $1', [KEY]))[0]?.value, skip = /^(cache|cache_locks|sessions|jobs|failed_jobs|document_links|activity_logs)$/
const tables = (await q("select table_name t from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1")).map((r) => r.t)
const snap = async () => Object.fromEntries(await Promise.all(tables.map(async (t) => [t, (await q(`select count(*) || ':' || coalesce(md5(string_agg(x, '' order by x)), '') h from (select md5(t::text) x from "${t}" t) y`))[0].h])))
const bq = (await q('select id from boutiques where business_id = 1 order by id')).map((r) => r.id), urls = [...bq, 'own', ''].flatMap((b) => ['month', 'year'].flatMap((range) => ['reports/pdf', 'finance/pdf', 'orders/export-pdf'].map((p) => `/admin/${p}?` + new URLSearchParams({ expected_business_id: '1', range, boutique: String(b) })))), pages = (t) => (t.match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length
try {
  await q('delete from settings where business_id = 1 and key = $1', [KEY]); await q("insert into settings (business_id, key, value, created_at, updated_at) values (1, $1, '2026-01-01T00:00:00+04:00', now(), now())", [KEY])
  const jar = await jarOf('admin_a'), res = [], moved = []
  for (const base of [L, N]) { const a = await snap(), r = []; for (const u of urls) { const x = await fetchPage(base, jar, u); r.push([x.status, x.headers['content-disposition'] ?? null, pages(x.text)]) } const b = await snap(); res.push(r); moved.push(tables.filter((t) => a[t] !== b[t] && !skip.test(t))) }
  urls.forEach((u, i) => { const [a, b] = [res[0][i], res[1][i]]; if (a[0] !== b[0] || a[1] !== b[1] || Math.abs(a[2] - b[2]) > (a[2] >= 5 ? 1 : 0)) no(`${u}: L ${a} ≠ N ${b}`) })
  if (moved[0].length || moved[1].length) no(`جداولُ تحرّكت: L ${moved[0]} N ${moved[1]}`); else console.log(`✓ ${urls.length} ورقةً على كلّ خادم والسياسةُ مشغَّلة: ${tables.length} جدولًا قُورن، والدفترُ وكلُّ ما سواه لم يتحرّك`)
} finally { await q('delete from settings where business_id = 1 and key = $1', [KEY]); if (was !== undefined) await q('insert into settings (business_id, key, value, created_at, updated_at) values (1, $1, $2, now(), now())', [KEY, was]) }
console.log(`C15-POLICY ${bad ? 'FAIL' : 'PASS'}`); await db.end(); process.exit(bad ? 1 : 0)
