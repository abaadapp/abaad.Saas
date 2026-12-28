// C10 — الاستعادةُ مقفلةٌ بسياسة كلمات المرور (PasswordPolicy) ولو ضُبط البريد: كلُّ بابٍ 404، ولا رمزَ يُكتب ولا بريدَ يخرج بعد الردّ، ولا يدلّ زمنُه على حساب.   node c10/quiet.mjs
// (وما كان يُقاس هنا والبابُ مفتوح — الردُّ يسبق الإرسال، والرمزُ يفتح مرّةً بين عمليّتين — في تاريخ هذا الملفّ، ويعود معه إن فُتح)
import { N, q } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
import { mails } from './sink.mjs'
import { world } from './world.mjs'
let bad = 0, n = 0
const check = (name, ok, more = '') => { n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  [quiet] ${name} ${ok ? '' : more}`) }
await world(async () => {
  const send = async (path, body) => { const t = performance.now(); const r = await fetch(N + path, { method: 'POST', redirect: 'manual', headers: { 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/x-www-form-urlencoded', Referer: N + '/login' }, body: new URLSearchParams(body) }); await r.arrayBuffer(); return { status: r.status, ms: performance.now() - t } }
  const count = async (t) => Number((await q(`select count(*) n from ${t}`))[0].n), all = async () => [await count('password_recovery_challenges'), await count('password_recovery_otps'), await count('password_reset_tokens')]
  const median = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)]
  await state.createBaseline()
  for (const [path, real] of [['/recovery/start', 'sales_a@poc.test'], ['/forgot-password', 'admin_a@poc.test']]) {
    await state.restoreBaseline(); mails.length = 0; const was = await all(), times = { real: [], nobody: [] }, seen = new Set()
    await send(path, { email: 'warm@poc.test' })
    for (let i = 0; i < 21; i++) for (const [k, email] of [['real', real], ['nobody', 'nobody@poc.test']]) { const r = await send(path, { email }); seen.add(r.status); times[k].push(r.ms) }
    check(`${path}: closed for an account and for nobody`, [...seen].join() === '404', [...seen].join())
    await new Promise((r) => setTimeout(r, 1500)) // ما كان يُؤجَّل إلى ما بعد الردّ
    const now = await all(); check(`${path}: no attempt, no code, no link, no mail afterwards`, now.join() === was.join() && mails.length === 0, JSON.stringify([was, now, mails.length]))
    const [a, b] = [median(times.real), median(times.nobody)]; check(`${path}: median ${a.toFixed(1)} ms for an account, ${b.toFixed(1)} ms for nobody`, Math.abs(a - b) < 10)
  }
})
console.log(`quiet: ${n - bad}/${n}`); process.exit(bad ? 1 : 0)
