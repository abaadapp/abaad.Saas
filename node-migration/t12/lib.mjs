import './slot.mjs' // أوّلًا: يرفض التشغيل خارج فتحة t12
// T12 — عدّة المقارنة للوحة المنصّة: تبني على t5a/lib.mjs وتضيف قراءة ترويسة X-Inertia-Location وتتبّع /session/resume.
import { readFileSync } from 'node:fs'
import { check, compare, get as get5, jarOf, dropJar, L, N, POC, q, db, finish, results, same, canon, tieGroups } from '../t5a/lib.mjs'
import { send } from '../t2/lib.mjs'
import { UNPORTED } from '../t5a/lib.mjs'
// الخصائص المشتركة لمن بلا متجر منقولة (server/app/t12/panel_props.ts): تُقارَن الآن ولا تُسقط
for (const k of ['context', 'posCashier', 'reportPages', 'notifications', 'supportBadge', 'crmBadge', 'crmLeadsBadge', 'whatsappInboxBadge', 'liveStamp']) { const i = UNPORTED.indexOf(k); if (i >= 0) UNPORTED.splice(i, 1) }
export { send }
export { check, compare, jarOf, dropJar, L, N, POC, q, db, finish, results, same, canon, tieGroups }

const ver = { v: null }
async function version() { if (!ver.v) { const t = await (await fetch(L + '/login')).text(); ver.v = JSON.parse(t.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)[1]).version } return ver.v }
const portNorm = (s) => (s == null ? s : s.replaceAll(`127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}`, `127.0.0.1:${process.env.ABAAD_LARAVEL_PORT ?? 8000}`))

/** أيّ طلب يتجاوز 90 ثانية يُسمّى (النظام والمسار والنمط) ويُطبع ذيل سجلّي الخادمين لحظتها بدل «TimeoutError» مجهول */
async function timed(base, path, xhr, run) {
  try { return await run() } catch (e) {
    if (e?.name !== 'TimeoutError') throw e
    const tail = (f) => { try { return readFileSync(new URL(`../results/${f}`, import.meta.url), 'utf8').split('\n').slice(-12).join('\n') } catch { return '(no log)' } }
    console.error(`HANG: ${base === L ? 'Laravel' : 'AdonisJS'} GET ${path} (${xhr ? 'XHR' : 'HTML'}) لم يردّ خلال 90 ثانية\n--- laravel-serve.log ---\n${tail('laravel-serve.log')}\n--- adonis-serve.log ---\n${tail('adonis-serve.log')}`)
    throw new Error(`HANG ${base === L ? 'laravel' : 'node'} ${path}`)
  }
}

/** طلب GET كالمتصفّح أو Inertia؛ jar=null ضيف. يعيد الحالة والتحويل وX-Inertia-Location وصفحة Inertia */
export async function get(base, jar, path, { xhr = false, follow = false, headers = {} } = {}) {
  const h = { Accept: xhr ? 'text/html, application/xhtml+xml' : 'text/html', ...headers }
  if (jar) h.Cookie = jar.ck()
  if (xhr) { h['X-Inertia'] = 'true'; h['X-Requested-With'] = 'XMLHttpRequest'; h['X-Inertia-Version'] = base === L ? await version() : '1' }
  let r = await timed(base, path, xhr, () => fetch(base + path, { redirect: 'manual', signal: AbortSignal.timeout(90000), headers: h }))
  if (jar) jar.ab(r)
  // T4C: AdonisJS لا يهدم الجلسة بنفسه — يحوّل إلى /session/resume في Laravel الذي يُخرج المستخدم؛ تُتبَّع تلك الخطوة وحدها ويُقارَن الناتج النهائيّ
  let resumed = false
  if (follow && base === N && r.status === 302 && /\/session\/resume\?/.test(r.headers.get('location') ?? '')) {
    const u = new URL(r.headers.get('location'))
    r = await fetch(L + u.pathname + u.search, { redirect: 'manual', headers: { ...h, ...(xhr ? { 'X-Inertia-Version': await version() } : {}) } })
    if (jar) jar.ab(r)
    resumed = true
  }
  const text = await r.text()
  let page = null
  if (xhr) { try { page = JSON.parse(text) } catch {} } else {
    const m = text.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s) ?? text.match(/data-page="([^"]*)"/s)
    if (m) { try { page = JSON.parse(m[0].startsWith('<script') ? m[1] : m[1].replaceAll('&quot;', '"').replaceAll('&amp;', '&')) } catch {} }
  }
  const loc = r.headers.get('location')
  return {
    status: r.status, resumed, page, text, ctype: r.headers.get('content-type'), notPorted: r.headers.get('x-t5-not-ported'),
    location: loc ? new URL(loc, base).pathname + new URL(loc, base).search : null,
    inertiaLocation: portNorm(r.headers.get('x-inertia-location')),
  }
}

