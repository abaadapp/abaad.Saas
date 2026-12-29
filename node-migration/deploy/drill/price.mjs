// متصفّحٌ حقيقيٌّ يحدّد السعرَ ويلصق فوقه من الحافظة، ويكتب، ويحفظ؛ والسعرُ يُقرأ من القاعدة. على النسخة المعزولة وحدها.
//   DRILL_DIR=… PW_FILE=… node price.mjs
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright'), D = process.env.DRILL_DIR, B = 'https://app.abaadapp.om', pg = createRequire(D + '/opt/abaad-node/app/x.js')('pg'), env = (k) => new RegExp(`^${k}=(.*)$`, 'm').exec(readFileSync(D + '/abaad/.env', 'utf8'))?.[1].replace(/^"|"$/g, '')
if (env('DB_PORT') === '5432') throw new Error('not an isolated copy')
const c = new pg.Client({ host: '127.0.0.1', port: Number(env('DB_PORT')), user: 'abaad_poc', database: env('DB_DATABASE') }); await c.connect(); const q = async (s, p) => (await c.query(s, p)).rows, PW = readFileSync(process.env.PW_FILE, 'utf8').trim()
let bad = 0; const ok = (w, p, m = '') => { if (!p) bad++; console.log(`${p ? 'PASS' : 'FAIL'}  ${w}${p ? '' : '  ' + m}`) }
const b = await chromium.launch({ args: ['--host-resolver-rules=MAP *.abaadapp.om 127.0.0.1'] }), x = await b.newContext({ ignoreHTTPSErrors: true, locale: 'ar', permissions: ['clipboard-read', 'clipboard-write'] }), p = await x.newPage()
await p.goto(B + '/login'); await p.fill('input[type=email], input[name=email]', 'admin_a@poc.test'); await p.fill('input[type=password]', PW); await p.click('button[type=submit]'); await p.waitForURL(/admin/, { timeout: 30000 })
const paste = async (el, text) => { await p.evaluate((t) => navigator.clipboard.writeText(t), text); await el.focus(); await p.keyboard.press('Control+A'); await p.keyboard.press('Control+V'); return el.inputValue() }
const [prod] = await q('select id, name, price::text from products where business_id = 1 and deleted_at is null order by id limit 1'), num = (v) => Number(v)
// كلُّ حقلٍ عشريٍّ ظاهرٍ في هذه الشاشات: لصقٌ عاديّ، وبأرقامٍ عربيّة، وكتابةٌ فوق المحدَّد
const PRICING = 'التسعير', edit = `/admin/products/${prod.id}/edit`, press = async (t) => { await p.locator('main button').filter({ hasText: t }).first().click(); await p.waitForTimeout(900) }
for (const [path, open] of [[edit, PRICING], ['/admin/products/create', PRICING], ['/admin/products', /^\s*[\d.,]+ ر\.ع/], ['/admin/expenses', 'مصروف جديد'], ['/admin/purchases/create']]) {
  await p.goto(B + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(800); if (open) await press(open); const l = p.locator('input[inputmode=decimal]:visible:enabled'), n = await l.count(), wrong = []
  for (let i = 0; i < n; i++) { const el = l.nth(i), at = (await el.getAttribute('name')) ?? (await el.getAttribute('id')) ?? i; for (const [t, w] of [['12.5', 12.5], ['٧٫٢٥٠', 7.25], ['1,250.500', 1250.5]]) { await el.fill('9.9').catch(() => {}); const v = await paste(el, t); if (num(v) !== w) wrong.push(`${at}: ${t} → ${v}`) }
    await el.fill('9.9'); await el.focus(); await p.keyboard.press('Control+A'); await p.keyboard.type('3.75'); if (num(await el.inputValue()) !== 3.75) wrong.push(`${at}: كتابة → ${await el.inputValue()}`) }
  ok(`${path}: ${n} حقلًا`, n > 0 && !wrong.length, wrong.slice(0, 6).join(' | ')) }
// والحفظ: السعرُ في القاعدة
await p.goto(B + edit, { waitUntil: 'networkidle' }); await p.waitForTimeout(800); await press(PRICING); const l = p.locator('input[inputmode=decimal]:visible:enabled'); let at = -1; for (let i = 0; i < await l.count(); i++) if (num(await l.nth(i).inputValue()) === num(prod.price)) { at = i; break }
if (at < 0) ok('خانةُ السعر', false, prod.price); else { await paste(l.nth(at), '12.5'); const done = p.waitForResponse((r) => r.request().method() === 'POST' && /products\/\d+$/.test(new URL(r.url()).pathname), { timeout: 20000 }); await p.locator('main button[type=submit], form button[type=submit]').last().click(); await done.catch(() => {}); await p.waitForTimeout(800); const [now] = await q('select price::text from products where id = $1', [prod.id]); ok('حُفظ 12.5 فوق السعر السابق', num(now.price) === 12.5, `القاعدة: ${now.price}`); await q('update products set price = $2 where id = $1', [prod.id, prod.price]) }
console.log(`SERVED ${readFileSync(D + '/opt/abaad-node/SOURCE_COMMIT', 'utf8').slice(0, 9)} ${bad ? 'FAIL' : 'PASS'}`); await b.close(); await c.end(); process.exit(bad ? 1 : 0)
