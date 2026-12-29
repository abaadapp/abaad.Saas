// C12 — سيناريو كتابة (نمط C4): الخطواتُ نفسها على Laravel ثمّ Node من لقطةٍ واحدة؛ يُقارَن الردّ وصفُّ الجلسة وكلُّ جدولٍ وعمود، ونصُّ أعمدة JSON حرفًا، وختمُ LiveStamp، وما يسأله probe.
import { again } from '../auto/again.mjs'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mails, sink } from '../c10/sink.mjs'
import { canon, compareResponses, gaps } from '../auto/lib.mjs'
import { gate, gateRace, raced } from '../auto/gate.mjs' // الأوقاتُ والروابط: بوّابةٌ واحدة لكلّ الأقسام
import { unzip } from '../c2/unzip.mjs'
import { actor, fetchPage, L, N, patch, payload, q, state } from './world.mjs'
import { issuedShape } from './issued.mjs'
const bcrypt = createRequire(resolve(import.meta.dirname, '../server/package.json'))('bcryptjs')
const gp = gaps(), NOISE = gp.db_noise.map((x) => x.table)
let base = null
const HEX64 = (v) => (/^[0-9a-f]{64}$/.test(v) ? '«hash»' : v), B64 = (v) => (/^eyJ[\w+/=]{150,}$/.test(v) ? '«enc»' : v)
const SECRET = { payload: (v) => v.replace(/"uuid":"[0-9a-f-]{36}"/, '"uuid":"«uuid»"').replace(/"createdAt":\d{10}/, '"createdAt":«unix»'), logo: (v) => v.replace(/^logos\/[0-9A-Za-z]{40}\./, 'logos/«random40».'), token: (v) => (/^(h[0-9a-f]{31}|[0-9A-Za-z]{32})$/.test(v) ? '«token»' : v), token_hash: HEX64, idempotency_key: HEX64, share_token_hash: HEX64, share_token_enc: B64, token_enc: B64, code: (v) => v.replace(/^addon_[0-9a-hjkmnp-tv-z]{26}$/, '«code»'), description: (v) => ARCHIVE(v).replace(/addon_[0-9a-hjkmnp-tv-z]{26}/, '«code»'), password: (v) => (/^\$2y\$12\$.{53}$/.test(v) ? '«bcrypt»' : v), value: (v) => v.replace(/^platform\/[0-9A-Za-z]{40}\./, 'platform/«random40».'), remember_token: (v) => (/^\w{60}$/.test(v) ? '«remember»' : v), sha256: HEX64, pdf_sha256: HEX64, path: (v) => v.replace(/-[0-9a-f]{8}\.pdf$/, '-«random8».pdf').replace(/\/[0-9A-Za-z]{40}(\.|$)/, '/«random40»$1'), reference: (v) => (!hourly ? v : v.replace(/^(SHR-\d{14}|EXP)-\d{3,4}$/, '$1-«random3»')), ref: (v) => (/^[0-9A-HJKMNP-TV-Z]{26}$/.test(v) ? '«ulid»' : v) }
const DAY = 86400000
/**
 * «الآن» = ما كُتب منذ بدأ هذا التشغيل (`began`)، لا ما قرُب من ساعة الحائط: صفُّ البذرة أقدمُ منه دائمًا فتُقارَن قيمتُه حرفًا مهما طال التشغيل.
 * و«الآن + ن يومًا» كذلك بعد طرح الأيّام.
 */