/** يقارن النظامين لطلب واحد: الحالة والتحويل وX-Inertia-Location وصفحة Inertia (مكوّن/وسائط/خصائص). expect: الحالة المتوقَّعة من Laravel */
export async function both(group, name, jar, path, opts = {}) {
  const res = {}
  for (const xhr of opts.modes ?? [false, true]) {
    let l = await get(L, jar, path, { xhr, follow: true, headers: opts.headers }); let n = await get(N, jar, path, { xhr, follow: true, headers: opts.headers })
    // ترتيب المتعادلين بلا كاسر تعادل في استعلام Laravel (orderBy due_at فقط) يقرّره مخطّط PostgreSQL (LARAVEL-DIFFERENCES ع٢): تُقارَن المجموعات المتعادلة
    if (/^\/super-admin\/crm\/tasks/.test(path)) { const fix = (r) => { if (!r.page?.props?.tasks) return r; const pn = Number(/[?&]page=(\d+)(&|$)/.exec(path)?.[1] ?? 1); return { ...r, page: { ...r.page, props: { ...r.page.props, tasks: tieRows(r.page.props.tasks, pn > 1) } } } }; Object.assign(l, fix(l)); Object.assign(n, fix(n)) }
    // نشاطٌ حديثٌ بالثواني (دخول الاختبار نفسه): فرق ثانيةٍ بين الطلبين سباقُ ساعة لا فرقُ سلوك — صيغة الثواني تُغطّيها متّجهات H
    if (opts.fuzzSeconds) { const f = (r) => (r.page?.props?.activities ? { ...r, page: { ...r.page, props: { ...r.page.props, activities: r.page.props.activities.map((a) => ({ ...a, time: /second|ثانية|ثانيتين|ثوان/.test(a.time) ? '«seconds»' : a.time })) } } } : r); l = f(l); n = f(n) }
    let d = compare(l, n, { path, masks: opts.masks ?? [], json: opts.json, stripTime: opts.stripTime })
    // عقربُ الدقيقة بين الطلبين: يُسأل Laravel ثانيةً بعد Node، ولا يُقبل إلّا أن يطابق جوابُ Node أحدَ جوابَي Laravel حرفًا (قبله أو بعده)
    if (d.length && opts.fuzzSeconds) { const again = await get(L, jar, path, { xhr, follow: true, headers: opts.headers }), f = (r) => (r.page?.props?.activities ? { ...r, page: { ...r.page, props: { ...r.page.props, activities: r.page.props.activities.map((a) => ({ ...a, time: /second|ثانية|ثانيتين|ثوان/.test(a.time) ? '«seconds»' : a.time })) } } } : r); const d2 = compare(f(again), n, { path, masks: opts.masks ?? [], json: opts.json, stripTime: opts.stripTime }); if (!d2.length) { console.log(`NOTE  ${name}: the clock moved between the two requests; Node equals Laravel's second answer`); d = d2 } }
    if ((l.inertiaLocation ?? null) !== (n.inertiaLocation ?? null)) d.push({ key: 'x-inertia-location', laravel: l.inertiaLocation, node: n.inertiaLocation })
    if (opts.may501 && n.status === 501 && n.notPorted) { check(`${group}-501`, `${name} [${xhr ? 'XHR' : 'HTML'}] ⇒ Laravel ${l.status} | AdonisJS 501 «غير منقول»: ${decodeURIComponent(n.notPorted)}`, true); res[xhr ? 'xhr' : 'html'] = { l, n }; continue }
    const okExpect = opts.expect === undefined || l.status === opts.expect
    check(group, `${name} [${xhr ? 'XHR' : 'HTML'}] ⇒ ${l.status}${l.location ? '→' + l.location : ''}${l.inertiaLocation ? ' ⇒X-Inertia-Location' : ''}`, d.length === 0 && okExpect, { diffs: d.slice(0, 6), laravel: l.status, node: n.status, np: n.notPorted, expect: opts.expect })
    res[xhr ? 'xhr' : 'html'] = { l, n }
  }
  return res
}

// صفوف المهامّ مجمَّعةً بـdueAt: داخل المجموعة الكاملة تُقارَن الصفوف بكلّ حقولها مرتَّبةً بالمعرّف (ترتيب التعادل غير محدَّد في PG)؛
// المجموعة الأولى (إن كانت الصفحة >1) والأخيرة قد تُقطعان عند حدّ الصفحة فيُقارَن مفتاحها وعددها فقط
function tieRows(rows, firstPartial) {
  const groups = []
  for (const r of rows) { const g = groups[groups.length - 1]; if (g && g.key === r.dueAt) g.rows.push(r); else groups.push({ key: r.dueAt, rows: [r] }) }
  return groups.map((g, i) => ({ key: g.key, n: g.rows.length, rows: (i === groups.length - 1 || (i === 0 && firstPartial)) ? '«partial»' : [...g.rows].sort((a, b) => a.id - b.id) }))
}
