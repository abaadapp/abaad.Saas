// C7 — بلا ABAAD_PAYMOB_BASE لا يُنشأ رابطٌ ولا يُلغى: 501 بالاسم (لا تنبيهٌ يقول «تعذّر»)، ولا صفَّ يتبدّل. يلزمه خادمُ Node بلا العنوان (c7/run.sh يشغّله كذلك)
import { db, fetchPage, gaps, jarOf, N, q } from '../auto/lib.mjs'
import { createBaseline, deltaOf, dropBaseline, dumpState, load, restoreBaseline } from './runner.mjs'
const defs = await load('links'), names = ['links/إنشاء/لعميل', 'links/إنشاء/لفاتورة', 'links/إلغاء/لفاتورة'], jar = await jarOf('admin_a'), noise = gaps().db_noise.map((x) => x.table); let bad = 0
await createBaseline()
try {
  for (const name of names) {
    const d = defs.find((x) => x.name === name), st = d.steps[0]; await restoreBaseline(); for (const p of d.prep) await q(p)
    await q(`delete from customer_payment_links where status = 'pending' and expires_at < now()`) // ما فات أجلُه يُختم منتهيًا قبل أيّ نداء
    const before = await dumpState(noise), r = await fetchPage(N, jar, st.path, { method: 'POST', body: JSON.stringify(st.body), headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN'] ?? '') } }), moved = Object.keys(await deltaOf(before, await dumpState(noise)))
    const ok = r.status === 501 && !moved.length; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${r.status} ${moved.join(',')}`)
  }
} finally { await restoreBaseline().finally(dropBaseline) }
console.log(`${bad ? 'FAIL' : 'ok'} nogate: ${names.length} طلبات بلا عنوان بوّابة، ${bad} ساقط`); await db.end(); process.exit(bad ? 1 : 0)
