// ط0 — مكتبة المقارنة العامّة المشتركة بين get-parity وscenario وfn-parity. تعيد استعمال t2/lib (الدخول، القاعدة، العناوين) ولا تكرّرها.
import { login, q, db, L, N, POC, USERS, sleep } from '../t2/lib.mjs'
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { unzip } from '../c2/unzip.mjs'
export { moments, recordedClock } from './moments.mjs'
export { compareLinked } from './links.mjs'
export { login, q, db, L, N, POC, USERS, sleep }
export const HERE = import.meta.dirname
export const RES = resolve(POC, 'results/auto'); mkdirSync(RES, { recursive: true })
export const gaps = () => JSON.parse(readFileSync(resolve(HERE, 'known-gaps.json'), 'utf8'))
const pdfPages = (raw) => Number(/^Pages:\s+(\d+)/m.exec(execFileSync('pdfinfo', ['-'], { input: raw, encoding: 'utf8' }))?.[1] ?? 0)
/** أهو كسرُ صفحةٍ وحده؟ المبالغُ وأرقامُ المستندات وكلُّ رقمٍ يُقرأ من الورقتين (auto/pdf_same.py). وبلا بايثون فيه مكتباتُها يبقى الفرقُ فرقًا */
export function onlyBreak(l, n) {
  const dir = mkdtempSync(resolve(tmpdir(), 'pdf-')), PY = process.env.C15_PYTHON ?? resolve(process.env.HOME ?? '/', 'venv/bin/python3')
  try { writeFileSync(`${dir}/l.pdf`, l); writeFileSync(`${dir}/n.pdf`, n); execFileSync(PY, [resolve(POC, 'auto/pdf_same.py'), `${dir}/l.pdf`, `${dir}/n.pdf`], { stdio: 'pipe' }); return true } catch { return false } finally { rmSync(dir, { recursive: true, force: true }) }
}
export const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16)

// ── الدخول (مخبوءٌ لكلّ مستخدم) ──
const jars = new Map()
export async function jarOf(key) { if (!jars.has(key)) jars.set(key, await login(key)); return jars.get(key) }
export const dropJar = (k) => jars.delete(k)
let ver = null
async function inertiaVersion() { if (!ver) { const t = await (await fetch(L + '/login')).text(); ver = JSON.parse(t.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)[1]).version } return ver }

const SECURITY = new Set(['x-frame-options', 'x-content-type-options', 'referrer-policy', 'permissions-policy', 'content-security-policy', 'strict-transport-security', 'x-robots-tag', 'cross-origin-opener-policy', 'cache-control'])
const KEEP_HEADERS = ['content-type', 'content-disposition', 'x-inertia', 'x-inertia-location', 'cache-control', 'vary', 'content-language',
  // ما يكتبه وسيطُ الترويسات في Laravel وما يحمي الردّ (طلبها C16 وC8): تُقارَن قيمتُها كاملةً وفي كلّ حالة، والتحويلُ منها
  ...SECURITY]
