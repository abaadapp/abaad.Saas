// T5A — عدّة المقارنة: الطلب نفسه على Laravel المرجعيّ وعلى AdonisJS، ثمّ مقارنة الحالة والتحويل وخصائص Inertia (HTML أوّل تحميل وXHR).
import { login as loginPlain, q, db, L, N, POC } from '../t2/lib.mjs'
import { snapshot } from '../t3/lib.mjs'
import { writeFileSync } from 'node:fs'
export { q, db, L, N, POC, snapshot }

export const results = []; export const groups = {}
export const check = (group, name, ok, detail) => {
  results.push({ group, name, ok: !!ok, detail: ok ? undefined : detail }); groups[group] = groups[group] ?? { passed: 0, failed: 0 }; groups[group][ok ? 'passed' : 'failed']++
  if (!ok) console.log('  ✗', group, name, JSON.stringify(detail)?.slice(0, 1500))
  // تُرمى بدل process.exit كي تعمل كتل finally التي تعيد ما غُيِّر مؤقّتًا في القاعدة قبل الخروج (وإلّا ترك الطفرةُ القاعدةَ متّسخة للطفرة التالية)
  if (!ok && process.env.MUTATE_FAILFAST) throw Object.assign(new Error('KILLED_BY ' + group + ' ' + name), { killedBy: group + ' ' + name })
}

/** الخصائص المشتركة التي لم تُنقل (مصدرها أقسام غير منقولة) — تُسقط من ردّ Laravel قبل المقارنة، وتُسرد في التقرير */
export const UNPORTED = [] // الخصائصُ المشتركة التسعُ منقولةٌ (shell/shared_props) وتُقارَن

const jars = new Map()
export async function jarOf(key) { if (!jars.has(key)) jars.set(key, await loginPlain(key)); return jars.get(key) }
export const dropJar = (key) => jars.delete(key)

const ver = { v: null }
async function version() { if (!ver.v) { const t = await (await fetch(L + '/login')).text(); ver.v = JSON.parse(t.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)[1]).version } return ver.v }

/** طلب صفحة. xhr=true يرسل ترويسات Inertia كما يفعل المتصفّح عند التنقّل */
export async function get(base, jar, path, { xhr = false, headers = {}, absorb = false } = {}) {
  const h = { Cookie: jar.ck(), Accept: xhr ? 'text/html, application/xhtml+xml' : 'text/html', ...headers }
  if (xhr) { h['X-Inertia'] = 'true'; h['X-Requested-With'] = 'XMLHttpRequest'; h['X-Inertia-Version'] = base === L ? await version() : '1' }
  await q("delete from cache where key like '%bell-feed:%'") // جرسٌ حسبه أحدُهما يقرؤه الآخر عشرين ثانية
  const r = await fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(90000), headers: h })
  if (absorb) jar.ab(r)
  const text = await r.text()
  let page = null
  if (xhr) { try { page = JSON.parse(text) } catch {} } else {
    const m = text.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s) ?? text.match(/data-page="([^"]*)"/s)
    if (m) { try { page = JSON.parse(m[0].startsWith('<script') ? m[1] : m[1].replaceAll('&quot;', '"').replaceAll('&amp;', '&')) } catch {} }
  }
  const loc = r.headers.get('location')
  return { status: r.status, location: loc ? new URL(loc, base).pathname + new URL(loc, base).search : null, text, page, ctype: r.headers.get('content-type'), notPorted: r.headers.get('x-t5-not-ported'), vary: r.headers.get('vary') }
}

const sortKeys = (v) => Array.isArray(v) ? v.map(sortKeys) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortKeys(v[k])])) : v
export const canon = (v) => JSON.stringify(sortKeys(v))
const safe = (x) => { try { return JSON.parse(x) } catch { return x } }
export const same = (a, b) => canon(a) === canon(b)

/** يحذف مفتاحًا بمسار نقطيّ (يدعم * للمصفوفات) — للأقنعة المبرَّرة */
export function mask(v, path) {
  const [h, ...rest] = path.split('.')
  if (v === null || typeof v !== 'object') return v
  if (h === '*') { if (Array.isArray(v)) return v.map((x) => (rest.length ? mask(x, rest.join('.')) : x)); return v }
  if (Array.isArray(v)) return v.map((x) => mask(x, path))
  const o = { ...v }
  if (rest.length === 0) { if (h in o) o[h] = '«masked»' } else if (h in o) o[h] = mask(o[h], rest.join('.'))
  return o
}

