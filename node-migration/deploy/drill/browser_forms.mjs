// متصفّحٌ حقيقيٌّ على النظامين من خلال nginx: كلُّ شاشةٍ في القائمة تُفتح، ثمّ كلُّ نموذجٍ يُملأ ويُرسل كما يرسله التاجر، مرّةً على Laravel ومرّةً على Node.
// يُقارَن: ما أُرسل (الطريقةُ والمسارُ والرمز)، والرسالةُ التي ظهرت، وما كُتب في كلّ جدول، وأخطاءُ المتصفّح والطلباتُ الساقطة. النسخةُ المعزولة وحدها.
//   DRILL_DIR=… PW_FILE=… TRY=<رابطُ try> node browser_forms.mjs [screens|forms|<اسمٌ من الأسماء>]
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { deflateSync } from 'node:zlib'
const { chromium } = createRequire(import.meta.url)('playwright')
const D = process.env.DRILL_DIR, B = 'https://app.abaadapp.om', pg = createRequire(D + '/opt/abaad-node/app/x.js')('pg'), env = (k) => new RegExp(`^${k}=(.*)$`, 'm').exec(readFileSync(D + '/abaad/.env', 'utf8'))?.[1].replace(/^"|"$/g, '')
if (env('DB_PORT') === '5432') throw new Error('not an isolated copy')
const c = new pg.Client({ host: '127.0.0.1', port: Number(env('DB_PORT')), user: 'abaad_poc', database: env('DB_DATABASE') }); await c.connect(); const q = async (s, p) => (await c.query(s, p)).rows, PW = readFileSync(process.env.PW_FILE, 'utf8').trim(), ONLY = process.argv[2] ?? '', SHOW = process.env.SHOW
const zig = JSON.parse(readFileSync(D + '/opt/abaad-node/data/t4/data/ziggy.json', 'utf8')), routes = zig.routes ?? zig
const url = (name, ...ids) => { let i = 0; const r = routes[name]; if (!r) throw new Error('no route ' + name); return '/' + r.uri.replace(/\{[^}]+\}/g, () => ids[i++] ?? '') }
let bad = 0, n = 0; const ok = (w, p, m = '') => { n++; if (!p) bad++; console.log(`${p ? 'PASS' : 'FAIL'}  ${w}${p ? '' : '\n      ' + m}`) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const png = () => { const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)) } const o = Buffer.alloc(4); o.writeUInt32BE(~c >>> 0); return o }, part = (t, d) => { const h = Buffer.alloc(4); h.writeUInt32BE(d.length); const x = Buffer.concat([Buffer.from(t), d]); return Buffer.concat([h, x, crc(x)]) }, w = 80, i = Buffer.alloc(13); i.writeUInt32BE(w, 0); i.writeUInt32BE(w, 4); i[8] = 8; i[9] = 2; const row = Buffer.concat([Buffer.from([0]), ...Array(w).fill(Buffer.from([0, 0, 0].map(() => Math.random() * 255)))]); return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), part('IHDR', i), part('IDAT', deflateSync(Buffer.concat(Array(w).fill(row)))), part('IEND', Buffer.alloc(0))]) }

const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP *.abaadapp.om 127.0.0.1'] })
async function enter(who, email = 'admin_a@poc.test') {
  const x = await browser.newContext({ ignoreHTTPSErrors: true, locale: 'ar', viewport: { width: 1400, height: 1000 }, acceptDownloads: true }), page = await x.newPage(); page.setDefaultTimeout(8000)
  const s = { who, x, page, sent: [], broken: [], errors: [] }
  page.on('response', (r) => { const m = r.request().method(), u = new URL(r.url()); if (u.host !== 'app.abaadapp.om') return; if (m !== 'GET') s.sent.push({ m, u: u.pathname, s: r.status(), by: r.headers()['x-request-id'] ? 'Node' : 'Laravel' }); if (r.status() >= 400) s.broken.push(`${m} ${u.pathname.replace(/\d+/g, '#').replace(/\w{40}/, '«f»')} ${r.status()}`) })
  page.on('console', (m) => { if (m.type() === 'error') s.errors.push(m.text().replace(/https?:\/\/\S+/g, '«url»').slice(0, 160)) }); page.on('pageerror', (e) => s.errors.push('pageerror ' + String(e.message).slice(0, 160)))
  await page.goto(B + (who === 'Node' ? new URL(process.env.TRY).pathname : '/login')); await page.goto(B + '/login'); await page.fill('input[type=email], input[name=email]', email); await page.fill('input[type=password]', PW); await page.click('button[type=submit]'); await page.waitForURL(/\/(admin|pos|super-admin)/, { timeout: 20000 })
  return s
}
const go = async (s, path) => { await s.page.goto(B + path, { waitUntil: 'domcontentloaded' }); await s.page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {}) }
let L = await enter('Laravel'), N = await enter('Node'), me = 'admin_a@poc.test'
const as = async (email) => { if (email === me) return; await L.x.close(); await N.x.close(); L = await enter('Laravel', email); N = await enter('Node', email); me = email }

