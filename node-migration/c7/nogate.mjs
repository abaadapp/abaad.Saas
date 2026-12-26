// C7 — بلا ABAAD_PAYMOB_BASE يُجاب كما يُجاب حين لا تُبلغ Paymob (كان 501: فاتورةٌ حُفظت ثمّ صفحةُ عطبٍ تدعو إلى حفظها ثانيةً). env.sh يضع للخوادم منفذًا مغلقًا، وهو ما يُقابَل به Laravel؛ فيُشغَّل هنا خادمٌ ثانٍ بلا المتغيّر ويُقارَن به
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { db, fetchPage, gaps, jarOf, N, q } from '../auto/lib.mjs'
import { createBaseline, deltaOf, dropBaseline, dumpState, load, restoreBaseline } from './runner.mjs'
const defs = await load('links'), names = ['links/إنشاء/لعميل', 'links/إنشاء/لفاتورة', 'links/إلغاء/لفاتورة'], jar = await jarOf('admin_a'), noise = gaps().db_noise.map((x) => x.table); let bad = 0
const port = Number(process.env.ABAAD_NODE_PORT ?? 3333) + 20, base = `http://127.0.0.1:${port}`, { ABAAD_PAYMOB_BASE: _, ...env } = process.env
if (await fetch(base).then(() => true, () => false)) throw new Error(`المنفذ ${port} مشغول`)
const server = spawn('node', ['--import', '@poppinss/ts-exec', 'bin/server.ts'], { cwd: resolve(import.meta.dirname, '../server'), stdio: 'ignore', env: { ...env, PORT: String(port), T4_SESSION_OWNER: 'laravel' } })
for (let i = 0; !(await fetch(base + '/login').then(() => true, () => false)); i++) { if (i > 200) throw new Error('لم يُقلع الخادم'); await new Promise((r) => setTimeout(r, 100)) }
await createBaseline()
try {
  for (const name of names) {
    const d = defs.find((x) => x.name === name), st = d.steps[0]
    const ask = async (at) => {
      await restoreBaseline(); for (const p of d.prep) await q(p)
      await q(`delete from customer_payment_links where status = 'pending' and expires_at < now()`) // ما فات أجلُه يُختم منتهيًا قبل أيّ نداء
      const before = await dumpState(noise), r = await fetchPage(at, jar, st.path, { method: 'POST', body: JSON.stringify(st.body), headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN'] ?? '') } })
      const [{ p }] = await q(`select convert_from(decode(payload, 'base64'), 'UTF8')::jsonb as p from sessions where user_id = $1 order by last_activity desc limit 1`, [jar.id])
      const rows = Object.entries(await deltaOf(before, await dumpState(noise))).map(([t, d]) => `${t}+${d.inserted.length}~${d.updated.length}-${d.deleted.length}`).sort().join(' ')
      return JSON.stringify([r.status, rows, p.toast ?? null, p.errors?.default?.messages ?? p.errors?.default ?? null])
    }
    const [closed, unset] = [await ask(N), await ask(base)], ok = closed === unset && !unset.startsWith('[501'); if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: ${unset}${ok ? '' : ' ≠ ' + closed}`)
  }
} finally { server.kill('SIGKILL'); await restoreBaseline().finally(dropBaseline) }
console.log(`${bad ? 'FAIL' : 'ok'} nogate: ${names.length} طلبات بلا عنوان بوّابة، ${bad} ساقط`); await db.end(); process.exit(bad ? 1 : 0)
