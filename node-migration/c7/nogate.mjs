// C7 — بلا ABAAD_PAYMOB_BASE لا يُنشأ رابطٌ ولا يُلغى: 501 بالاسم (لا تنبيهٌ يقول «تعذّر»)، ولا صفَّ يتبدّل. env.sh يضع للخوادم منفذًا مغلقًا بدل العنوان، فيُشغَّل هنا خادمٌ ثانٍ بلا المتغيّر
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { db, fetchPage, gaps, jarOf, q } from '../auto/lib.mjs'
import { createBaseline, deltaOf, dropBaseline, dumpState, load, restoreBaseline } from './runner.mjs'
const defs = await load('links'), names = ['links/إنشاء/لعميل', 'links/إنشاء/لفاتورة', 'links/إلغاء/لفاتورة'], jar = await jarOf('admin_a'), noise = gaps().db_noise.map((x) => x.table); let bad = 0
const port = Number(process.env.ABAAD_NODE_PORT ?? 3333) + 20, base = `http://127.0.0.1:${port}`, { ABAAD_PAYMOB_BASE: _, ...env } = process.env
if (await fetch(base).then(() => true, () => false)) throw new Error(`المنفذ ${port} مشغول`)
const server = spawn('node', ['--import', '@poppinss/ts-exec', 'bin/server.ts'], { cwd: resolve(import.meta.dirname, '../server'), stdio: 'ignore', env: { ...env, PORT: String(port), T4_SESSION_OWNER: 'laravel' } })
for (let i = 0; !(await fetch(base + '/login').then(() => true, () => false)); i++) { if (i > 200) throw new Error('لم يُقلع الخادم'); await new Promise((r) => setTimeout(r, 100)) }
await createBaseline()
try {
  for (const name of names) {
    const d = defs.find((x) => x.name === name), st = d.steps[0]; await restoreBaseline(); for (const p of d.prep) await q(p)
    await q(`delete from customer_payment_links where status = 'pending' and expires_at < now()`) // ما فات أجلُه يُختم منتهيًا قبل أيّ نداء
    const before = await dumpState(noise), r = await fetchPage(base, jar, st.path, { method: 'POST', body: JSON.stringify(st.body), headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN'] ?? '') } }), moved = Object.keys(await deltaOf(before, await dumpState(noise)))
    const ok = r.status === 501 && !moved.length; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${r.status} ${moved.join(',')}`)
  }
} finally { server.kill('SIGKILL'); await restoreBaseline().finally(dropBaseline) }
console.log(`${bad ? 'FAIL' : 'ok'} nogate: ${names.length} طلبات بلا عنوان بوّابة، ${bad} ساقط`); await db.end(); process.exit(bad ? 1 : 0)
