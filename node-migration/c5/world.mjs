// C5 — عالمُ الاختبار: تُلتقط القاعدةُ كما هي (c5_base)، ثمّ يُزرع القسمُ بنماذج Laravel ومساراته (c5/seed.php ثمّ بيعٌ وتعليقٌ من /pos على Laravel)، وتُلتقط أساسًا
// للسيناريوهات، وتعود كما كانت عند الانتهاء. الفاعل: ‎مستخدم‎ أو ‎مستخدم@جهاز‎، و«support:مستخدم» جلسةُ دعم.
import { createHmac } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import http from 'node:http'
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
// لكلّ نظامٍ وصيغةٍ نصُّها: القاموسُ في HTML يُهرَّب غيرَ تهريبه في JSON
function lighten(base, text) {
  const at = text.indexOf(MARK)
  if (at < 0) return text
  if (text[0] === '<') base += ' html'
  dict[base] ??= chunkAt(text, at)
  return text.startsWith(dict[base], at) ? text.slice(0, at) + '"translations":"«dict»"' + text.slice(at + dict[base].length) : text
}
export const dictDiffs = () => ['', ' html'].flatMap((k) => (dict[L + k] && dict[N + k] ? deepDiff(JSON.parse(`{${dict[L + k]}}`), JSON.parse(`{${dict[N + k]}}`)) : []))
let version = null
export const limit = { node: 60000 }
/** ‎fetch‎ يُسقط ترويسة Host بصمت: ما يُطلب بمضيفٍ بعينه يُرسل بـnode:http */
const named = (url, { method, body, headers }) => new Promise((done, fail) => {
  const r = http.request(url, { method, headers }, async (res) => { try { const all = []; for await (const b of res) all.push(b); done(new Response([204, 304].includes(res.statusCode) ? null : Buffer.concat(all), { status: res.statusCode, headers: Object.entries(res.headersDistinct).flatMap(([k, v]) => v.map((x) => [k, x])) })) } catch (e) { fail(e) } })
  r.on('error', fail); r.end(body)
})
/** كـfetchPage في auto/lib بالشكل نفسه، بقاموسٍ مخفَّف */
export async function fetchPage(base, jar, path, { xhr = false, method = 'GET', body, headers = {} } = {}) {
  const h = { Accept: xhr ? 'text/html, application/xhtml+xml' : 'text/html', ...(jar ? { Cookie: jar.ck() } : {}), ...headers }
  if (xhr) {
    if (base === L) version ??= JSON.parse((await (await fetch(L + '/login')).text()).match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)[1]).version
    Object.assign(h, { 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', 'X-Inertia-Version': base === L ? version : '1' })
  }
  const r = await (headers.Host ? named : fetch)(base + path, { method, body, redirect: 'manual', signal: AbortSignal.timeout(base === N ? limit.node : 60000), headers: h })
  const text = lighten(base, await r.text()), ct = (r.headers.get('content-type') ?? '').split(';')[0]
  const parse = (t) => { try { return JSON.parse(t) } catch { return null } }
  const page = xhr && ct === 'application/json' ? parse(text) : ct === 'text/html' ? parse(text.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)?.[1] ?? 'x') : null
  const loc = r.headers.get('location'), kept = {}
  for (const k of ['content-type', 'content-disposition', 'x-inertia', 'x-inertia-location', 'cache-control', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'x-ratelimit-limit', 'x-ratelimit-remaining']) { const v = r.headers.get(k); if (v !== null) kept[k] = v }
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
const SIGNED = /^v1\.([\w-]+)\.[\w-]{43}$/, SEALED = /^([\w-]+)\.[0-9a-f]{32}$/
/** ما فيه لحظةٌ أو توقيعٌ يُقارَن معناه: تذكرةُ الصندوق، وختمُ الكتالوج، وساعةُ التغذية */
const open = (v, k = '') => typeof v === 'string'
  ? SIGNED.test(v) ? { ticket: { ...JSON.parse(Buffer.from(SIGNED.exec(v)[1], 'base64url')), n: '«n»', iat: 0, exp: 0, srv: 0 } } : k === 't' && SEALED.test(v) ? { seal: { ...JSON.parse(Buffer.from(SEALED.exec(v)[1], 'base64url')), c: 0 } } : k === 'updated_at' && /^\d\d:\d\d:\d\d$/.test(v) ? '«time»' : (k === 'from_at' || k === 'to_at') && Math.abs(Date.parse(v.replace(' ', 'T') + '+04:00') - Date.now()) < 3e5 ? '«الآن»' : k === 'lastSeen' && /second|ثاني|ثوان/.test(v) ? '«ثوانٍ»' : v
  // أصنافُ الموسم في Laravel بلا ORDER BY (ترتيبُ الخطّة): تُقارَن مجموعةً
  // أوراقُ البوتيك تُرتَّب بالشهر وحده في Laravel (C5-12): ورقتا الشهر الواحد بأيّ ترتيب، والشهورُ بترتيبها
  : k === 'history' && Array.isArray(v) && v.every((x) => x?.period && x.id) ? v.map((x) => open(x)).sort((a, b) => (a.period === b.period ? a.id - b.id : 0))
  : k === 'product_ids' && Array.isArray(v) ? [...v].sort((a, b) => a - b) : Array.isArray(v) ? v.map((x) => open(x)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([n, x]) => [n, open(x, n)])) : v
