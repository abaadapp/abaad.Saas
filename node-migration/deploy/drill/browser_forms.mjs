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
export const url = (name, ...ids) => { let i = 0; const r = routes[name]; if (!r) throw new Error('no route ' + name); return '/' + r.uri.replace(/\{[^}]+\}/g, () => ids[i++] ?? '') }
let bad = 0, n = 0; const ok = (w, p, m = '') => { n++; if (!p) bad++; console.log(`${p ? 'PASS' : 'FAIL'}  ${w}${p ? '' : '\n      ' + m}`) }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const png = () => { const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)) } const o = Buffer.alloc(4); o.writeUInt32BE(~c >>> 0); return o }, part = (t, d) => { const h = Buffer.alloc(4); h.writeUInt32BE(d.length); const x = Buffer.concat([Buffer.from(t), d]); return Buffer.concat([h, x, crc(x)]) }, w = 80, i = Buffer.alloc(13); i.writeUInt32BE(w, 0); i.writeUInt32BE(w, 4); i[8] = 8; i[9] = 2; const row = Buffer.concat([Buffer.from([0]), ...Array(w).fill(Buffer.from([0, 0, 0].map(() => Math.random() * 255)))]); return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), part('IHDR', i), part('IDAT', deflateSync(Buffer.concat(Array(w).fill(row)))), part('IEND', Buffer.alloc(0))]) }

const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP *.abaadapp.om 127.0.0.1'] })
async function enter(who, email = 'admin_a@poc.test') {
  const x = await browser.newContext({ ignoreHTTPSErrors: true, locale: 'ar', viewport: { width: 1400, height: 1000 }, acceptDownloads: true }), page = await x.newPage(); page.setDefaultTimeout(8000)
  const s = { who, x, page, sent: [], broken: [], errors: [] }
  page.on('response', (r) => { const m = r.request().method(), u = new URL(r.url()); if (u.host !== 'app.abaadapp.om') return; if (m !== 'GET') s.sent.push({ m, u: u.pathname, s: r.status(), by: r.headers()['x-request-id'] ? 'Node' : 'Laravel' }); if (r.status() >= 400) s.broken.push(`${m} ${u.pathname.replace(/\d+/g, '#').replace(/\w{40}/, '«f»')} ${r.status()}`) })
  page.on('console', (m) => { if (m.type() === 'error') s.errors.push(m.text().replace(/https?:\/\/\S+/g, '«url»').slice(0, 160)) }); page.on('pageerror', (e) => s.errors.push('pageerror ' + String(e.message).slice(0, 160)))
  await page.goto(B + (who === 'Node' ? new URL(process.env.TRY).pathname : '/login')); await page.goto(B + '/login'); await page.fill('input[type=email], input[name=email]', email); await page.fill('input[type=password]', PW); await page.click('button[type=submit]'); await page.waitForURL(/\/(admin|pos)/, { timeout: 20000 })
  return s
}
const go = async (s, path) => { await s.page.goto(B + path, { waitUntil: 'domcontentloaded' }); await s.page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {}) }
const L = await enter('Laravel'), N = await enter('Node')

// ───── الشاشات ─────
const SCREENS = Object.entries(routes).filter(([name, r]) => /^(admin\.|profile\.edit|pos\.index)/.test(name) && (r.methods ?? []).includes('GET') && !/\{/.test(r.uri) && !/pdf|xlsx|export|feed|print|download|search|poll|stream|callback|connect|template|live|json|csv|sheet|preview|check|lookup|options|summary\.data|logout/i.test(name)).map(([name]) => name)
if (!ONLY || ONLY === 'screens') for (const name of SCREENS) {
  const seen = []; for (const s of [L, N]) { s.broken.length = s.errors.length = 0; let r = 0; try { r = (await s.page.goto(B + url(name), { waitUntil: 'domcontentloaded', timeout: 25000 }))?.status() ?? 0; await s.page.waitForLoadState('networkidle', { timeout: 9000 }).catch(() => {}) } catch (e) { r = String(e.message).split('\n')[0].slice(0, 80) } seen.push({ r, at: new URL(s.page.url()).pathname, broken: [...new Set(s.broken)].sort(), errors: [...new Set(s.errors)].filter((e) => !/status of 4/.test(e)).sort() }) }
  ok(`شاشة ${name}`, JSON.stringify(seen[0]) === JSON.stringify(seen[1]), `L ${JSON.stringify(seen[0])}\n      N ${JSON.stringify(seen[1])}`); if (SHOW && seen[0].broken.length) console.log('      both:', seen[0].broken.join(', '))
}
