// ط0 — مكتبة المانيفست: قراءة routes.json، مطابقة مسارات Node بالمانيفست، وحساب الحالة من أدلّة الاختبار وحدها.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
export const HERE = import.meta.dirname
export const POC = resolve(HERE, '..')
export const ROUTES = resolve(HERE, 'routes.json')
export const STATUS = resolve(HERE, 'status.json')
export const loadRoutes = () => JSON.parse(readFileSync(ROUTES, 'utf8'))
export const loadStatus = () => (existsSync(STATUS) ? JSON.parse(readFileSync(STATUS, 'utf8')) : { writer: 'manifest/ingest.mjs only', steps: {}, node_routes: [], routes: {} })

/** شكل المسار مستقلًّا عن أسماء المعاملات: /a/{x}/b/:y → /a/:p/b/:p  (والمعامل الاختياريّ {x?} يُعامَل كمعامل) */
export const shape = (uri) => uri.replace(/\{[^}]+\}/g, ':p').replace(/:[A-Za-z_]\w*(\([^)]*\))?\??/g, ':p').replace(/\/+$/, '') || '/'
export const rkey = (r) => `${r.method} ${r.domain ?? ''}${r.uri}`

/** يحسب حالة كلّ صفّ من (التسجيل في Node) + (أدلّة الخطوات الناجحة) — لا مصدر آخر */
export function compute(manifest, st) {
  const reg = new Map() // method shape → pattern
  for (const r of st.node_routes) for (const m of r.methods) reg.set(`${m} ${shape(r.pattern)}`, r.pattern)
  const out = {}
  for (const r of manifest.routes) {
    if (!r.method) continue
    const k = rkey(r)
    // المقيَّدُ بمضيف لا سطرَ له في جدول Node: يخدمه وسيطُ النطاقات ويسجّل دليلَه بنطاقه، فمن لا دليلَ له فيه غيرُ منقول
    const sk = `${r.method} ${shape((r.domain ?? '') + r.uri)}`
    const registered = r.domain ? Object.values(st.steps).some((s) => s.hits?.[sk]) : reg.has(sk)
    const e = { status: 'not-ported', registered, node_pattern: registered ? (reg.get(sk) ?? `${r.domain}${r.uri}`) : null, evidence: [], reasons501: [] }
    if (registered) {
      let okHits = 0, failing = []
      for (const [step, s] of Object.entries(st.steps)) {
        const h = s.hits?.[sk]; if (!h) continue
        const n = Object.values(h.statuses).reduce((a, b) => a + b, 0)
        e.evidence.push({ step, run: s.run, at: s.at, step_passed: s.passed, step_checks: s.checks, hits: n, statuses: h.statuses })
        if (!s.passed) { failing.push(step); continue }
        if (h.statuses['501']) for (const w of h.why ?? []) if (!e.reasons501.includes(w)) e.reasons501.push(w)
        okHits += n
      }
      const ag = r.method === 'GET' ? st.auto_get?.[r.uri] : null
      if (ag) { e.auto_get = ag; e.evidence.push({ step: 'auto-get', checks: ag.checks, diffs: ag.diffs }) }
      // «complete» = مسارٌ لُمس في خطوةٍ ناجحة بلا 501 قابل للوصول، وبلا أيّ فرق في المقارنة الآليّة لـGET (الخصائص المستثناة في known-gaps تبقى مستثناة). لا يعني الطفرات ولا كلّ الأدوار
      e.status = e.reasons501.length ? 'partial501' : okHits > 0 && !(ag && ag.diffs > 0) ? 'complete' : 'registered-untested'
      if (ag && ag.diffs > 0) e.blocked_by = `auto-get: ${ag.diffs} فروقًا من ${ag.checks}`
      if (failing.length) e.failing_steps = failing
    }
    out[k] = e
  }
  return out
}
export function save(st) { writeFileSync(STATUS, JSON.stringify(st, null, 1) + '\n') }
