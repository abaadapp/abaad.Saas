// C10 — الردُّ يسبق البحثَ والإرسال: حين يصل جوابُ الاستعادة لا يكون الرمزُ قد كُتب ولا البريدُ قد خرج، فلا يدلّ زمنُه على الحساب. وعطلُ البريد لا يُغيّر الجواب. ‎node c10/quiet.mjs‎
import { spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { N, POC, q } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
import { mails } from './sink.mjs'
import { world } from './world.mjs'
let bad = 0, n = 0
const check = (name, ok, more = '') => { n++; if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  [quiet] ${name} ${ok ? '' : more}`) }
const until = async (f) => { for (let i = 0; i < 80; i++) { if (await f()) return true; await new Promise((r) => setTimeout(r, 50)) } return false }
// عمليّةُ Node ثانيةٌ على القاعدة نفسها، كما في الإنتاج: bcrypt يحجز العمليّةَ الواحدة فتتسلسل طلباتُها ولا تتسابق
const PORT = Number(process.env.ABAAD_NODE_PORT ?? 3333) + 70, N2 = `http://127.0.0.1:${PORT}`
const kid = spawn('node', ['bin/server.ts'], { cwd: resolve(POC, 'server'), env: { ...process.env, PORT: String(PORT), T4_SESSION_OWNER: 'laravel', MAIL_MAILER: 'smtp', MAIL_HOST: '127.0.0.1', MAIL_PORT: String(PORT - 70 - 734), NODE_OPTIONS: '--import=@poppinss/ts-exec' }, stdio: 'ignore', detached: true })
try { await world(async (ids) => {
  const send = async (path, email) => { const t = performance.now(); const r = await fetch(N + path, { method: 'POST', redirect: 'manual', headers: { 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/x-www-form-urlencoded', Referer: N + '/forgot-password' }, body: new URLSearchParams({ email }) }); return { status: r.status, to: (r.headers.get('location') ?? '').replace(/[A-Za-z0-9]{48}$/, '{token}'), ms: performance.now() - t } }
  const count = async (t) => Number((await q(`select count(*) n from ${t}`))[0].n)
  const median = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)]
  await state.createBaseline()
  for (const [path, table, real] of [['/recovery/start', 'password_recovery_otps', 'sales_a@poc.test'], ['/forgot-password', 'password_reset_tokens', 'admin_a@poc.test']]) {
    await state.restoreBaseline(); mails.length = 0
    await send(path, 'warm@poc.test')
    const got = await send(path, real), early = [await count(table), mails.length]
    check(`${path}: nothing done when the answer arrives`, early.every((x) => x === 0), JSON.stringify(early))
    check(`${path}: then it is done`, await until(async () => mails.length === 1 && (await count(table)) === 1), `${mails.length}`)
    const times = { real: [], nobody: [] }
    for (let i = 0; i < 21; i++) for (const [k, who] of [['real', real], ['nobody', 'nobody@poc.test']]) {
      await q('delete from cache'); const r = await send(path, who); times[k].push(r.ms)
      if (r.status !== got.status || r.to !== got.to) check(`${path}: same answer`, false, JSON.stringify([got, r]))
      if (k === 'real') { const at = mails.length; await until(async () => mails.length > at || i > 100) ; await new Promise((x) => setTimeout(x, 60)) }
    }
    const [a, b] = [median(times.real), median(times.nobody)]
    // البصمةُ وحدها نحو 200 ميلّي: فرقٌ دون 10 يقول إنّ شيئًا منها لم يقع قبل الردّ
    check(`${path}: median ${a.toFixed(1)} ms for an account, ${b.toFixed(1)} ms for nobody`, Math.abs(a - b) < 10)
  }
  if (!(await until(async () => (await fetch(N2 + '/health').catch(() => ({}))).status === 200)) && !(await until(async () => (await fetch(N2 + '/health').catch(() => ({}))).status === 200))) throw new Error('no second server')
  const guess = (base, challenge, code) => fetch(base + '/recovery/verify', { method: 'POST', redirect: 'manual', headers: { 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/x-www-form-urlencoded', Referer: N + '/recovery/verify/x' }, body: new URLSearchParams({ challenge, code }) }).then((r) => /recovery\/password/.test(r.headers.get('location') ?? ''))
  const ready = async (attempts) => { await state.restoreBaseline(); await send('/recovery/start', 'sales_a@poc.test'); await until(async () => (await count('password_recovery_otps')) === 1); await q('update password_recovery_otps set otp_hash = $1, attempts = $2', [ids.code, attempts]); return (await q('select token from password_recovery_challenges order by id desc limit 1'))[0].token }
  for (let i = 1; i <= 3; i++) {
    const once = await ready(0), opened = (await Promise.all([N, N2].map((b) => guess(b, once, '123456')))).filter(Boolean).length
    check(`round ${i}: a right code sent to two processes opens once`, opened === 1, `opened ${opened}`)
    const last = await ready(4); await Promise.all([N, N2].map((b) => guess(b, last, '000000'))); const [o] = await q('select attempts from password_recovery_otps')
    check(`round ${i}: one try left, two guesses at once: one is counted`, o.attempts === 5, JSON.stringify(o))
  }
}) } finally { try { process.kill(-kid.pid) } catch {} }
console.log(`quiet: ${n - bad}/${n}`); process.exit(bad ? 1 : 0)