// ───── الشاشات ─────
const SCREENS = Object.entries(routes).filter(([name, r]) => /^(admin\.|profile\.edit|pos\.index)/.test(name) && (r.methods ?? []).includes('GET') && !/\{/.test(r.uri) && !/pdf|xlsx|export|feed|print|download|search|poll|stream|callback|connect|template|live|json|csv|sheet|preview|check|lookup|options|summary\.data|logout/i.test(name)).map(([name]) => name)
if (!ONLY || ONLY === 'screens') for (const name of SCREENS) {
  const seen = []; for (const s of [L, N]) { s.broken.length = s.errors.length = 0; let r = 0; try { r = (await s.page.goto(B + url(name), { waitUntil: 'domcontentloaded', timeout: 25000 }))?.status() ?? 0; await s.page.waitForLoadState('networkidle', { timeout: 9000 }).catch(() => {}) } catch (e) { r = String(e.message).split('\n')[0].slice(0, 80) } seen.push({ r, at: new URL(s.page.url()).pathname, broken: [...new Set(s.broken)].sort(), errors: [...new Set(s.errors)].filter((e) => !/status of 4/.test(e)).sort() }) }
  ok(`شاشة ${name}`, JSON.stringify(seen[0]) === JSON.stringify(seen[1]), `L ${JSON.stringify(seen[0])}\n      N ${JSON.stringify(seen[1])}`); if (SHOW && seen[0].broken.length) console.log('      both:', seen[0].broken.join(', '))
}

// ───── النماذج ─────
let run = 0
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF')
/** يدُ التاجر على الشاشة: يفتح، ويضغط، ويملأ ما فرغ، ويحفظ */
const hand = (s) => { const { page } = s, box = async () => { const d = page.getByRole('dialog').last(); return (await d.count()) && (await d.isVisible()) ? d : page.locator('main').first() }
  const click = async (what, o = {}) => { const b = await box(), re = what instanceof RegExp ? what : new RegExp('^\\s*' + what + '\\s*$'); let l = b.getByRole('button', { name: re }).or(b.getByRole('link', { name: re })).or(b.getByRole('tab', { name: re })).or(b.getByRole('radio', { name: re })).or(b.getByRole('menuitem', { name: re })).filter({ visible: true }); if (!(await l.count())) l = page.getByRole('button', { name: re }).or(page.getByRole('menuitem', { name: re })).or(page.getByRole('tab', { name: re })).or(page.getByText(re)).filter({ visible: true }); await (o.last ? l.last() : l.first()).click(o); await wait(o.pause ?? 350) }
  const fill = async (over = {}, o = {}) => { const b = o.in ? page.locator(o.in).first() : await box(), done = []
    for (const kind of ['input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]):not([type=search])', 'textarea']) { const l = b.locator(kind); for (let i = 0; i < await l.count(); i++) { const e = l.nth(i); if (!(await e.isVisible().catch(() => false)) || !(await e.isEditable().catch(() => false))) continue
      const a = await e.evaluate((x) => ({ t: x.type, m: x.inputMode, v: x.value, p: x.placeholder ?? '', r: x.required, l: (x.closest('label') ?? x.parentElement?.parentElement)?.innerText?.slice(0, 80) ?? '' })), key = Object.keys(over).find((k) => new RegExp(k).test(a.l + ' ' + a.p)); if (/بحث|ابحث/.test(a.p)) continue
      const v = key ? over[key] : a.v !== '' && a.v !== '0' ? null : a.t === 'email' ? `f${run}@poc.test` : a.t === 'tel' || /968|هاتف|الجوال|واتساب/.test(a.p + a.l) ? '9' + String(1e6 + run * 37 + i).slice(-7) : a.t === 'number' || /decimal|numeric/.test(a.m) ? '2' : a.t === 'date' ? '2026-12-20' : a.t === 'url' ? 'https://example.test' : ['text', 'textarea'].includes(a.t) && (o.all || a.r || kind === 'textarea' || /اسم|عنوان|وصف|ملاحظ|سبب/.test(a.l)) ? `تجربة ${run}` : null
      if (v === null || v === undefined) continue; await e.fill(String(v)).catch(() => {}); done.push(a.l.split('\n')[0] || a.p) } }
    const sel = b.locator('[role=combobox][data-placeholder]'); for (let k = 0; k < 6 && (await sel.count()) && !o.noSelect; k++) { const e = sel.first(); if (!(await e.isVisible().catch(() => false)) || !(await e.isEnabled().catch(() => false))) break; await e.click(); await wait(200); const op = page.getByRole('option').filter({ visible: true }), m = await op.count(); if (m) await op.nth(m - 1).click(); else await page.keyboard.press('Escape'); await wait(200); if (await e.getAttribute('data-placeholder').catch(() => null) !== null && k > 2) break }
    return done }
  const file = async (kind = 'png', at = 0) => { const b = await box(); let l = b.locator('input[type=file]'); if (!(await l.count())) l = page.locator('input[type=file]'); await l.nth(at).setInputFiles(kind === 'png' ? { name: 'p.png', mimeType: 'image/png', buffer: png() } : kind === 'pdf' ? { name: 'd.pdf', mimeType: 'application/pdf', buffer: Buffer.concat([PDF, Buffer.from('\n%' + run)]) } : kind); await wait(600) }
  const save = async (what) => { const before = s.sent.length; if (what) await click(what); else { const b = await box(); await b.locator('button[type=submit]').filter({ visible: true }).last().click() } for (let i = 0; i < 40 && s.sent.length === before; i++) await wait(100); await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {}); await wait(350) }
  /** ملفٌّ يُرسل بمجرّد اختياره */
  const drop = async (kind = 'png') => { const n = s.sent.length; await file(kind); for (let i = 0; i < 40 && s.sent.length === n; i++) await wait(100); await wait(900) }
  return { s, page, drop, open: (name, ...ids) => go(s, name.startsWith('/') ? name : url(name, ...ids)), click, fill, file, save, box, last: async (sql, p = []) => Object.values((await q(sql, p))[0] ?? {})[0] } }
