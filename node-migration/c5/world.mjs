// C5 — عالمُ الاختبار: تُلتقط القاعدةُ كما هي (c5_base)، ثمّ يُزرع القسمُ بنماذج Laravel ومساراته (c5/seed.php ثمّ بيعٌ وتعليقٌ من /pos على Laravel)، وتُلتقط أساسًا
// للسيناريوهات، وتعود كما كانت عند الانتهاء. الفاعل: ‎مستخدم‎ أو ‎مستخدم@جهاز‎، و«support:مستخدم» جلسةُ دعم.
import { createHmac } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { compareResponses, deepDiff, q, db, login, L, N, POC } from '../auto/lib.mjs'
import * as state from '../auto/state.mjs'
export { q, db, L, N, POC, state }
export const OUT = resolve(POC, 'c5/results'); mkdirSync(OUT, { recursive: true })
const copy = resolve(OUT, 'original.mjs')
writeFileSync(copy, readFileSync(resolve(POC, 'auto/state.mjs'), 'utf8').replaceAll("'fnd_base'", "'c5_base'").replace("'./lib.mjs'", "'../../auto/lib.mjs'").replace(/process\.argv\[1\] === import\.meta\.filename/, 'false') + '\nexport const adopt = async () => { baseHashes = await tableHashes(BASE) }\n')
const original = await import(copy)
export let id = {}, cookies = {}

/**
 * قاموسُ الإنجليزيّة (14 ألف مفتاح) في كلّ صفحةٍ إنجليزيّة: تحليلُه ومقارنتُه كلَّ مرّةٍ نصفُ زمن الاختبار. يُقارَن بين النظامين مرّةً بعمق، ثمّ يُستبدل
 * بعلامةٍ ما دام نصُّه في الردّ هو النصَّ نفسَه بايتًا ببايت؛ وإن اختلف بقي كما هو فيظهر الفرق.
 */