let began = 0
const fresh = (at) => { const from = began, to = Date.now() + 1000, days = Math.round((at - to) / DAY), rest = at - days * DAY; return rest >= from && rest <= to ? days : null }
/** `hourly` ‏(سيناريو العرض التجريبيّ): لحظةٌ كُتبت «الآن ناقص ن ساعة» */
let hourly = false
const hour = (v) => { if (/:[0-5][05]:00$/.test(v)) return v /* موعدٌ مبذورٌ بعينه (10:15:00) لا «الآن ناقص ساعات» */; const at = Date.parse(v + '+04:00'), h = Math.round((Date.now() - at) / 3600000); for (const k of [h, h + 1]) if (k > 0 && k < 72 && fresh(at + k * 3600000) === 0) return `«now-${k}h»`; return v }
/** `last_login_at` في المتجر التجريبيّ `now()->subDays(n)` لا موعدٌ مبذور (DemoStore.php:458): ثانيتُه الصفرُ مصادفة، واحدةٌ من ستّين */
const login = (v) => { const at = Date.parse(v + '+04:00'), days = hourly ? fresh(at) : null; return days ? `«now${days}d»` : hourly && fresh(at + 3 * 3600000) === 0 ? '«now-3h»' /* والكاشيرُ ‎now()->subHours(3)‎ (DemoStore.php:427) */ : null }
const moment = (v) => { const days = fresh(Date.parse(v + '+04:00')); if (hourly && days && (Math.abs(days) > 3 ? v.endsWith(':00') : /:[0-5][05]:00$/.test(v))) return v /* متجرٌ تجريبيّ: موعدٌ مبذورٌ (10:15:00) صادف دقيقةَ التشغيل قبل أيّامٍ أو بعدها؛ يُقارَن حرفًا، فلا يُخفي القناعُ فرقًا */; return days === null && hourly ? hour(v) : days === null ? v : days ? `«now${days > 0 ? '+' : ''}${days}d»` : '«now»' }
/** ملفُّ PDF: يُقارَن صفُّه ومسارُه ووقتُه؛ وبصمتُه وحجمُه للمحرّك (mPDF أمام Chromium) */
/** اسمُ أرشيف الحذف وقتُه وبصمتُه (والوقتُ داخله) */
const ARCHIVE = (v) => v.replace(/(business-purges\/\d+)-\d{8}-\d{6}\.zip checksum [0-9a-f]{16}/, '$1-«وقت».zip checksum «بصمة»')
const stable = (r) => { const row = 'reserved_at' in r && 'available_at' in r ? { ...r, available_at: '«unix»', created_at: '«unix»' } : r; return Object.fromEntries(Object.entries(row.mime === 'application/pdf' && row.kind ? { ...row, size: '«bytes»' } : row).map(([k, v]) => [k, typeof v !== 'string' ? v : SECRET[k] ? SECRET[k](v) : /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(v) ? ((k === 'last_login_at' || (/^(ordered|received)_at$/.test(k) && 'supplier_id' in row) /* أمرُ شراءٍ ‎now()->subDays(i % 20)‎ ووصولُه بعده بثلاثة (DemoStore.php:630)، لا موعدٌ مبذور */) && login(v)) || moment(v) : v])) }
let jsonCols = null
/** نصُّ أعمدة JSON كما كُتب (jsonb يُخفي ترتيب المفاتيح وصيغة الأعداد) */
async function texts(delta) {
  jsonCols ??= await q(`select table_name t, column_name c from information_schema.columns where table_schema = 'public' and data_type = 'json'`)
  const out = {}
  for (const { t, c } of jsonCols) { const ids = [...(delta[t]?.inserted ?? []), ...(delta[t]?.updated ?? []).map((u) => u.after)].map((r) => r.id); if (ids.length) out[`${t}.${c}`] = (await q(`select "${c}"::text v from "${t}" where id = any($1) order by id`, [ids])).map((r) => r.v) }
  return out
}
async function delta() {
  const raw = await state.deltaOf(base, await state.dumpState(NOISE)), out = {}
  const by = (f) => (a, b) => (f(a).id ?? 0) - (f(b).id ?? 0) // ترتيبُ الصفوف في الكومة لا معنى له
  for (const [t, d] of Object.entries(raw)) d.inserted.sort(by((r) => r)), d.updated.sort(by((u) => u.after)), d.deleted.sort(by((r) => r)), out[t] = { inserted: d.inserted.map((r) => stable(r)), updated: d.updated.map((u) => ({ before: u.before, after: stable(u.after) })), deleted: d.deleted }
  return { rows: out, texts: await texts(raw) }
}
const kept = async (jar) => clean(jar?.sid ? await payload(jar.sid) : null)
/** ‎route()‎ في المتحكّمات المولَّدة من مضيف الطلب كما في Laravel؛ والنظامان في الاختبار على منفذين: يُقارَن الرابطُ بعد ردّه إلى مضيفٍ واحد (نمط C16) */
const oneHost = (text) => text.replaceAll(new URL(N).host, new URL(L).host).replaceAll(encodeURIComponent(new URL(N).host), encodeURIComponent(new URL(L).host))
const clean = (p) => {
  if (!p) return p
  const { _previous, _token, ...rest } = p
  if (rest.issued_password) rest.issued_password = issuedShape(rest.issued_password)
  if (rest._flash) rest._flash = { ...rest._flash, old: [...(rest._flash.old ?? []), ...(rest._flash.new ?? [])].sort(), new: [] }
  return JSON.parse(oneHost(canon(rest)).replace(/(sign|platform-invoice|quote|i)\\?\/[0-9A-Za-z]{32,48}/g, '$1/«token»'))
}
export const xsrf = (jar) => (jar?.c['XSRF-TOKEN'] ? decodeURIComponent(jar.c['XSRF-TOKEN']) : '')
async function send(baseUrl, step, dflt) {
  if (step.run) step = { ...step, path: step.path.replace('{run}', (await q('select ' + step.run + ' v'))[0].v ?? 0) } // رقمُ صفٍّ كُتب في خطوةٍ سابقة
  const jar = step.as === null ? null : await actor(step.as ?? dflt)
  const headers = { Referer: L + (step.from ?? '/super-admin/businesses'), ...(step.csrf === false ? {} : { 'X-XSRF-TOKEN': xsrf(jar) }), ...step.headers }
  let body = step.body
  if (step.form) body = new URLSearchParams(step.form)
  else if (step.multipart) { body = new FormData(); for (const [k, v] of Object.entries(step.multipart)) v?.bytes ? body.append(k, new Blob([v.bytes], { type: v.type }), v.name) : body.append(k, v) }
  else if (body !== undefined) { body = JSON.stringify(body); headers['Content-Type'] = 'application/json' }
  if (step.digest) { const r = await fetch(baseUrl + step.path, { redirect: 'manual', headers: { Cookie: jar.ck(), Accept: 'text/html' } }), buf = Buffer.from(await r.arrayBuffer()); return { status: r.status, location: null, ctype: 'application/json', headers: {}, text: '', bytes: buf.length, page: null, ms: 0, notPorted: r.headers.get('x-t5-not-ported'), json: r.status === 200 ? { body_sha: createHash('sha256').update(buf).digest('hex'), body_size: buf.length, name: r.headers.get('content-disposition') } : null } }
  if (step.sheet) { // ملفُّ Excel: أجزاؤه نصًّا (الضغطُ وتاريخُ الحاوية وحدهما يختلفان) وترويساتُه وكعكةُ التنزيل
    const r = await fetch(baseUrl + step.path, { redirect: 'manual', headers: { Cookie: jar.ck(), Accept: 'text/html' } }), buf = Buffer.from(await r.arrayBuffer())
    const parts = r.status === 200 ? Object.fromEntries([...unzip(buf)].map(([k, v]) => [k, v.replace(/\d{4}-\d\d-\d\d(T| )\d\d:\d\d(:\d\d(Z|\+04:00)?)?/g, '«الآن»')])) : null, h = (k) => r.headers.get(k)
    return { status: r.status, location: null, ctype: 'application/json', headers: {}, text: '', bytes: buf.length, page: null, ms: 0, notPorted: h('x-t5-not-ported'), json: { parts, type: parts && h('content-type'), name: h('content-disposition'), length: parts && Number(h('content-length')) === buf.length, cookie: r.headers.getSetCookie().filter((c) => c.startsWith('download_token')).map((c) => c.replace(/expires=[^;]+/i, 'expires=«»').replace(/max-age=5[89]\b/i, 'max-age=60') /* Laravel يحسبها وقتَ كتابة الردّ: دقيقةٌ إلّا ما مضى منذ صُنعت */.toLowerCase().split('; ').sort().join('; ')) } }
  }
  return fetchPage(baseUrl, jar, step.path, { xhr: step.xhr !== false && !step.headers?.Accept, method: step.method ?? 'POST', body, headers })
}
/**
 * `fault`: عطلُ كتابةٍ في القاعدة نفسها، يقع على الجهتين سواء — مُشغّلٌ على جدولٍ يرفض أوّلَ `times` كتابة (العدّادُ متسلسلةٌ لا يعيدها التراجع).
 * `code` ‏23505 = تصادمُ قيدٍ فريد (retry/attempt)، و23514 = عطلٌ لا يُتوقَّع (500، ولا يُكتب شيء)
 */