const tables = (await q("select c.relname t, exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'id' and not attisdropped) id from pg_class c where relkind = 'r' and relnamespace = 'public'::regnamespace and relname not in ('sessions', 'cache', 'cache_locks') order by 1")).map((r) => r.t)
const mark = async () => (await q('select pg_snapshot_xmax(pg_current_snapshot())::text x'))[0].x
const DROP = /^(id|number|code|sku|barcode|slug|xmin)$|_at$|_on$|_id$|_ids$|token|key|uuid|hash|fingerprint|signature|password|avatar|image|path|logo|file/
const tidy = (v) => (typeof v === 'string' ? (/^-?\d+(\.\d+)?$/.test(v) && !/^9\d{7}$/.test(v) ? v : v.length > 400 ? '«طويل»' : v.replace(/[A-Za-z0-9]{40}/g, '«f»').replace(/\d+/g, '#')) : v !== null && typeof v === 'object' ? '«json»' : v)
async function written(from) { const out = {}; for (const t of tables) { const rows = (await q(`select to_jsonb(x) j from "${t}" x where xmin::text::bigint >= $1::bigint`, [from])).map((r) => JSON.stringify(Object.fromEntries(Object.entries(r.j).filter(([k]) => !DROP.test(k)).map(([k, v]) => [k, tidy(v)])))).sort(); if (rows.length) out[t] = rows } return out }
async function form(name, act, o = {}) {
  if (ONLY && ONLY !== 'forms' && !name.includes(ONLY)) return
  await as(o.as ?? 'admin_a@poc.test')
  const res = []
  for (const s of [L, N]) { run++; s.sent.length = s.broken.length = s.errors.length = 0; const said = [], keep = async (r) => { try { if (r.headers()['x-inertia'] !== 'true') return; const p = (await r.json()).props; if (p?.flash?.toast) said.push(`${p.flash.toast.type}: ${tidy(p.flash.toast.msg)}`); if (p?.errors && Object.keys(p.errors).length) said.push('errors ' + tidy(JSON.stringify(p.errors))) } catch { /* تحويل */ } }; s.page.on('response', keep)
    const from = await mark(); let stop = null; try { await act(hand(s)) } catch (e) { stop = String(e.message).split('\n').filter((x) => x.trim()).slice(0, 3).join(' ').replace(/\x1b\[\d+m/g, '').slice(0, 260); if (SHOW && s === L) { await s.page.screenshot({ path: `/tmp/bf-${name.replace(/[ :/]+/g, '-')}.png` }).catch(() => {}); stop += '\n      أزرارٌ ظاهرة: ' + (await s.page.locator('button:visible, a[role=button]:visible, [role=tab]:visible').allInnerTexts()).map((x) => x.trim()).filter(Boolean).slice(0, 45).join(' ¦ ') } } finally { s.page.off('response', keep); await s.page.keyboard.press('Escape').catch(() => {}) }
    const mine = s.sent.filter((x) => !/heartbeat|ping|poll|live|preview|logout|login/.test(x.u)); res.push({ stop, sent: mine.map((x) => `${x.m} ${x.u.replace(/\d+/g, '#')} ${x.s}`), by: mine.every((x) => x.by === s.who), said: [...new Set(said)], broken: [...new Set(s.broken)].sort(), errors: [...new Set(s.errors)].filter((e) => !/status of 4/.test(e)).sort(), rows: await written(from) }) }
  const [a, b] = res, good = (r) => !r.stop && r.sent.length > 0 && r.sent.every((x) => / [23]\d\d$/.test(x)) && r.by && !r.said.some((x) => /^(errors|error|danger)/.test(x)), same = JSON.stringify([a.sent, a.said, a.broken, a.errors, a.rows]) === JSON.stringify([b.sent, b.said, b.broken, b.errors, b.rows])
  const diff = () => { const d = []; for (const k of ['stop', 'sent', 'said', 'broken', 'errors']) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) d.push(`${k}: L ${JSON.stringify(a[k])} N ${JSON.stringify(b[k])}`); for (const t of new Set([...Object.keys(a.rows), ...Object.keys(b.rows)])) if (JSON.stringify(a.rows[t]) !== JSON.stringify(b.rows[t])) d.push(`${t}: L ${(a.rows[t] ?? []).length} N ${(b.rows[t] ?? []).length} ${JSON.stringify((a.rows[t] ?? []).filter((x) => !(b.rows[t] ?? []).includes(x))).slice(0, 700)} ⇄ ${JSON.stringify((b.rows[t] ?? []).filter((x) => !(a.rows[t] ?? []).includes(x))).slice(0, 700)}`); return d.join('\n      ') }
  if (!good(a) && !o.refused) { ok(name, false, `لم يكتمل على Laravel نفسه (الاختبارُ لا النظام): ${a.stop ?? ''} ${JSON.stringify([a.sent, a.said])}\n      N ${b.stop ?? ''} ${JSON.stringify([b.sent, b.said])}`); return }
  ok(`${name} — ${a.sent.join(' · ')} — ${a.said.join(' | ').slice(0, 90)} — ${Object.entries(a.rows).map(([t, r]) => `${t}:${r.length}`).join(' ')}`, same && (o.refused || good(b)), diff())
}
await (await import('./browser_forms_list.mjs')).default({ form, q, wait, as })
await browser.close(); await c.end(); console.log(`${bad ? 'FAIL' : 'PASS'}  المتصفّح على النظامين — ${n} فحصًا، ${bad} ساقط`); process.exit(bad ? 1 : 0)