const dict = {}
const MARK = '"translations":{'
function chunkAt(text, at) {
  let i = at + MARK.length, depth = 1, inside = false
  for (; depth; i++) { const ch = text.charCodeAt(i); if (inside) { if (ch === 92) i++; else if (ch === 34) inside = false } else if (ch === 34) inside = true; else if (ch === 123) depth++; else if (ch === 125) depth-- }
  return text.slice(at, i)
}
function lighten(base, text) {
  const at = text.indexOf(MARK)
  if (at < 0) return text
  dict[base] ??= chunkAt(text, at)
  return text.startsWith(dict[base], at) ? text.slice(0, at) + '"translations":"«dict»"' + text.slice(at + dict[base].length) : text
}
export const dictDiffs = () => (dict[L] && dict[N] ? deepDiff(JSON.parse(`{${dict[L]}}`), JSON.parse(`{${dict[N]}}`)) : [])
let version = null
/** كـfetchPage في auto/lib بالشكل نفسه، بقاموسٍ مخفَّف */
export async function fetchPage(base, jar, path, { xhr = false, method = 'GET', body, headers = {} } = {}) {
  const h = { Accept: xhr ? 'text/html, application/xhtml+xml' : 'text/html', ...(jar ? { Cookie: jar.ck() } : {}), ...headers }
  if (xhr) {
    if (base === L) version ??= JSON.parse((await (await fetch(L + '/login')).text()).match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)[1]).version
    Object.assign(h, { 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', 'X-Inertia-Version': base === L ? version : '1' })
  }
  const r = await fetch(base + path, { method, body, redirect: 'manual', signal: AbortSignal.timeout(60000), headers: h })
  const text = lighten(base, await r.text()), ct = (r.headers.get('content-type') ?? '').split(';')[0]
  const parse = (t) => { try { return JSON.parse(t) } catch { return null } }
  const page = xhr && ct === 'application/json' ? parse(text) : ct === 'text/html' ? parse(text.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)?.[1] ?? 'x') : null
  const loc = r.headers.get('location'), kept = {}
  for (const k of ['content-type', 'content-disposition', 'x-inertia', 'x-inertia-location', 'cache-control', 'x-ratelimit-limit', 'x-ratelimit-remaining']) { const v = r.headers.get(k); if (v !== null) kept[k] = v }
  return { status: r.status, location: loc && new URL(loc, base).pathname + new URL(loc, base).search, headers: kept, text, bytes: text.length, page, json: !page && ct === 'application/json' ? parse(text) : null, notPorted: r.headers.get('x-t5-not-ported'), cookies: r.headers.getSetCookie() }
}
const jars = new Map()
export const patch = (sid, data) => q(`update sessions set payload = encode(convert_to((convert_from(decode(payload, 'base64'), 'UTF8')::jsonb || $2::jsonb)::text, 'UTF8'), 'base64') where id = $1`, [sid, JSON.stringify(data)])
export const payload = async (sid) => { const r = (await q('select payload from sessions where id = $1', [sid]))[0]; return r ? JSON.parse(Buffer.from(r.payload, 'base64').toString('utf8')) : null }
/** جلسةٌ لكلّ فاعلٍ وحده: وميضُها ومختارُها لا يختلطان بغيره */
export async function actor(key) {
  if (jars.has(key)) return jars.get(key)
  const made = (async () => {
    const [who, device] = key.replace(/^support:/, '').split('#')[0].split('@')
    const jar = await login(who)
    if (jar.loginStatus !== 302) throw new Error(`login ${key}: ${jar.loginStatus}`)
    jar.id = id[who]
    if (device) { if (!cookies[device]) throw new Error('no device ' + device); jar.c.pos_device = cookies[device] }
    const raw = Buffer.from(decodeURIComponent(jar.c[Object.keys(jar.c).find((k) => k.endsWith('session'))]), 'base64').toString()
    jar.sid = await sidOf(raw, jar.id, key)
    if (key.startsWith('support:')) {
      const env = readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8').match(/^APP_KEY=(.*)$/m)[1].trim()
      const [admin] = await q("select id, remember_token from users where email = 'super@poc.test'")
      await patch(jar.sid, { impersonator_id: Number(admin.id), impersonator_fp: createHmac('sha256', env).update(`${admin.id}|${admin.remember_token ?? ''}`).digest('hex') })
    }
    return jar
  })()
  jars.set(key, made)
  return made
}
const taken = new Set()
let lock = Promise.resolve()
/** معرّفُ صفّ الجلسة: أحدثُ جلسةٍ للمستخدم لم تُنسب بعد (الدخولُ متسلسلٌ لكلّ مستخدم) */
const sidOf = (_raw, userId) => (lock = lock.then(async () => {
  const sid = (await q('select id from sessions where user_id = $1 order by last_activity desc', [userId])).map((r) => r.id).find((s) => !taken.has(s))
  taken.add(sid); return sid
}))
export const xsrf = (jar) => (jar?.c['XSRF-TOKEN'] ? decodeURIComponent(jar.c['XSRF-TOKEN']) : '')
/** طلبٌ بعينه إلى أحد النظامين. ‎json: true‎ عميلُ JSON (كما يرسل الصندوقُ بيعَه) */
export async function hit(base, step, dflt) {
  const who = step.as === undefined ? dflt : step.as, jar = who ? await actor(who) : null
  const headers = { Referer: L + (step.from ?? '/pos'), ...(step.csrf === false ? {} : { 'X-XSRF-TOKEN': xsrf(jar) }), ...(step.json ? { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}), ...step.headers }
  let body = step.body
  if (step.form) body = new URLSearchParams(step.form)
  else if (body !== undefined) { body = JSON.stringify(body); headers['Content-Type'] = 'application/json' }
  return fetchPage(base, jar, step.path, { xhr: step.xhr ?? (!step.json && !step.form), method: step.method ?? 'POST', body, headers })
}
/** APP_DEBUG مفعَّلٌ في المرجع وحده: يزيد على رسالة الخطأ أثرَها. وعطبُ 500 يُقارَن حالُه لا نصُّه */
export function compare(l, n, gp) {
  if (l.status === 500 && n.status === 500) return []
  if (l.json?.trace && l.json.exception) { const { exception, file, line, trace, ...rest } = l.json; l = { ...l, json: rest } }
  return compareResponses(l, n, gp).diffs
}
/** ما يُبنى فوق البذور من مسارات Laravel نفسها */
async function history() {
  const must = async (step, as) => { const r = await hit(L, { json: true, ...step }, as); if (r.status >= 300 && r.status !== 302) throw new Error(`history ${step.path}: ${r.status} ${r.text.slice(0, 300)}`); return r.json }
  const item = (p, qty = 1, x = {}) => ({ id: id[p], name: p, qty, ...x })
  const till = 'c5_fin@till1#seed'
  await must({ path: '/pos/checkout', body: { items: [item('p_ribbon', 3)], payment_method: 'نقدي' } }, till)
  id.held = (await must({ path: '/pos/hold', body: { items: [item('p_rose', 2, { note: 'بلا شوك' }), item('p_disc')], customer: 'سالم العبري', coupon_code: 'C5PCT' } }, till)).id
  id.saved = (await must({ path: '/pos/hold', body: { items: [item('p_box', 1, { variant_id: id.v_s, addons: [{ addon_id: id.a_wrap, qty: 2 }] })], kind: 'save' } }, till)).id
  id.held2 = (await must({ path: '/pos/hold', body: { items: [item('p_vase')] } }, 'c5_b2@till2#seed')).id
  id.heldb = null
}

const t0 = performance.now()
export const lap = (what) => process.env.C5_TIME && console.log(`# ${what}: ${((performance.now() - t0) / 1000).toFixed(1)}s`)
export async function world(actors, work) {
  if ((await q("select 1 from information_schema.schemata where schema_name = 'c5_base'")).length) { await original.adopt(); await original.restoreBaseline(); console.log('# استُعيدت القاعدة من تشغيلٍ لم يكتمل') }
  await original.createBaseline()
  try {
    const p = spawnSync('php', [resolve(POC, 'c5/seed.php')], { encoding: 'utf8', maxBuffer: 1 << 26 })
    if (p.status !== 0) throw new Error('seed: ' + (p.stderr + p.stdout).slice(0, 1500))
    ;({ id, cookies } = JSON.parse(p.stdout.slice(p.stdout.indexOf('{'))))
    lap('seed')
    await history()
    lap('history')
    const byUser = new Map(); for (const a of actors) { const w = a.replace(/^support:/, '').split(/[@#]/)[0]; byUser.set(w, [...(byUser.get(w) ?? []), a]) }
    const groups = [...byUser.values()]
    for (let i = 0; i < groups.length; i += 6) await Promise.all(groups.slice(i, i + 6).map(async (g) => { for (const a of g) await actor(a) }))
    lap('logins')
    await state.createBaseline()
    lap('baseline')
    return await work()
  } finally {
    lap('work')
    await original.restoreBaseline(); await original.dropBaseline(); await state.dropBaseline(); await db.end()
  }
}
