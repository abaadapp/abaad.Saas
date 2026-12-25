// ما تحمله كلُّ شاشةٍ لمن دخل (السياقُ والجرسُ وشاراتُه وصفحاتُ التقارير وختمُ التغيّر): حرفًا بحرف بين النظامين، لكلّ فاعلٍ وباللغتين وعلى صفحاتٍ من كلّ سلسلة، زيارةً كاملةً وطلبَ Inertia جزئيًّا.
//   node c13/shared.mjs        في فتحة اختبار؛ أو SHARED_L= SHARED_N= SHARED_PW=<ملف> خارجها
import { createCipheriv, createHash, createHmac, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), L = process.env.SHARED_L ?? `http://127.0.0.1:${process.env.ABAAD_LARAVEL_PORT ?? 8000}`, N = process.env.SHARED_N ?? `http://127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}`
// جرسُ المتجر يُحفظ عشرين ثانيةً في كاشٍ يقرؤه النظامان: بلا محوه يقرأ Node جوابَ Laravel فيخفى خطؤه (وقع: صافي اليوم طُرحت منه الكلفةُ مرّتين)
const pg = createRequire(resolve(POC, 'server/package.json'))(process.env.SHARED_PG ?? 'pg'), db = new pg.Pool({ host: '127.0.0.1', port: +(process.env.PGPORT ?? 54329), database: process.env.SHARED_DB ?? process.env.ABAAD_POC_DB, user: 'abaad_poc', password: readFileSync(process.env.SHARED_DBPW ?? resolve(POC, 'secrets/pg-password.txt'), 'utf8').trim(), max: 3 })
const fresh = () => db.query("delete from cache where key like '%bell-feed:%'")
const word = readFileSync(process.env.SHARED_PW ?? resolve(POC, 'secrets/test-user-password.txt'), 'utf8').trim()
const KEYS = ['context', 'posCashier', 'reportPages', 'notifications', 'supportBadge', 'crmBadge', 'crmLeadsBadge', 'whatsappInboxBadge', 'liveStamp']
const PAGES = { admin: ['/admin/dashboard', '/admin/orders', '/admin/products', '/admin/customers', '/admin/customer-invoices', '/admin/expenses', '/admin/finance', '/admin/purchases', '/admin/payroll', '/admin/inventory', '/admin/reports', '/admin/website', '/admin/integrations', '/admin/settings', '/admin/employees', '/admin/branches', '/profile', '/pos', '/pos/setup'], super: ['/super-admin/dashboard', '/super-admin/businesses', '/profile'] }
const WHO = (process.env.SHARED_WHO ?? 'admin_a,admin_a+till,admin_b,manager_a,cashier_a,sales_a,accountant_a,inventory_a,super,sales_p').split(',')
/** «من+till»: متصفّحٌ فُعِّل صندوقًا — كعكةُ الجهاز كما يعمّيها Laravel (كانت الشاشاتُ في Node لا تقرؤها: لا اسمَ جهازٍ ولا فرعَه) */
const KEY = Buffer.from((readFileSync(process.env.SHARED_ENV ?? resolve(POC, 'laravel-ref/.env'), 'utf8').match(/^APP_KEY=base64:(.*)$/m) ?? [])[1] ?? '', 'base64')
const sealed = (name, value) => { const iv = randomBytes(16), c = createCipheriv('aes-256-cbc', KEY, iv), v = Buffer.concat([c.update(createHmac('sha1', KEY).update(name + 'v2').digest('hex') + '|' + value), c.final()]).toString('base64'), i = iv.toString('base64'); return encodeURIComponent(Buffer.from(JSON.stringify({ iv: i, value: v, mac: createHmac('sha256', KEY).update(i + v).digest('hex'), tag: '' })).toString('base64')) }
const made = []
const till = async (email) => {
  const token = randomBytes(12).toString('hex'), hash = createHash('sha256').update(token).digest('hex')
  const d = (await db.query("insert into pos_devices (business_id, branch_id, name, status, token_hash, last_seen_at, created_at, updated_at) select u.business_id, (select max(id) from branches where business_id = u.business_id and deleted_at is null), 'صندوق المقارنة', 'نشط', $2, now() + interval '1 day', now(), now() from users u where u.email = $1 returning id", [email, hash])).rows[0]
  made.push(d.id)
  return `; pos_device=${sealed('pos_device', d.id + '|' + token)}`
}
const login = async (name) => {
  const [who, kind] = name.split('+')
  const c = {}, ck = () => Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), ab = (r) => { for (const l of r.headers.getSetCookie()) { const [p] = l.split(';'), i = p.indexOf('='); c[p.slice(0, i)] = p.slice(i + 1) } return r }
  ab(await fetch(L + '/login', { redirect: 'manual' })); const email = `${who}@poc.test`
  const r = ab(await fetch(L + '/login', { method: 'POST', redirect: 'manual', headers: { Cookie: ck(), 'Content-Type': 'application/x-www-form-urlencoded', 'X-XSRF-TOKEN': decodeURIComponent(c['XSRF-TOKEN']) }, body: new URLSearchParams({ email, login: email, password: word }) }))
  return [302, 303].includes(r.status) && !/\/(login)?$/.test(r.headers.get('location')) ? await (async () => { const extra = kind === 'till' ? await till(email) : ''; return { ck: () => ck() + extra, ab } })() : null
}
const data = (t) => { const m = /<script[^>]*data-page[^>]*type="application\/json"[^>]*>(.*?)<\/script>/s.exec(t) ?? /data-page="([^"]*)"/.exec(t); if (!m) return null; try { return JSON.parse(m[1]) } catch { return JSON.parse(m[1].replaceAll('&quot;', '"').replaceAll('&#039;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&')) } }
const page = async (base, jar, path, partial) => {
  await fresh()
  const first = partial?.first, r = await fetch(base + path, { redirect: 'manual', headers: { Cookie: jar.ck(), Accept: 'text/html', ...(first ? { 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', 'X-Inertia-Version': first.version ?? '', 'X-Inertia-Partial-Component': first.component, 'X-Inertia-Partial-Data': partial.only } : {}) } }), t = await r.text()
  return { status: r.status, page: first ? (r.headers.get('x-inertia') ? JSON.parse(t) : null) : data(t) }
}
/** أيُّ مسارٍ اختلف أوّلًا */
const diff = (a, b, at = '') => { if (JSON.stringify(a) === JSON.stringify(b)) return null; if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = diff(a[k], b[k], `${at}.${k}`); if (d) return d } return `${at} (ترتيبُ المفاتيح)` } return `${at}: ${JSON.stringify(a)?.slice(0, 110)} | ${JSON.stringify(b)?.slice(0, 110)}` }
/** ساعةُ الطلب نفسِه (liveStamp.at): ثوانٍ بين السؤالين؛ وما بعُد يبقى فرقًا */
const secs = (v) => { const m = /^(\d\d):(\d\d):(\d\d)$/.exec(v ?? ''); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : NaN }
// وصندوقُ جهازٍ مفعَّل يُصدر تذكرةً لكلّ فتحةٍ كاملة في النظامين (pos_till_tickets): ختمُه (v) يتبدّل بين السؤالين، ولا يُقارَن في هذه الصفحة وحدها
const sameClock = (p, q) => { if (p?.at && q?.at && Math.abs(secs(p.at) - secs(q.at)) <= 20) q.at = p.at; if (p?.now && q?.now && Math.abs(Date.parse(p.now) - Date.parse(q.now)) <= 20000) q.now = p.now }
const unhost = (x) => JSON.parse(JSON.stringify(x ?? null).replaceAll(L, 'H').replaceAll(N, 'H'))
let n = 0; const bad = {}, seen = new Set()
// والصندوقُ وحده بعد غيره: تذكرتُه تحرّك ختمَ متجره في وجه من يُقارَن معه
const visit = async (who) => {
  const jar = await login(who); if (!jar) return
  seen.add(who)
  for (const path of PAGES[/^(super|sales_p)/.test(who) ? 'super' : 'admin']) {
    const l = await page(L, jar, path), x = await page(N, jar, path); if (!l.page) continue
    const visits = [[l, x, 'كاملة']]; if (x.page) { const only = 'notifications,context'; visits.push([await page(L, jar, path, { first: l.page, only }), await page(N, jar, path, { first: x.page, only }), 'جزئيّة']) }
    // الختمُ يحرّكه أيُّ كاتبٍ في المتجر، ومعنا الآن فاعلون آخرون منه: إن اختلف وحدَه سُئل النظامان من جديد، والحكمُ لتطابقٍ يقع فعلًا
    for (const v of visits) for (let i = 0; i < 2 && v[0].page && v[1].page && v[0].page.props?.liveStamp?.v !== v[1].page.props?.liveStamp?.v; i++) { const again = v[2] === 'كاملة' ? null : { first: l.page, only: 'notifications,context' }; v[0] = await page(L, jar, path, again); v[1] = await page(N, jar, path, again && { ...again, first: x.page }) }
    for (const [a, b, kind] of visits) for (const k of KEYS) { n++; const p = unhost(a.page?.props), q = unhost(b.page?.props), d = (k === 'liveStamp' && (sameClock(p?.[k], q?.[k]), path === '/pos' && who.includes('till') && p?.[k] && q?.[k] && (q[k].v = p[k].v)), !b.page) ? `لا صفحة (${b.status})` : k in p !== k in q ? `موجودٌ في ${k in p ? 'Laravel' : 'Node'} وحده` : diff(p[k], q[k], k); if (d) (bad[`${kind} ${k} ${d}`] ??= []).push(`${who} ${path}`) }
  }
}
await Promise.all(WHO.filter((w) => !w.includes('+till')).map(visit)); for (const w of WHO.filter((x) => x.includes('+till'))) await visit(w)
for (const [d, l] of Object.entries(bad).sort((a, b) => b[1].length - a[1].length).slice(0, 40)) console.log(`FAIL  ${l.length}×  ${d.slice(0, 330)}\n        ${l.slice(0, 4).join(' · ')}`)
if (made.length) await db.query('delete from pos_devices where id = any($1)', [made])
const f = Object.values(bad).flat().length; console.log(`${f || !seen.size ? 'FAIL' : 'PASS'}  ما تحمله كلُّ شاشة: ${seen.size} فاعلًا (${[...seen].join('، ')})، ${n} مقارنة، ${f} مختلفة`); process.exit(f || !seen.size ? 1 : 0)