/** ما يحسبه أحدُ النظامين ويحفظه في الكاش المشترك يقرؤه الآخرُ منه، فيُخفي خطأَ حسابه (جرسُ المتجر: طُرحت الكلفةُ مرّتين ولم تظهر؛ وجدها C2). فيُمحى قبل كلّ قراءة */
const COMPUTED = "delete from cache where key like '%bell-feed:%' or key like '%whatsapp_campaign_limits:%' or key like '%customer-phone%' or key like '%customer_phone%'"
/** طلب GET بصيغة html أو XHR (Inertia). الجار اختياريّ (زائر). */
export async function fetchPage(base, jar, path, { xhr = false, method = 'GET', body, headers = {} } = {}) {
  const h = { Accept: xhr ? 'text/html, application/xhtml+xml' : 'text/html', ...headers }
  if (jar) h.Cookie = jar.ck()
  if (xhr) { h['X-Inertia'] = 'true'; h['X-Requested-With'] = 'XMLHttpRequest'; h['X-Inertia-Version'] = base === L ? await inertiaVersion() : '1' }
  if (method === 'GET') await q(COMPUTED)
  const t0 = performance.now()
  // مهلة 120 ث، وتُعاد المحاولة مرّةً (توقّف الجهاز/العمّال لا يُسقط التشغيل كلّه): الطلب الثاني الفاشل يُرمى
  const go = () => fetch(base + path, { method, body, redirect: 'manual', signal: AbortSignal.timeout(120000), headers: h })
  const r = await go().catch((e) => (e?.name === 'TimeoutError' ? go() : Promise.reject(e)))
  const buf = Buffer.from(await r.arrayBuffer()); const ms = Math.round(performance.now() - t0)
  const text = buf.toString('utf8')
  let page = null, json = null
  const ct = (r.headers.get('content-type') ?? '').split(';')[0]
  if (xhr || ct === 'text/html') {
    if (xhr && ct === 'application/json') { try { page = JSON.parse(text) } catch {}; if (page && !page.component) page = null } // جسمُ JSON ليس صفحةَ Inertia: يُقارَن كلُّه أدناه، وكان لا يُقارَن منه إلّا props (رصدها C8)
    else if (ct === 'text/html') {
      const m = text.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s) ?? text.match(/data-page="([^"]*)"/s)
      if (m) { try { page = JSON.parse(m[0].startsWith('<script') ? m[1] : m[1].replaceAll('&quot;', '"').replaceAll('&amp;', '&')) } catch {} }
    }
  }
  if (!page && ct === 'application/json') { try { json = JSON.parse(text) } catch {} }
  const loc = r.headers.get('location')
  const hdr = {}; for (const k of KEEP_HEADERS) { const v = r.headers.get(k); if (v != null) hdr[k] = v }
  // جدولُ Excel حاويةُ ZIP فيها ختمُ الدقيقة: تُقارَن أجزاؤه لا بايتاتُ الحاوية (طلبها C12)
  const sheet = r.status === 200 && ct.endsWith('spreadsheetml.sheet') ? buf : null
  return { sheet, raw: ct === 'application/pdf' ? buf : undefined, status: r.status, location: loc ? unify(new URL(loc, base).pathname + new URL(loc, base).search) : null, ctype: ct, headers: hdr, text, bytes: buf.length, page, json, ms, notPorted: r.headers.get('x-t5-not-ported') }
}
const unify = (s) => s
export const hostUnify = (s) => s.replaceAll(`127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}`, `127.0.0.1:${process.env.ABAAD_LARAVEL_PORT ?? 8000}`)

// ── مقارنة عميقة ──
/** يحذف مسارًا نقطيًّا (يدعم * للمصفوفات) من نسخة؛ يعيد النسخة */
export function dropPath(v, path) {
  const [h, ...rest] = path.split('.')
  if (v === null || typeof v !== 'object') return v
  if (Array.isArray(v)) return v.map((x) => (h === '*' ? (rest.length ? dropPath(x, rest.join('.')) : undefined) : dropPath(x, path)))
  const o = { ...v }
  if (rest.length === 0) delete o[h]; else if (h in o) o[h] = dropPath(o[h], rest.join('.'))
  return o
}
const sortKeys = (v) => Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v
export const canon = (v) => JSON.stringify(sortKeys(v))
/** فروق عميقة بمسارات: [{path, laravel, node}] — المصفوفات مرتّبةٌ دائمًا؛ مفاتيح الكائنات تُقارَن بلا ترتيب (والترتيب يُفحَص منفصلًا: orderOnly) */
export function deepDiff(a, b, path = '', out = [], limit = 40) {
  if (out.length >= limit) return out
  if (a === b) return out
  const ta = Array.isArray(a) ? 'array' : a === null ? 'null' : typeof a, tb = Array.isArray(b) ? 'array' : b === null ? 'null' : typeof b
  if (ta !== tb) { out.push({ path, laravel: short(a), node: short(b) }); return out }
  if (ta === 'array') {
    if (a.length !== b.length) out.push({ path: path + '.length', laravel: a.length, node: b.length })
    for (let i = 0; i < Math.min(a.length, b.length); i++) deepDiff(a[i], b[i], `${path}[${i}]`, out, limit)
    return out
  }
  if (ta === 'object') {
    const ks = new Set([...Object.keys(a), ...Object.keys(b)])
    for (const k of [...ks].sort()) { if (!(k in a)) out.push({ path: `${path}.${k}`, laravel: '«absent»', node: short(b[k]) }); else if (!(k in b)) out.push({ path: `${path}.${k}`, laravel: short(a[k]), node: '«absent»' }); else deepDiff(a[k], b[k], `${path}.${k}`, out, limit) }
    return out
  }
  if (a !== b) out.push({ path, laravel: short(a), node: short(b) })
  return out
}
const short = (x) => { const s = JSON.stringify(x); return s && s.length > 200 ? s.slice(0, 200) + '…' : s }
/** هل ترتيب مفاتيح الكائنات (لا قيمها) مختلف بين a وb؟ — يُبلَّغ كنتيجة لا كفشل */
export function keyOrderDiffers(a, b) { return JSON.stringify(a) !== JSON.stringify(b) && canon(a) === canon(b) }

