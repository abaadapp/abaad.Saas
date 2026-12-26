// C13 — ‎Sec-Fetch-Site: same-origin‎ تُغني عن الرمز (PreventRequestForgery): كلُّ مسارات الكتابة، زائرًا بلا جلسةٍ ولا رمز فلا يُكتب شيء. الحالةُ والوجهة، وبلا الترويسة 419 في الطرفين.
//   node c13/same_origin.mjs
import { L, N, db } from '../auto/lib.mjs'
import { loadRoutes } from '../manifest/lib.mjs'
import { raw } from '../c9/front.mjs'
const rows = loadRoutes().routes.filter((r) => r.method && !['GET', 'HEAD'].includes(r.method) && !r.ref_patch && !(r.domain ?? '').includes('{host}'))
const url = (r) => (r.uri.startsWith('/') ? r.uri : '/' + r.uri).replace(/\{slug\}/g, 'ribbon').replace(/\{(\w+)\??\}/g, '999999')
const where = (r) => { try { return new URL(r.headers.location, 'http://x').pathname } catch { return '' } }
let n = 0, bad = 0, plain = 0; const seen = {}
/** تحت الطلبات المتوازية قد تُقطع وصلة: يُعاد الطلبُ لا الحكم */
const ask3 = async (x, o) => { for (let i = 0; ; i++) try { return await raw(x, o) } catch (e) { if (i === 4) throw new Error(`${o.method} ${o.path}: ${e.message}`); await new Promise((z) => setTimeout(z, 300)) } }
const one = async (r) => {
  const host = r.domain?.replace('{slug}', 'ribbon'), ask = { path: url(r), host, method: r.method }
  for (const h of [{ 'Sec-Fetch-Site': 'same-origin' }, { 'Sec-Fetch-Site': 'cross-site' }]) {
    const [a, b] = await Promise.all([L, N].map((x) => ask3(x, { ...ask, headers: { 'Accept': 'text/html', 'Content-Type': 'application/json', 'Content-Length': '2', ...h }, body: '{}' })))
    n++; const k = h['Sec-Fetch-Site'] === 'same-origin'; if (k) seen[a.status] = (seen[a.status] ?? 0) + 1; else if (a.status === 419) plain++
    if (a.status !== b.status || where(a) !== where(b)) { if (bad++ < 25) console.log(`✗ ${r.method} ${host ?? ''}${ask.path} ${h['Sec-Fetch-Site']}: L ${a.status} ${where(a)} N ${b.status} ${where(b)}`) }
  }
}
for (let i = 0; i < rows.length; i += 6) { await Promise.all(rows.slice(i, i + 6).map(one)); if (i % 60 === 0) await db.query("delete from cache where key like '%throttle%' or key ~ '[0-9a-f]{40}'") }
await db.query("delete from sessions where user_agent = 'c9-front'")
if (!plain || !seen[302]) { bad++; console.log('✗ لم يُقَس شيء') }
console.log(`${bad ? 'FAIL' : 'PASS'}  [c13] الطلبُ من الموقع نفسه — ${rows.length} مسارَ كتابة، ${n} مقارنة، ${bad} مختلفة · به ${JSON.stringify(seen)} · وبغيره 419: ${plain}`); await db.end(); process.exit(bad ? 1 : 0)