/** يطبّع الصفحة للمقارنة: يُسقط من Laravel غير المنقول، ويقنّع المبرَّر، ويتجاهل version */
/**
 * خيارات القوائم المرتَّبة بـ orderBy name بلا كاسر تعادل (Laravel وAdonisJS كلاهما): الأسماء المتساوية يقرّر المخطِّط ترتيبها، وتختلف بين استعلامين
 * بأعمدة مختلفة على القاعدة نفسها (ظهر بعد إعادة بناء القاعدة؛ LARAVEL-DIFFERENCES ف٧). تُوحَّد الأشواط المتتالية ذات الاسم المتساوي فقط
 * (قبل « — » في التسمية) بترتيب value؛ الترتيب بين الأسماء المختلفة يبقى صارمًا.
 */
function canonTies(o) {
  if (Array.isArray(o)) {
    const a = o.map(canonTies)
    if (a.length > 1 && a.every((x) => x && typeof x === 'object' && typeof x.label === 'string' && 'value' in x)) {
      const nm = (x) => x.label.split(' — ')[0]
      const out = []
      for (let i = 0; i < a.length;) { let j = i; while (j < a.length && nm(a[j]) === nm(a[i])) j++; out.push(...a.slice(i, j).sort((x, y) => String(x.value).localeCompare(String(y.value), 'en', { numeric: true }))); i = j }
      return out
    }
    return a
  }
  if (o && typeof o === 'object') return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, canonTies(v)]))
  return o
}
export function norm(page, { side, masks = [] }) {
  if (!page) return page
  // غلاف الصفحة: يُقارَن component وurl وencryptHistory وprops فقط. باقي المفاتيح (version, sharedProps, clearHistory, deferredProps, mergeProps…) فروق محوِّل Inertia نفسه لا بيانات
  const p = { component: page.component, url: page.url, encryptHistory: page.encryptHistory, props: { ...page.props } }
  if (side === 'laravel') for (const k of UNPORTED) delete p.props[k]
  delete p.props.liveStamp // ساعةُ الطلب نفسِه: يقارنها c13/shared.mjs
  for (const m of masks) p.props = mask(p.props, m)
  p.props = canonTies(p.props)
  // الروابط المطلقة (الترقيم) تحمل مضيف الطلب نفسه: 127.0.0.1:8000 عند Laravel و:3333 عند AdonisJS — يُوحَّد
  return JSON.parse(JSON.stringify(p).replaceAll(`http://127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}`, `http://127.0.0.1:${process.env.ABAAD_LARAVEL_PORT ?? 8000}`))
}

/** يقارن نتيجتين لطلب واحد؛ يعيد قائمة فروق (فارغة = متطابق) */
/**
 * ترتيب بعمودٍ تتكرّر قيمه بلا كاسر تعادل في Laravel (StockAdjustmentController: orderBy reason/quantity_delta فقط): الصفوف المتعادلة يقرّر المخطِّط
 * ترتيبها — وأيّ العشرين تدخل الصفحة إن عبر التعادل حدَّ الصفحة (مُثبَت على PostgreSQL وحده: LARAVEL-DIFFERENCES ع٢). فيُقارَن:
 * الترتيب بين المجموعات المتعادلة صارمًا، وأعضاء كلّ مجموعة كاملة داخل الصفحة كمجموعة (بلا ترتيبها الداخليّ)، وأمّا المجموعة المقطوعة
 * عند حدّ الصفحة (الأخيرة دائمًا، والأولى في الصفحات بعد الأولى) فبقيمتها وعدد صفوفها فقط. ليس تخفيفًا للفحص: ما لا يقرّره الاستعلام لا يُشترط.
 */
