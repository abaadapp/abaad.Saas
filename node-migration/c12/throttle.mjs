// C12 — حدودُ الطلبات (throttle:N,M) على مسارات القسم، أمام Laravel الحيّ وبعدّادٍ حقيقيّ في جدول cache المشترك.
//   node c12/throttle.mjs [--shard i/n]
// لكلّ مسار: بلوغُ الحدّ، ورفضُ الزائد بلا أثر، والعودةُ بعد المدّة، واستقلالُ مستخدمٍ عن آخر. ثمّ ما يجمع المسارات: العدّادُ واحدٌ لها كلِّها وللنظامين معًا، ويُعدّ المرفوضُ صلاحيّةً ولا يُعدّ ضيفٌ ولا رمزٌ خاطئ.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { actor, id, L, N, payload, POC, q, state, world } from './world.mjs'
const at = process.argv.indexOf('--shard'), [part, of] = (at > 0 ? process.argv[at + 1] : '1/1').split('/').map(Number)
const mine = new Set([...readFileSync(resolve(POC, 'server/start/routes_c12.ts'), 'utf8').matchAll(/'(super-admin\.[^']+)':/g)].map((m) => m[1]))
const routes = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes.filter((r) => mine.has(r.name) && r.middleware.some((m) => m.startsWith('throttle:'))).map((r) => { const [n, m, prefix = ''] = r.middleware.find((x) => x.startsWith('throttle:')).slice(9).split(','); return { ...r, limit: Number(n), minutes: Number(m), prefix } })
const SIDES = { L, N }, NOISE = ['cache', 'cache_locks', 'sessions'], PREFIX = 'abad-pos-cache-'
let bad = 0, n = 0
const ok = (what, cond, detail = '') => { n++; if (!cond) { bad++; console.log(`✗ ${what} ${detail}`.slice(0, 600)) } }
const sha = (u) => createHash('sha1').update(String(u)).digest('hex')
const wipe = () => q("delete from cache where key ~ '[0-9a-f]{40}(:timer)?$'")
/** جسمٌ يُردّ رخيصًا بعد العدّ: العدُّ قبل المتحكّم فلا يلزمه نجاح */
const pathOf = (r) => r.uri.replace('{invoice}', id.inv_renewal).replace('{number}', 'INV-none').replace('{docId}', id.srd_issued).replace(/\{(id|business)\}/g, r.uri.includes('signup-requests') ? id.sr_cancelled : r.uri.includes('agreements') ? id.doc_parent : id.shop_legacy)
async function hit(side, r, who, { json = false, csrf = true } = {}) {
  const jar = who && (await actor(who)), h = { Referer: L + '/super-admin/businesses', ...(json ? { Accept: 'application/json' } : {}), ...(jar && csrf ? { 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']) } : {}), ...(r.method === 'GET' ? {} : { 'Content-Type': 'application/json' }) }
  const res = await fetch(SIDES[side] + pathOf(r), { method: r.method, redirect: 'manual', headers: { Accept: 'text/html', ...h, ...(jar ? { Cookie: jar.ck() } : {}) }, body: r.method === 'GET' ? undefined : '{}' })
  const body = await res.text(), text = body.startsWith('{') ? JSON.stringify({ message: JSON.parse(body).message }) /* APP_DEBUG في المرجع يزيد أثرَ الاستثناء */ : body, g = (k) => res.headers.get(k), wait = g('retry-after')
  return { status: res.status, limit: g('x-ratelimit-limit'), left: g('x-ratelimit-remaining'), wait: wait === null ? null : Number(wait), reset: g('x-ratelimit-reset') === null ? null : Number(g('x-ratelimit-reset')) - Math.floor(Date.now() / 1000), type: g('content-type'), cache: g('cache-control'), text: res.status === 429 ? text : '' }
}
const shown = (a) => JSON.stringify({ ...a, wait: a.wait === null ? null : a.wait > 50 && a.wait <= 60 ? '51–60' : a.wait, reset: a.reset === null ? null : a.reset > 48 && a.reset <= 60 ? '49–60' : a.reset, cache: a.cache?.split(/,\s*/).sort().join(', '), type: a.type?.toLowerCase() })
/** الحصّةُ قاربت: يُكتب العدّادُ كما يكتبه Laravel، لئلّا تُرسم 120 ورقةً لبلوغ حدّها */
const near = async (user, used, prefix = '') => { const e = Math.floor(Date.now() / 1000) + 60, k = PREFIX + prefix + sha(user); await q('insert into cache (key, value, expiration) values ($1, $2, $3), ($4, $5, $3)', [k, `i:${used};`, e, k + ':timer', `i:${e};`]) }
/** انقضت المدّة: يُزاح وقتُها إلى الماضي في الصفّين، كما لو مرّت الدقيقة */
const pass = (user) => q(`update cache set expiration = expiration - 61, value = case when key like '%:timer' then 'i:' || (substring(value from '\\d+')::bigint - 61) || ';' else value end where key like $1`, [`%${sha(user)}%`])
async function route(side, r, me, other) {
  await state.restoreBaseline(); await wipe()
  const real = r.limit <= 30, seq = [], start = real ? 0 : r.limit - 3
  if (!real) await near(me, start, r.prefix)
  for (let i = start; i < r.limit; i++) seq.push(await hit(side, r, 'super'))
  const before = await state.dumpState(NOISE), over = [await hit(side, r, 'super'), await hit(side, r, 'super', { json: true })], wrote = Object.keys(await state.deltaOf(before, await state.dumpState(NOISE)))
  const counted = (await q('select value from cache where key like $1 and key not like $2', [`%${sha(me)}`, '%:timer']))[0]?.value
  const alone = await hit(side, r, 'second'), still = await hit(side, r, 'super')
  const previous = r.method === 'GET' ? (await payload((await actor('super')).sid))?._previous?.url?.replace(SIDES[side], '') : null
  await pass(me); const again = await hit(side, r, 'super')
  return { previous, seq, over, wrote, counted, alone, still, again }
}
await world(['super', 'psales', 'admin_a'], async () => {
  // مديرُ منصّةٍ ثانٍ: لعزل الحدّ بين مستخدمَين من الدور نفسه
  await state.restoreBaseline(); await q("insert into users (name, email, role, status, password, created_at, updated_at) select 'مديرٌ ثانٍ', 'second@poc.test', 'super_admin', 'نشط', password, now(), now() from users where email = 'super@poc.test'"); await actor('second'); await state.createBaseline()
  const me = Number(id.user_super), second = Number((await q("select id from users where email = 'second@poc.test'"))[0].id), by = (name) => routes.find((r) => r.name === 'super-admin.' + name)
  for (const r of routes.filter((_, k) => k % of === part - 1)) {
    const l = await route('L', r, me, second), x = await route('N', r, me, second), T = `${r.method} ${r.uri} [${r.limit}/${r.minutes}د]`
    for (const [who, s] of [['Laravel', l], ['Node', x]]) {
      ok(`${T} ${who}: قبل الحدّ يمرّ`, s.seq.every((a) => a.status !== 429), s.seq.map((a) => a.status).join())
      ok(`${T} ${who}: العدّادُ ينقص واحدًا واحدًا`, s.seq.map((a) => Number(a.left)).join() === s.seq.map((_, i) => s.seq.length - 1 - i).join() && s.seq.every((a) => a.limit === String(r.limit)), s.seq.map((a) => a.left).join())
      ok(`${T} ${who}: الزائدُ يُرفض`, s.over.every((a) => a.status === 429 && a.left === '0' && a.wait > 0 && a.wait <= 60), s.over.map((a) => a.status).join()); ok(`${T} ${who}: والمرفوضُ لا يكتب شيئًا`, !s.wrote.length, s.wrote.join()); ok(`${T} ${who}: ولا يُعدّ`, s.counted === `i:${r.limit};`, String(s.counted))
      ok(`${T} ${who}: مستخدمٌ آخر لا يُمسّ`, s.alone.status !== 429 && Number(s.alone.left) === r.limit - 1, `${s.alone.status} ${s.alone.left}`); ok(`${T} ${who}: والأوّلُ ما زال مرفوضًا`, s.still.status === 429)
      ok(`${T} ${who}: وبعد المدّة يعود بحصّته كاملة`, s.again.status !== 429 && Number(s.again.left) === r.limit - 1, `${s.again.status} ${s.again.left}`)
    }
    ok(`${T}: «السابقة» في الجلسة بعد الرفض`, l.previous === x.previous, `${l.previous} | ${x.previous}`)
    const flat = (s) => [...s.seq, ...s.over, s.alone, s.still, s.again].map(shown); const [a, b] = [flat(l), flat(x)]
    ok(`${T}: الردودُ وترويساتُها كما في Laravel`, a.join() === b.join(), (() => { const i = a.findIndex((v, k) => v !== b[k]); return `عند ${i}: L=${a[i]?.slice(0, 230)} N=${b[i]?.slice(0, 230)}` })())
  }
  if (part === 1) {
    const send = by('signup-requests.send'), preview = by('signup-requests.quote'), acct = by('signup-requests.account'), clean = async () => { await state.restoreBaseline(); await wipe() }
    for (const s of ['L', 'N']) { // لكلّ مسارٍ عدّادُه (بادئتُه): التسعيرُ المباشر لا يستهلك حدَّ الإرسال ولا إنشاءِ الحساب
      await clean(); for (let i = 0; i < 10; i++) await hit(s, preview, 'super'); const a = await hit(s, send, 'super'), b = await hit(s, acct, 'super'), c = await hit(s, preview, 'super')
      ok(`${s}: عشرُ تسعيراتٍ لا تمسّ حدَّ الإرسال ولا إنشاءِ الحساب`, a.left === '9' && b.left === '9' && c.left === '109', `${a.left} ${b.left} ${c.left}`)
    }
    for (const [first, then] of [['L', 'N'], ['N', 'L']]) { // حصّةٌ واحدةٌ بين النظامين: لا تتضاعف في وضع التعايش
      await clean(); for (let i = 0; i < 5; i++) { await hit(first, send, 'super'); await hit(then, send, 'super') } const a = await hit(then, send, 'super'), b = await hit(first, send, 'super'); ok(`خمسةٌ على ${first} وخمسةٌ على ${then}: الحادي عشر مرفوضٌ على كليهما`, a.status === 429 && b.status === 429, `${a.status} ${b.status}`)
    }
    for (const who of ['psales', 'admin_a']) { const seen = {}; for (const s of ['L', 'N']) { await clean(); const all = []; for (let i = 0; i < 12; i++) all.push((await hit(s, send, who)).status); seen[s] = all.join() } ok(`${who}: الممنوعُ صلاحيّةً يُعدّ عليه ثمّ يُرفض`, seen.L === seen.N && seen.N === [...Array(10).fill(403), 429, 429].join(), `${seen.L} | ${seen.N}`) }
    for (const [what, who, o] of [['ضيفٌ برمز', null, {}], ['رمزُ CSRF خاطئ', 'super', { csrf: false }]]) { const seen = {}; for (const s of ['L', 'N']) { await clean(); const all = []; for (let i = 0; i < 12; i++) all.push((await hit(s, send, who, o)).status); const left = (await q("select count(*)::int n from cache where key ~ '[0-9a-f]{40}$'"))[0].n; seen[s] = `${all.join()} عدّادات=${left}` } ok(`${what}: لا يُعدّ`, seen.L === seen.N && seen.N.endsWith('=0') && !seen.N.includes('429'), `${seen.L} | ${seen.N}`) }
    for (const s of ['L', 'N']) { await clean(); const all = await Promise.all(Array.from({ length: 30 }, () => hit(s, send, 'super'))), passed = all.filter((a) => a.status !== 429).length, after = await hit(s, send, 'super'); console.log(`# 30 طلبًا في لحظةٍ على ${s}: مرّ ${passed}`); ok(`${s}: بعد الدفعة المتزامنة يُرفض`, after.status === 429); if (s === 'N') ok('N: من الدفعة المتزامنة يمرّ الحدُّ وحدَه', passed === 10, String(passed)) }
    await clean(); for (let i = 0; i < 10; i++) await hit('N', send, 'super'); const cut = await hit('N', send, 'super'), t0 = Date.now(); await new Promise((r) => setTimeout(r, (cut.wait + 1) * 1000)); const back = await hit('N', send, 'super'); ok('Node بساعةٍ حقيقيّة: بعد المدّة التي أعلنها الردُّ يعود', cut.status === 429 && back.status !== 429 && back.left === '9', `${cut.status} ${back.status} ${back.left}`); console.log(`# انتُظرت ${Math.round((Date.now() - t0) / 1000)} ثانية حقيقيّة`)
  }
  await wipe()
})
console.log(`${bad ? 'FAIL' : 'PASS'}  [c12] حدودُ الطلبات — ${routes.length} مسارًا في الجدول، ${n} فحصًا، ${bad} ساقط`)
process.exit(bad ? 1 : 0)