export function pageForCompare(page, gp) {
  if (!page) return page
  let p = { component: page.component, url: page.url, encryptHistory: page.encryptHistory, props: page.props }
  // except_url: بندٌ لا يسري على صفحاتٍ نُقلت خصائصه فيها (ط12: لوحة المنصّة /super-admin/*)
  for (const g of gp.props) { if (g.except_url && new RegExp(g.except_url).test(String(page.url ?? ''))) continue; p = { ...p, props: dropPath(p.props, g.path) } }
  return JSON.parse(hostUnify(JSON.stringify(sameStock(p))))
}
/** تنبيهاتُ المخزون في الجرس مرتّبةٌ عند Laravel بالكمّيّة وحدَها (Demo::alerts › orderBy('quantity')): ما تساوت كمّيّتُه ترتيبُه ترتيبُ القرص، يتبدّل بين طلبين لنظامٍ واحد. تُرتَّب المتساوياتُ المتجاورةُ وحدَها باسمها */
const leftOf = (n) => (/^low-\d+$/.test(n?.key ?? '') ? (/\((-?[\d.]+) [^()]*\)$/.exec(n.text ?? '')?.[1] ?? null) : null)
function sameStock(p) {
  const items = p.props?.notifications?.items
  if (!Array.isArray(items)) return p
  const out = []
  for (let i = 0; i < items.length; ) { const q = leftOf(items[i]); let j = i + 1; while (q !== null && j < items.length && leftOf(items[j]) === q) j++; out.push(...items.slice(i, j).sort((a, b) => (q === null ? 0 : a.key < b.key ? -1 : 1))); i = j }
  return { ...p, props: { ...p.props, notifications: { ...p.props.notifications, items: out } } }
}
/** يقارن ردَّين لطلب واحد. يعيد { diffs[], orderOnly[] } */
/** أجزاءُ ملفّ Excel كلُّها؛ وختما الإنشاء والتعديل في docProps/core.xml لحظةُ التوليد في كلّ نظام */
const STAMPS = /(<dcterms:(created|modified)[^>]*>)[^<]*/g
function sheetDiff(a, b) {
  const [x, y] = [unzip(a), unzip(b)]
  if ([...x.keys()].join() !== [...y.keys()].join()) return `parts ${[...x.keys()]} ≠ ${[...y.keys()]}`
  for (const [k, v] of x) { const c = k === 'docProps/core.xml' ? (t) => t.replace(STAMPS, '$1«now»') : (t) => t, p = c(v), q = c(y.get(k)); if (p !== q) { let i = 0; while (p[i] === q[i]) i++; return `${k}@${i} «${p.slice(Math.max(0, i - 60), i + 60)}» ≠ «${q.slice(Math.max(0, i - 60), i + 60)}»` } }
  return null
}
/** مرجعُ الاختبار يعمل بـAPP_DEBUG=true فيزيد Laravel هذه الحقول على JSON الخطأ؛ ليست في الإنتاج (LARAVEL-DIFFERENCES، T5A و). الحالةُ والرسالةُ وما عداها يُقارَن */
const undebug = (r) => { if (r.status < 400 || !r.json?.exception || !Array.isArray(r.json.trace)) return r.json; const { exception, file, line, trace, previous, ...rest } = r.json; return rest }
/** فرقٌ مقصودٌ بقرار المالك (2026-12-24، ج٤-٩): Node يكتب ترويسات الأمان على ما يخرج من Laravel قبل وسيطها — 419 و429 و401 وتحويلُ الزائر (303 مع PUT وPATCH وDELETE: وسيطُ Inertia)، و404 و405 لعنوانٍ لا يطابق مسارًا — وبقيمتها حرفًا. وما نقص عند Node، أو خالف القيمة، أو كان في ردٍّ آخر، يبقى فرقًا */
export const EVERYWHERE = { 'x-frame-options': 'SAMEORIGIN', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin', 'strict-transport-security': 'max-age=31536000; includeSubDomains' }
export const beforeTheMiddleware = (l) => [401, 404, 405, 419, 429].includes(l.status) || ([302, 303].includes(l.status) && /^\/(login)?$/.test(l.location ?? "x"))
export function compareResponses(l, n, gp, { noGaps = false } = {}) {
  const g = noGaps ? { props: [] } : gp
  const diffs = []
  if (l.status !== n.status) diffs.push({ path: 'status', laravel: l.status, node: n.status })
  if ((l.location ?? null) !== (n.location ?? null) && (l.status !== n.status || true)) { if (hostUnify(l.location ?? '') !== hostUnify(n.location ?? '')) diffs.push({ path: 'location', laravel: l.location, node: n.location }) }
  const ign = new Set(gp.headers_ignored.map((x) => x.name))
  for (const k of new Set([...Object.keys(l.headers), ...Object.keys(n.headers)])) {
    if (ign.has(k) || k === 'vary') continue
    if (l.headers[k] == null && EVERYWHERE[k] !== undefined && n.headers[k] === EVERYWHERE[k] && beforeTheMiddleware(l)) continue
    if (SECURITY.has(k)) { const f = (h) => (h[k] ?? '').replace(/'nonce-[^']+'/g, "'nonce-«n»'").split(k === 'cache-control' ? /,\s*/ : '\0').sort().join(', '); if (f(l.headers) !== f(n.headers)) diffs.push({ path: `header.${k}`, laravel: l.headers[k] ?? '«absent»', node: n.headers[k] ?? '«absent»' }); continue }
    const a = hostUnify((l.headers[k] ?? '').split(';')[0].trim()), b = hostUnify((n.headers[k] ?? '').split(';')[0].trim())
    if (a !== b && (l.status < 300 || l.status >= 400)) diffs.push({ path: `header.${k}`, laravel: l.headers[k], node: n.headers[k] })
  }
  let orderOnly = []
  if (l.page || n.page) {
    const a = pageForCompare(l.page, g), b = pageForCompare(n.page, g)
    deepDiff(a, b, '', diffs)
    if (!diffs.length && a && b && keyOrderDiffers(a, b)) orderOnly.push('page-key-order')
  } else if (l.json || n.json) {
    const a = JSON.parse(hostUnify(JSON.stringify(undebug(l)))), b = JSON.parse(hostUnify(JSON.stringify(n.json)))
    deepDiff(a, b, '$', diffs)
    if (!diffs.length && keyOrderDiffers(a, b)) orderOnly.push('json-key-order')
  } else if (l.status < 300 || l.status >= 400) {
    // hostUnify كما في الترويسات والموقع: رابطٌ إلى الخادم نفسه (صفحة 409 للتصدير) يحمل منفذ كلٍّ منهما
    const norm = (t) => hostUnify(t).replace(/(name="_token" value=")[^"]+/g, '$1«t»').replace(/(csrf-token" content=")[^"]+/g, '$1«t»').replace(/nonce="[^"]+"/g, 'nonce="«n»"')
    if (l.sheet && n.sheet) { const d = sheetDiff(l.sheet, n.sheet); if (d) diffs.push({ path: 'sheet', laravel: d.slice(0, 300), node: '' }) }
    // ملفّا PDF من محرّكين: بايتاتُهما لا تتطابق أبدًا. هنا عددُ الصفحات وحده (وصفحةٌ واحدةٌ فرقًا في الطويل كقاعدة c15/policy.mjs، وفي القصير إن تساوت مبالغُه وأرقامُه: onlyBreak)؛ والمحتوى والمبالغُ والصورةُ يقارنها c15
    else if (sha(norm(l.text)) !== sha(norm(n.text)) && l.raw && n.raw && l.ctype === 'application/pdf' && n.ctype === 'application/pdf') { const [a, b] = [l, n].map((r) => pdfPages(r.raw)); if (!a || !b || (Math.abs(a - b) > (a >= 5 ? 1 : 0) && !(Math.abs(a - b) === 1 && onlyBreak(l.raw, n.raw)))) diffs.push({ path: 'pdf-pages', laravel: a, node: b }) }
    else if (sha(norm(l.text)) !== sha(norm(n.text))) diffs.push({ path: 'body-html', laravel: `${l.bytes}B`, node: `${n.bytes}B` })
  }
  return { diffs, orderOnly }
}

// ── لقطة القاعدة كلّها (كلّ الجداول) — استعلامٌ واحد ──
let tablesCache = null
export async function allTables() {
  if (!tablesCache) tablesCache = (await q(`select table_name t from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by 1`)).map((r) => r.t)
  return tablesCache
}
/** تجزئة محتوى كلّ جدول (الصفوف مرتّبة نصًّا): {table: md5}. exclude: جداول الضجيج المسمّاة في known-gaps.db_noise */
export async function dbSnapshot(exclude = []) {
  const ts = (await allTables()).filter((t) => !exclude.includes(t))
  const sql = ts.map((t) => `select '${t}'::text t, count(*)::int n, md5(coalesce(string_agg(x::text, '|' order by x::text), '')) h from "${t}" x`).join(' union all ')
  const out = {}; for (const r of await q(sql)) out[r.t] = `${r.n}:${r.h}`
  return out
}
export const snapDiff = (a, b) => Object.keys(a).filter((t) => a[t] !== b[t])