export function tieGroups(rows, keyOf, { firstPartial = false } = {}) {
  const groups = []
  for (const r of rows) { const k = keyOf(r); const g = groups[groups.length - 1]; if (g && g.key === k) g.rows.push(r); else groups.push({ key: k, rows: [r] }) }
  return groups.map((g, i) => ({ key: g.key, n: g.rows.length, ids: (i === groups.length - 1 || (i === 0 && firstPartial)) ? '«partial»' : g.rows.map((r) => r.id).sort((a, b) => a - b) }))
}
function withTies(page, path) {
  if (!page?.props || !Array.isArray(page.props.adjustments)) return page
  const k = /[?&]sort=reason(&|$)/.test(path) ? (r) => r.reason : /[?&]sort=delta(&|$)/.test(path) ? (r) => r.delta : null
  if (!k) return page
  const firstPartial = /[?&]page=([2-9]|\d\d+)(&|$)/.test(path)
  return { ...page, props: { ...page.props, adjustments: tieGroups(page.props.adjustments, k, { firstPartial }) } }
}
export function compare(l, n, opts = {}) {
  const { masks = [], json = false } = opts
  if (opts.path && /\/admin\/inventory\/adjustments/.test(opts.path)) { l = { ...l, page: withTies(l.page, opts.path) }; n = { ...n, page: withTies(n.page, opts.path) } }
  const out = []
  if (l.status !== n.status) out.push({ key: 'status', laravel: l.status, node: n.status })
  if ((l.location ?? null) !== (n.location ?? null)) out.push({ key: 'location', laravel: l.location, node: n.location })
  if (json) {
    if ((l.ctype ?? '').split(';')[0] !== (n.ctype ?? '').split(';')[0] && (l.status < 300 || l.status >= 400)) out.push({ key: 'content-type', laravel: l.ctype, node: n.ctype })
    if (l.status >= 300 && l.status < 400) return out // التحويل: الحالة والوجهة كافيتان (جسمه صفحة Symfony)
    const t = (x) => (opts.stripTime ? x.replace(/"updated_at":"\d\d:\d\d:\d\d"/, '"updated_at":"«time»"') : x)
    // وضع التصحيح في Laravel المرجعيّ يضيف exception/file/line/trace إلى رفوض JSON — لا وجود لها في الإنتاج (APP_DEBUG=false)؛ تُسقط من الجانبين
    const strip = (x) => { try { const o = JSON.parse(x); if (o && typeof o === 'object' && 'exception' in o) for (const k of ['exception', 'file', 'line', 'trace']) delete o[k]; return JSON.stringify(o) } catch { return x } }
    const lt = strip(t(l.text)), nt = strip(t(n.text))
    return out.concat(lt === nt || same(safe(lt), safe(nt)) && !opts.raw ? [] : [{ key: 'body', laravel: lt.slice(0, 300), node: nt.slice(0, 300) }])
  }
  if (l.page || n.page) {
    const a = norm(l.page, { side: 'laravel', masks }), b = norm(n.page, { side: 'node', masks })
    if (!same(a, b)) {
      const keys = new Set([...Object.keys(a?.props ?? {}), ...Object.keys(b?.props ?? {}), ...Object.keys(a ?? {}).filter((k) => k !== 'props'), ...Object.keys(b ?? {}).filter((k) => k !== 'props')])
      for (const k of keys) {
        const x = k in (a?.props ?? {}) || !(k in (a ?? {})) ? a?.props?.[k] : a[k]
        const y = k in (b?.props ?? {}) || !(k in (b ?? {})) ? b?.props?.[k] : b[k]
        if (!same(x, y)) { const [a, b] = [x, y].map((v) => JSON.stringify(v) ?? ''); let i = 0; while (i < a.length && a[i] === b[i]) i++; out.push({ key: k, at: i, laravel: a.slice(Math.max(0, i - 160), i + 240), node: b.slice(Math.max(0, i - 160), i + 240) }) } // موضعُ الاختلاف لا مطلعُ النصّ
      }
    }
  }
  return out
}

/** يقارن الطلب كلّه: HTML أوّل تحميل وXHR. dbMustBeUnchanged: لقطة القاعدة قبل/بعد على النظامين لا تتغيّر */
export async function both(group, name, jar, path, opts = {}) {
  const res = {}
  for (const xhr of opts.modes ?? [false, true]) {
    const l = await get(L, jar, path, { xhr, headers: opts.headers }), n = await get(N, jar, path, { xhr, headers: opts.headers })
    const d = compare(l, n, { ...opts, path })
    // فرق موثَّق: Laravel يرمي 500 (تحويل مصفوفة إلى نصّ) حين تحمل الرابط مفاتيح [] — AdonisJS يردّ 501 «غير منقول» ولا يكتب
    if (opts.may501 && n.status === 501 && n.notPorted) { check(`${group}-501`, `${name} [${xhr ? 'XHR' : 'HTML'}] ⇒ Laravel ${l.status} | AdonisJS 501 «غير منقول»: ${decodeURIComponent(n.notPorted)}`, true); res[xhr ? 'xhr' : 'html'] = { l, n }; continue }
    const doc500 = l.status === 500 && n.status === 501 && /\[/.test(path)
    check(group, `${name} [${xhr ? 'XHR' : 'HTML'}] ⇒ ${l.status}${l.location ? '→' + l.location : ''}${doc500 ? ' (موثَّق: 501)' : ''}`, doc500 || (d.length === 0 && (opts.expect === undefined || l.status === opts.expect)), { diffs: d.slice(0, 6), laravel: l.status, node: n.status, np: n.notPorted })
    res[xhr ? 'xhr' : 'html'] = { l, n }
  }
  return res
}

export async function setUserLocale(email, locale) { await q('update users set locale = $2 where email = $1', [email, locale]) }
export async function switchBranch(jar, id) { await fetch(L + `/admin/branch/${id}/switch`, { headers: { Cookie: jar.ck() }, redirect: 'manual' }) }
export function finish(file, start0) {
  const failed = results.filter((r) => !r.ok)
  const summary = { total: results.length, passed: results.length - failed.length, failed: failed.length, seconds: Math.round((Date.now() - start0) / 1000), groups }
  writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), summary, failed, results }, null, 1))
  console.log(`\nTOTAL ${summary.total} PASS ${summary.passed} FAIL ${summary.failed}`, JSON.stringify(groups))
  return summary
}