/** APP_DEBUG مفعَّلٌ في المرجع وحده: يزيد على رسالة الخطأ أثرَها. وعطبُ 500 يُقارَن حالُه لا نصُّه */
export function compare(l, n, gp) {
  if (l.status === 500 && n.status === 500) return []
  if (l.json?.trace && l.json.exception) { const { exception, file, line, trace, ...rest } = l.json; l = { ...l, json: rest } }
  const read = (r) => ({ ...r, json: r.json ? open(r.json) : r.json, page: r.page?.props ? { ...r.page, props: open(r.page.props) } : r.page })
  return [...compareResponses(read(l), read(n), gp).diffs, ...(l.page && n.page && l.text[0] === '<' && n.text[0] === '<' ? deepDiff(shell(l.text), shell(n.text)).map((d) => ({ ...d, path: 'الغلاف' + d.path })) : [])]
}
/**
 * غلافُ صفحة HTML (compareResponses يقارن خصائصَ الصفحة وحدها): اللغةُ والاتّجاه والعنوان والوسومُ ورمزُ CSRF ومجموعةُ المسارات وجدولُها.
 * SHARED: ما ينقص القالبَ المشترك `resources/views/inertia_layout.edge` (الأيقوناتُ وتطبيقُ الشاشة الرئيسيّة) — مكتوبٌ في C5-8 والسطرُ المطلوب في PROGRESS §8؛ لا يُقارَن حتى يُدمج.
 */
