// C7 — صفحاتُ القسم بمعاملات الرابط التي لا يولّدها auto/get-parity: المرشِّحاتُ والفرزُ والصفحاتُ والفتراتُ والأشهر، بمعرّفاتٍ حقيقيّة ومعرّفات متجرٍ آخر.
//   node c7/pages.mjs [--only <regex>]
import { L, N, q, db, jarOf, fetchPage, gaps, compareResponses } from '../auto/lib.mjs'
import { jobs, settle } from './page-list.mjs'
const A = process.argv.slice(2), only = new RegExp(A.includes('--only') ? A[A.indexOf('--only') + 1] : '.')
const gp = gaps(); let checks = 0, bad = 0
for (const a of new Set(jobs('ar').map((j) => j.a))) await jarOf(a)
for (const loc of ['ar', 'en']) {
  await q(`update users set locale = $1 where email like '%@poc.test'`, [loc])
  const queue = jobs(loc).filter((j) => only.test(j.u))
  await Promise.all(Array.from({ length: 5 }, async () => {
    for (let j; (j = queue.shift());) {
      const { u, a, xhr } = j, jar = await jarOf(a)
      const l = await fetchPage(L, jar, u, { xhr }), n = await fetchPage(N, jar, u, { xhr }); checks++
      // عطبُ 500 في Laravel نفسه (معرّفٌ غيرُ رقميّ يصل القاعدة — ج٧): تُقارَن الحالةُ لا صفحةُ الخطأ
      const diffs = l.status === 500 && n.status === 500 ? [] : compareResponses(settle(l, u), settle(n, u), gp).diffs
      if (diffs.length) { bad++; console.log(`FAIL ${a} ${loc} ${xhr ? 'xhr' : 'html'} ${decodeURIComponent(u)} L=${l.status} N=${n.status}${n.notPorted ? ' 501 ' + decodeURIComponent(n.notPorted) : ''} ${JSON.stringify(diffs.slice(0, 3)).slice(0, 500)}`) }
    }
  }))
}
await q(`update users set locale = null where email like '%@poc.test'`)
// عاصفة: 24 طلبًا معًا على مجمّعٍ من أربعة اتّصالات — لا يمسك طلبٌ اتّصالًا وينتظر آخر
if (only.test('storm')) {
  const jar = await jarOf('admin_a'), post = { method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']) } }
  const all = Array.from({ length: 24 }, (_, i) => { const [u, o] = [['/admin/payroll', {}], ['/admin/finance/summary', {}], ['/admin/finance/transactions', {}], ['/admin/finance/journal', post]][i % 4]; return fetch(N + u, { ...o, redirect: 'manual', headers: { Accept: 'text/html', ...o.headers, Cookie: jar.ck() }, signal: AbortSignal.timeout(30000) }).then((r) => r.arrayBuffer().then(() => r.status), () => 'معلّق') })
  const got = await Promise.all(all), hung = got.filter((s, i) => s !== (i % 4 === 3 ? 422 : 200)); checks += 24
  if (hung.length) { bad++; console.log(`FAIL storm: ${JSON.stringify(got)}`) }
}
console.log(`${bad ? 'FAIL' : 'ok'} pages: ${checks} طلبًا، ${bad} فروق`)
await db.end(); process.exit(bad ? 1 : 0)
