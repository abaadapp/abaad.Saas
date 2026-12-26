// C10 — المفتاحُ C10_NODE_ENDS_SESSIONS مغلقٌ (الأصل): Node لا ينهي جلسةَ الموقوف ولا يمسّ صفَّها، بل يسلّمه إلى Laravel مالكِ الجلسة فيُخرجه برسالته. ‎node c10/handover.mjs‎
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { L, POC, q } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
import { Client, PASSWORD, SID } from './runner.mjs'
import { world } from './world.mjs'
const PORT = Number(process.env.ABAAD_NODE_PORT ?? 3333) + 60, N = `http://127.0.0.1:${PORT}`, env = { ...process.env, PORT: String(PORT), T4_SESSION_OWNER: 'laravel', NODE_OPTIONS: '--import=@poppinss/ts-exec' }
delete env.C10_NODE_ENDS_SESSIONS; delete env.POS_TILL_HEALTH_BELL
const kid = spawn('node', ['bin/server.ts'], { cwd: resolve(POC, 'server'), env, stdio: 'ignore', detached: true }); let bad = 0, n = 0
const check = (name, got, want) => { const ok = JSON.stringify(got) === JSON.stringify(want); n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  [handover] ${name}${ok ? '' : `\n   L ${JSON.stringify(want)}\n   N ${JSON.stringify(got)}`}`) }
try {
  for (let i = 0; ; i++) { try { if ((await fetch(N + '/health')).status === 200) break } catch {} if (i > 300) throw new Error('no server'); await new Promise((r) => setTimeout(r, 100)) }
  await world(async (ids) => {
    const uid = ids.users['sales_a@poc.test'], row = async (id) => (await q('select user_id, payload, last_activity from sessions where id = $1', [id]))[0] ?? null
    const ask = async (jar, base, path, more = {}) => { const r = await fetch(base + path, { redirect: 'manual', ...more, headers: { Cookie: jar.ck(), ...(jar.c['XSRF-TOKEN'] && { 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']) }), ...more.headers } }); jar.take({ setCookie: r.headers.getSetCookie() }); return { status: r.status, to: r.headers.get('location'), cookies: r.headers.getSetCookie().length, text: await r.text() } }
    const enter = async () => { const jar = new Client(); await ask(jar, L, '/login'); await ask(jar, L, '/login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ email: 'sales_a@poc.test', password: PASSWORD }).toString() }); return jar }
    await state.createBaseline()
    { const jar = new Client(), admin = 'admin_a@poc.test'; await ask(jar, L, '/login'); await ask(jar, L, '/login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ email: admin, password: PASSWORD }).toString() })
      await q(`insert into pos_peripherals (business_id, pos_device_id, name, type, connection, address, active, is_receipt_printer) values (1, ${ids.device}, 'x', 'طابعة', 'network', 'bad address', true, true)`)
      const feed = await ask(jar, N, '/admin/notifications/feed', { headers: { Accept: 'application/json' } }); check('till alerts are off by default', [feed.status, /till-printer/.test(feed.text)], [200, false]) }
    for (const [why, sql] of [['suspended', `update users set status = 'موقوف' where id = ${uid}`], ['shop disabled', "update businesses set status = 'معطل' where id = 1"]]) {
      await state.restoreBaseline(); const jar = await enter(), sid = jar.open(SID)
      check(`${why}: open before`, (await ask(jar, N, '/admin/help')).status, 200)
      await q(sql); const before = await row(sid)
      const got = await ask(jar, N, '/admin/help?page=2')
      const to = new URL(got.to); check(`${why}: handed to Laravel`, [got.status, to.origin + to.pathname, to.searchParams.get('to'), got.cookies], [302, `${L}/session/resume`, '/admin/help?page=2', 0])
      const post = await ask(jar, N, '/admin/goals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"monthly_target":5}' })
      check(`${why}: a write is refused`, [post.status, post.cookies], [409, 0])
      check(`${why}: session row untouched`, await row(sid), before)
      const out = await ask(jar, L, got.to.slice(L.length))
      check(`${why}: Laravel ends it`, [out.status, out.to, await row(sid)], [302, L, null])
      check(`${why}: and says why`, /حسابك موقوف|حساب المتجر معطَّل/.test((await ask(jar, N, '/')).text), true)
    }
  })
} finally { try { process.kill(-kid.pid) } catch {} }
console.log(`handover: ${n - bad}/${n}`); process.exit(bad ? 1 : 0)