const plantFault = ({ table, on = 'insert', when = '', times = 1e9, code = '23514' }) => q(`create sequence c12_faults;
  create function c12_fault() returns trigger language plpgsql as $$ begin if nextval('c12_faults') <= ${times} then raise exception 'c12 fault' using errcode = '${code}'; end if; return new; end $$;
  create trigger c12_fault before ${on} on "${table}" for each row ${when ? `when (${when})` : ''} execute function c12_fault()`)
/** ما قيل بعد هذه الخطوة نفسِها (شريطٌ وأخطاء): الخطوةُ التالية تمحوه من الجلسة فلا يظهر في مقارنتها الأخيرة */
async function words(step, def) {
  const as = step.as ?? def.as
  if (step.parallel || !as) return null
  const p = await payload((await actor(as)).sid)
  return p && { toast: p.toast ?? null, errors: p.errors?.default?.messages ?? null, link: p.agreement_link ? 1 : 0 }
}
/** عاملُ الطابور الحقيقيّ عند Laravel، مهمّةً واحدة: الصفُّ كتبه أيُّ النظامين، والتنفيذُ واحد */
const worker = () => execFileSync('php', ['artisan', 'queue:work', '--once', '--queue=default', '--tries=1'], { cwd: resolve(import.meta.dirname, '../laravel-ref'), stdio: 'ignore', timeout: 120000 })
/** ما وصل المستقبِل: الرمزُ يُحجب بعد أن يُطابَق ببصمته المحفوظة */
async function posted() {
  const [otp] = await q('select otp_hash from password_recovery_otps order by id desc limit 1')
  return mails.map((m) => { const code = />(\d{6})</.exec(m.html)?.[1]; return { ...m, html: m.html.replace(code ?? '\0', '«code»'), opens: Boolean(code && otp && bcrypt.compareSync(code, otp.otp_hash.replace(/^\$2y/, '$2b'))) } })
}
// `{ sql }` خطوةٌ بين طلبين: ما يفعله عاملٌ أو شاشةٌ أخرى بينهما
export async function side(baseUrl, def) {
  hourly = Boolean(def.hourly)
  await state.restoreBaseline()
  // C12-2: Laravel يقرأ طلبات الملحق بلا ORDER BY فيخرج ترتيبُ الصفحة، ويبدّله autovacuum بين تشغيلٍ وآخر. حالةٌ فيزيائيّةٌ واحدة قبل كلّ سيناريو تجعله حتميًّا، والمقارنةُ تبقى كاملة
  await q('vacuum full addon_orders')
  if (def.before) for (const sql of [def.before].flat()) await q(sql)
  await q('vacuum full plans'); await q('vacuum full subscription_addons') // باقاتٌ متساويةُ السعر يرتّبها Laravel بسعرها وحدَه: ترتيبُها ترتيبُ الصفحة، وautovacuum يبدّله بين الجهتين
  if (def.session) await patch((await actor(def.as)).sid, def.session)
  base = await state.dumpState(NOISE)
  began = Math.floor(Date.now() / 1000) * 1000 - (def.ago ?? 0) * 1000 // `ago`: السيناريو نفسُه كتب صفًّا عمرُه ثوانٍ من «الآن»؛ أعمدةُ Laravel بدقّة الثانية
  if (def.logoOf) { const d = resolve(import.meta.dirname, '../laravel-ref/storage/app/public/logos'); mkdirSync(d, { recursive: true }); writeFileSync(resolve(d, 'c12-old.png'), 'x') }
  const stamps = () => q("select key, value from cache where key like '%live-stamp:%' order by key")
  // `old`: ملفٌّ على القرص العامّ قبل الطلب، ويُقال أبقي بعده
  const oldFile = def.old && resolve(import.meta.dirname, '../laravel-ref/storage/app/public', def.old)
  if (oldFile) { mkdirSync(resolve(oldFile, '..'), { recursive: true }); writeFileSync(oldFile, 'x') }
  const stamped = new Map((await stamps()).map((r) => [r.key, r.value])), replies = [], said = []
  if (def.fault) await plantFault(def.fault)
  const mail = def.mail === 'taken' ? await sink(Number(process.env.C12_SMTP)) : null; mails.length = 0 // `mail`: ‏'taken' يستقبله مستقبِلٌ على هذا الجهاز، و'refused' لا أحدَ على المنفذ
  try { for (const step of def.steps) if (step.sql) await q(step.sql); else if (step.do) await step.do(q); else if (step.work) worker(); else { replies.push(step.parallel ? await Promise.all(step.parallel.map((s) => send(baseUrl, s, def.as))) : await send(baseUrl, step, def.as)); said.push(await words(step, def)) } } finally { if (def.fault) await q('drop function if exists c12_fault() cascade; drop sequence if exists c12_faults') }
  for (const r of replies.flat()) settle(r)
  if (def.mail) { mail?.close(); replies.push({ status: 200, headers: {}, text: '', page: null, json: await posted() }) }
  if (def.logoOf) { // `logoOf`: شعارُ الشركة على القرص — أبعادُه، وهل بقي ملفُّه السابق (logos/c12-old.png)
    const disk = resolve(import.meta.dirname, '../laravel-ref/storage/app/public'), { logo } = (await q(`select logo from businesses where id = ${def.logoOf}`))[0], f = logo && resolve(disk, logo), png = f && existsSync(f) ? readFileSync(f) : null
    replies.push({ status: 200, headers: {}, text: '', page: null, json: { kept: existsSync(resolve(disk, 'logos/c12-old.png')), size: png && png.subarray(1, 4).toString() === 'PNG' ? [png.readUInt32BE(16), png.readUInt32BE(20)] : png && 'غيرُ PNG' } })
  }
  if (oldFile) replies.push({ status: 200, headers: {}, text: '', page: null, json: { kept: existsSync(oldFile) } })
  // `opens`: كلمةُ المرور المكتوبة تفتح الحسابَ فعلًا (البصمةُ نفسُها محجوبةٌ في مقارنة الصفوف)
  if (def.opens) { const [u] = await q('select password from users where email = $1', [def.opens[0]]); replies.push({ status: 200, headers: {}, text: '', page: null, json: { opens: bcrypt.compareSync(def.opens[1], u.password.replace(/^\$2y/, '$2b')) } }) }
  const sessions = {}
  for (const who of new Set(def.steps.filter((s) => s.path || s.parallel).flatMap((s) => s.parallel ?? [s]).map((s) => s.as ?? def.as))) if (who) sessions[who] = await kept(await actor(who))
  return { replies, said, sessions, ...(await delta()), raw: state.raw(), live: (await stamps()).filter((r) => stamped.get(r.key) !== r.value).map((r) => `${r.key} ${/^s:(\d+):"(\d{13,25})";$/.exec(r.value)?.[1]}`), probe: def.probe ? await q(def.probe) : null, entered: def.entered ? (await q(def.entered)).map((r) => ({ user_id: r.user_id, payload: clean(JSON.parse(Buffer.from(r.payload, 'base64').toString('utf8'))) })) : null }
}
const VOLATILE = /^(id|.*_id|number|client_label|open_key)$/
const loose = (rows, ignore = []) => Object.fromEntries(Object.entries(rows).map(([t, d]) => [t, Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v.map((r) => JSON.stringify(Object.fromEntries(Object.entries(r.after ?? r).filter(([c]) => !VOLATILE.test(c) && !ignore.includes(c))))).sort()]))]))
/** `without`: جداولُ يُصرَّح باستثنائها بسببٍ (دَين مرئيّ) */
export const run = again(async (def) => { const l = await side(L, def), n = await side(N, def); return raced(def, compare(def, l, n), async () => compare(def, await side(L, def), n)) })
/** رموزُ الروابط والمعرّفاتُ العشوائيّة ووقتُ «الآن» في ردود JSON: يُقارَن موضعُها وطولُها لا قيمتُها */
function settle(r) {
  if (r?.page?.props?.notifications?.items) for (const i of r.page.props.notifications.items) i.time = String(i.time).replace(/^(منذ|قبل)[^·]*|^[^·]* ago/, '«منذ»') // وقتُ الجرس النسبيّ يبرهنه T12، وثوانيه لا تتطابق بين تشغيلين
  for (const k of ['json', 'page']) if (r?.[k]) r[k] = settled(r[k])
}
/** وقتٌ بدقّة الدقيقة كما تعرضه الصفحات: دقيقةٌ وقعت منذ بدأ التشغيل */
const minuteNow = (v) => { const at = Date.parse(v.replace(' ', 'T') + ':00+04:00'); return at >= began - (began % 60000) && at <= Date.now() }
function settled(v) {
  return JSON.parse(oneHost(JSON.stringify(v)).replace(/"(\d{4}-\d\d-\d\d \d\d:\d\d)"/g, (all, m) => (minuteNow(m) ? '"«الدقيقة»"' : all)).replace(/(sign|platform-invoice|q|i)(\\?\/)([0-9A-Za-z]{48}|[0-9A-Za-z]{32})(?=["?])/g, (_m, a, b, t) => `${a}${b}«token${t.length}»`).replace(/"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\+04:00|\.000000Z)"/g, (v) => (fresh(Date.parse(JSON.parse(v))) === 0 ? '"«now»"' : v)).replace(/"ref":"01[0-9A-HJKMNP-TV-Z]{24}"/g, '"ref":"«ulid»"').replace(/(%2Fq%2F|%2Fi%2F)[0-9A-Za-z]{48}/g, '$1«token48»').replace(/(sign%2F)[0-9A-Za-z]{32}/g, '$1«token32»'))
}
/** `mask`: مفاتيحُ تُحجب قيمُها في الصفوف والردود معًا — استثناءٌ مصرَّحٌ به بسببه في السيناريو */
const masked = (v, keys) => (Array.isArray(v) ? v.map((x) => masked(x, keys)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, keys.includes(k) ? '«محجوب»' : masked(x, keys)])) : v)
/** C12-1 وC12-6: سطرا سجلٍّ يكتبهما Laravel أو لا يكتبهما بحسب سباق الأرشفة — يُحذفان من الجانبين في السيناريو الذي يصرّح بـ`archiveRace` وحده */
const ARCHIVE_RACE = /^أصلُ الفاتورة .* المحفوظ ضاع|^تعذّرت أرشفة ملفّ الوثيقة/
/** `sets`: مصفوفاتٌ يقرؤها Laravel بلا ORDER BY (C12-2) — تُقارَن مجموعةً، بأعضائها كلِّها */
const sorted = (v, keys) => (Array.isArray(v) ? v.map((x) => sorted(x, keys)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, keys.includes(k) && Array.isArray(x) ? [...x].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)) : sorted(x, keys)])) : v)
export function compare(def, l, n) {
  if (def.sets) for (const r of [...l.replies, ...n.replies].flat()) if (r.page) r.page = sorted(r.page, def.sets)
  if (def.mask) for (const s of [l, n]) { s.rows = masked(s.rows, def.mask); for (const r of s.replies.flat()) { if (r.json) r.json = masked(r.json, def.mask); if (r.page) r.page = masked(r.page, def.mask) } }
  const diffs = [], parallel = def.steps.some((s) => s.parallel)
  const eq = (what, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) diffs.push({ what, laravel: a, node: b }) }
  for (const t of def.without ?? []) for (const s of [l, n]) { delete s.rows[t]; for (const k of Object.keys(s.texts)) if (k.startsWith(t + '.')) delete s.texts[k] }
  if (def.fault) for (const s of [l, n]) s.sessions = JSON.parse(JSON.stringify(s.sessions).replace(/SQLSTATE\[(\w+)\](?:[^"\\]|\\.)*/g, 'SQLSTATE[$1]')) // C12-9: نصُّ الاستعلام لا يُعاد في Node؛ يُقارَن الرمزُ وموضعُه
  if (def.fault || def.crash) l.replies.flat().forEach((a, i) => { const b = n.replies.flat()[i]; if (a.status === 500 && b?.status === 500) for (const r of [a, b]) Object.assign(r, { text: '', json: null, page: null, headers: {}, ctype: '', location: null }) }) // نصُّ 500: صفحةُ تنقيحٍ في المرجع (APP_DEBUG)
  // APP_DEBUG=true في المرجع المحلّيّ وحده يزيد أثرَ الاستثناء على ردّ JSON؛ الإنتاج يردّ الرسالة وحدها
  for (const a of l.replies.flat()) if (a.json?.trace && a.json.exception) for (const k of ['exception', 'file', 'line', 'trace']) delete a.json[k]
  // سباقٌ في أرشفة PDF بعد السداد المتزامن (LARAVEL-DIFFERENCES، C12-1): أثرُه سطرُ سجلٍّ زائدٌ غيرُ حتميّ عند Laravel وحده
  if (def.archiveRace) for (const s of [l, n]) if (s.rows.activity_logs) s.rows.activity_logs.inserted = s.rows.activity_logs.inserted.filter((r) => !ARCHIVE_RACE.test(r.description))
  l.replies.forEach((a, i) => {
    const b = n.replies[i]
    if (Array.isArray(a) && Array.isArray(def.either)) { for (const [who, r] of [['laravel', a], ['node', b]]) { const got = String(r.map((x) => x.status).sort()); if (!def.either.some((e) => String(e) === got)) diffs.push({ what: `حالاتٌ لا تُقبل (${who})`, laravel: def.either, node: got }) } return } // `either`: سباقٌ جوابُه واحدٌ من هذه عند النظامين؛ والصفوفُ تُقارَن كما هي
    if (Array.isArray(a)) return eq(`حالات ${i}`, a.map((r) => r.status).sort(), b.map((r) => r.status).sort())
    if (b.notPorted) diffs.push({ what: `501 ${i}`, laravel: a.status, node: decodeURIComponent(b.notPorted) })
    for (const d of compareResponses(a, b, gp).diffs) diffs.push({ what: `ردّ ${i} ${d.path}`, laravel: d.laravel, node: d.node })
  })
  // C12-3: فرقٌ مقصود — كلمةُ مرور المالك لا تدخل جلسةَ Node. تُنزع من جلسة Laravel قبل المقارنة، ويُفتَّش عنها في جلسة Node وردودها كلِّها
  const secrets = def.steps.filter((s) => s.path || s.parallel).flatMap((s) => s.parallel ?? [s]).flatMap((s) => [s.body?.login_password, s.form?.login_password, s.multipart?.login_password, s.body?.password]).filter((v) => typeof v === 'string' && v.length > 3)
  for (const p of Object.values(l.sessions)) if (p?._old_input) for (const k of ['login_password', 'password']) delete p._old_input[k]
  if (secrets.length) {
    for (const p of Object.values(l.sessions)) { if (p?.toast?.msg) for (const v of secrets) p.toast.msg = p.toast.msg.replace(new RegExp(` · [^·]*${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '') }
    const seen = JSON.stringify([n.sessions, n.entered, n.replies.flat().map((r) => [r.json, r.page?.props])])
    for (const v of secrets) if (seen.includes(JSON.stringify(v).slice(1, -1))) diffs.push({ what: 'C12-3 كلمةُ المرور في جلسة Node أو ردّه', laravel: null, node: '«موجودة»' })
  }
  if (!def.anyOrder) for (const [i, a] of l.said.entries()) { // C12-3: Laravel يُلحق كلمةَ المرور بالشريط؛ C12-9: نصُّ الاستعلام
    const plain = (w, cut) => JSON.stringify(w && cut && w.toast?.msg ? { ...w, toast: { ...w.toast, msg: secrets.reduce((m, v) => (m.endsWith(v) ? m.slice(0, m.lastIndexOf(' · ')) : m), w.toast.msg) } } : w)?.replace(/SQLSTATE\[(\w+)\](?:[^"\\]|\\.)*/g, 'SQLSTATE[$1]')
    if (plain(a, true) !== plain(n.said[i], false)) diffs.push({ what: `ما قيل ${i}`, laravel: a, node: n.said[i] })
  }
  if (!def.anyOrder && !def.either) eq('الجلسة', l.sessions, n.sessions)
  if (parallel) eq('الصفوف', JSON.parse(canon(loose(l.rows, def.ignore))), JSON.parse(canon(loose(n.rows, def.ignore))))
  else { for (const t of new Set([...Object.keys(l.rows), ...Object.keys(n.rows)])) eq(t, l.rows[t] ?? null, n.rows[t] ?? null); if (!diffs.length) for (const t of new Set([...Object.keys(l.texts), ...Object.keys(n.texts)])) eq(`نصّ ${t}`, l.texts[t] ?? null, n.texts[t] ?? null) }
  diffs.push(...gate(l.raw, n.raw, { parallel, def, ignore: [...(def.ignore ?? []), ...(def.mask ?? [])], without: def.without, drop: def.archiveRace ? (t, r) => t === 'activity_logs' && ARCHIVE_RACE.test(r.description) : null, mask: (t, r) => (r.mime === 'application/pdf' && r.kind ? { ...r, size: 0, sha256: '«بصمة»', path: r.path?.replace(/-[0-9a-f]{16}-[0-9a-f]{8}(?=\.pdf$)/, '-«بصمة»') } : r) }))
  eq('LiveStamp', l.live, n.live); eq('probe', l.probe, n.probe); eq('الجلسةُ الجديدة', l.entered, n.entered)
  const statuses = l.replies.flat().map((r) => r.status), node = n.replies.flat().map((r) => r.status)
  if (def.expect && String(statuses) !== String([def.expect].flat())) diffs.push({ what: 'المتوقَّع من Laravel', laravel: statuses, node: def.expect })
  const wrote = Object.entries(l.rows).map(([t, d]) => `${t}+${d.inserted.length}~${d.updated.length}-${d.deleted.length}`).join(' ')
  if (def.writes === true && !wrote) diffs.push({ what: 'السيناريو لم يكتب شيئًا في Laravel', laravel: l.sessions, node: null })
  return { name: def.name, ok: !diffs.length, diffs, statuses, node, wrote, toast: l.sessions[def.as]?.toast?.msg ?? null }
}
const first = (a, b, path = '') => {
  if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = first(a[k], b[k], `${path}.${k}`); if (d) return d } return null }
  if (JSON.stringify(a) === JSON.stringify(b)) return null
  let x = JSON.stringify(a) ?? '—', y = JSON.stringify(b) ?? '—', i = 0
  while (i < x.length && x[i] === y[i]) i++
  if (i > 120) { x = '…' + x.slice(i - 60); y = '…' + y.slice(i - 60) }
  return `${path}: L=${x.slice(0, 280)} N=${y.slice(0, 280)}`
}
export function print(r) {
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name} [${r.statuses}]${r.ok ? '' : ` node=[${r.node}]`} ${r.wrote}${r.toast ? ` «${r.toast.slice(0, 70)}»` : ''}`)
  for (const d of r.ok ? [] : r.diffs.slice(0, 6)) console.log(`   ✗ ${d.what}: ${first(d.laravel, d.node) ?? ''}`)
}