const SHARED = new Set(['theme-color', 'mobile-web-app-capable', 'apple-mobile-web-app-capable', 'apple-mobile-web-app-title', 'apple-mobile-web-app-status-bar-style'])
export function shell(html) {
  const head = html.slice(0, html.indexOf('</head>')), at = head.indexOf('const Ziggy'), open = head.indexOf('{', at)
  let end = open, depth = 0, inside = false
  for (; at >= 0; end++) { const ch = head[end]; if (inside) { if (ch === '\\') end++; else if (ch === '"') inside = false } else if (ch === '"') inside = true; else if (ch === '{') depth++; else if (ch === '}' && !--depth) break }
  const ziggy = at < 0 ? null : JSON.parse(head.slice(open, end + 1))
  if (ziggy) Object.assign(ziggy, { url: ziggy.url.replace(/:\d+$/, ''), port: typeof ziggy.port })
  return {
    html: head.match(/<html[^>]*>/)?.[0], title: head.match(/<title[^>]*>([^<]*)/)?.[1], charset: head.match(/<meta charset="([^"]+)"/)?.[1],
    meta: Object.fromEntries([...head.matchAll(/<meta name="([^"]+)" content="([^"]*)"/g)].filter((m) => !SHARED.has(m[1])).map((m) => [m[1], m[2]])), names: ziggy && Object.keys(ziggy.routes).join(' '), ziggy,
    body: html.match(/<body[^>]*>/)?.[0], root: html.match(/<div id="app"[^>]*>/)?.[0],
  }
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
  // فاتورةٌ بكلّ أنواع البنود: مقاسٌ بوصفة، إضافاتٌ (منها ما يُخصم من الرفّ)، إضافةٌ وحدها، طلبٌ مخصّص بموادّ وحقول، وكوبونٌ وعميل
  await q(`insert into custom_order_templates (id, business_id, name, name_en, modes, default_mode, allow_components, allow_addons, active, sort_order) values (801, 1, 'باقة مخصّصة', 'Custom bouquet', '["value","budget"]', 'value', true, true, true, 0), (802, 1, 'بلا موادّ', null, '["value"]', 'value', false, false, true, 1)`)
  await q(`insert into custom_order_fields (id, template_id, label, label_en, type, required, internal, active, sort_order) values (811, 801, 'اللون', 'Colour', 'select', true, false, true, 1), (812, 801, 'ملاحظة المنسّق', null, 'long_text', false, true, true, 2), (813, 801, 'ألوان الشريط', null, 'multi_select', false, false, true, 3), (814, 801, 'طول', 'Length', 'number', false, false, true, 4), (815, 801, 'مغلّف', null, 'checkbox', false, false, true, 5)`)
  await q(`insert into custom_order_field_options (id, field_id, label, label_en, active, sort_order) values (821, 811, 'أحمر', 'Red', true, 1), (822, 811, 'أبيض', null, true, 2), (823, 813, 'ذهبيّ', null, true, 1), (824, 813, 'فضّيّ', 'Silver', true, 2)`)
  id.custom = { template_id: 801, mode: 'value', price: 14.5, base_value: 10, fields: [{ field_id: 811, value: 821 }, { field_id: 812, value: ' بهدوء ' }, { field_id: 813, value: [823, 824] }, { field_id: 814, value: '12.50' }, { field_id: 815, value: true }], components: [{ product_id: id.p_rose, quantity: 2.5 }, { product_id: id.p_ribbon, quantity: 1, restockable: true, kind: 'packaging' }] }
  // كشاشة الصندوق: تُرسل مجموعَها، ومن 422 تأخذ الصحيحَ وتؤكّده
  const sell = async (body, as = till) => { const r = await hit(L, { json: true, path: '/pos/checkout', body: { expected_total: 0, ...body } }, as); return must({ path: '/pos/checkout', body: { ...body, expected_total: r.json.totals.total } }, as) }
  id.rich = (await sell({
    items: [item('p_box', 2, { variant_id: id.v_s, addons: [{ addon_id: id.a_wrap, qty: 2 }, { addon_id: id.a_vase }] }), item('p_disc', 3, { note: 'اكتب «شكرًا»' }), { addon_id: id.a_vase, name: 'مزهريّة', qty: 1 }, { name: 'custom', qty: 1, custom: id.custom, addons: [{ addon_id: id.a_wrap, qty: 1 }] }, item('p_exempt'), item('p_card', 1, { note: 'كلّ عامٍ وأنت بخير' })],
    payment_method: 'بطاقة', customer: 'سالم العبري', customer_id: id.cu_plain, coupon_code: 'C5FIX', client_uuid: 'seed-uuid', delivery_fee: 1.25, fulfillment_type: 'delivery', recipient_name: 'ليلى', recipient_phone: '99990000', scheduled_for: '2027-01-05T10:30', occasion_type: 'birthday', card_message: 'كلّ عام', sender_name: 'سالم', delivery_address: 'الخوير',
  })).invoice
  id.heldcustom = (await must({ path: '/pos/hold', body: { items: [{ name: 'custom', qty: 2, custom: id.custom }, item('p_rose', 1, { season_id: id.s_now })] } }, till)).id
}

const t0 = performance.now()
export const lap = (what) => process.env.C5_TIME && console.log(`# ${what}: ${((performance.now() - t0) / 1000).toFixed(1)}s`)
export async function world(actors, work) {
  if ((await q("select 1 from information_schema.schemata where schema_name = 'c5_base'")).length) { await original.adopt(); await original.restoreBaseline(); console.log('# استُعيدت القاعدة من تشغيلٍ لم يكتمل') }
  await original.createBaseline()
  try {
    const p = spawnSync('php', [resolve(POC, 'c5/seed.php')], { encoding: 'utf8', maxBuffer: 1 << 26 })
    if (p.status !== 0) throw new Error('seed: ' + (p.stderr + p.stdout).slice(0, 1500))
    // خرج بصفرٍ بلا JSON (وجدها C8 في فتحةٍ نظيفة): يُقال السببُ بدل خطأ التحليل
    if (!p.stdout.includes('{')) throw new Error(`seed: خرج بصفرٍ بلا JSON — stderr: ${p.stderr.slice(0, 1500) || '«فارغ»'} stdout: ${p.stdout.slice(0, 300) || '«فارغ»'}`)
    ;({ id, cookies } = JSON.parse(p.stdout.slice(p.stdout.indexOf('{'))))
    lap('seed')
    await history()
    // آخرُ ظهورٍ يُكتب مرّةً في الدقيقة: يُزاح عن الحدّ كي لا يعبُره الاختبارُ بين النظامين (ولمن ظهر لتوّه: till/seen-now)
    await q(`update pos_devices set last_seen_at = now() at time zone 'Asia/Muscat' - interval '150 minutes' where last_seen_at > now() at time zone 'Asia/Muscat' - interval '5 minutes'`)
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
