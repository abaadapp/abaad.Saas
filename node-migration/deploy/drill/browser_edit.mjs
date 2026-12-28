// متصفّحٌ حقيقيٌّ يحفظ ما تحفظه النماذجُ التي ترفع ملفًّا: تعديلُ منتجٍ بصورةٍ وبلا صورة، والملفُّ الشخصيّ. على النظامين من خلال nginx، والصفُّ يُقرأ من القاعدة.
//   DRILL_DIR=… PW_FILE=… TRY=<رابطُ try> node browser_edit.mjs
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright')
const D = process.env.DRILL_DIR, B = 'https://app.abaadapp.om', pg = createRequire(D + '/opt/abaad-node/app/x.js')('pg'), env = (k) => new RegExp(`^${k}=(.*)$`, 'm').exec(readFileSync(D + '/abaad/.env', 'utf8'))?.[1].replace(/^"|"$/g, '')
if (env('DB_PORT') === '5432') throw new Error('not an isolated copy')
const c = new pg.Client({ host: '127.0.0.1', port: Number(env('DB_PORT')), user: 'abaad_poc', database: env('DB_DATABASE') }); await c.connect(); const q = async (s, p) => (await c.query(s, p)).rows, PW = readFileSync(process.env.PW_FILE, 'utf8').trim()
const { deflateSync } = await import('node:zlib')
/** لونٌ لكلّ مرّة: الصورةُ نفسُها مرّتين لا تُحفظ مرّتين */
const png = () => { const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)) } const o = Buffer.alloc(4); o.writeUInt32BE(~c >>> 0); return o }, part = (n, d) => { const h = Buffer.alloc(4); h.writeUInt32BE(d.length); const x = Buffer.concat([Buffer.from(n), d]); return Buffer.concat([h, x, crc(x)]) }, w = 40, i = Buffer.alloc(13); i.writeUInt32BE(w, 0); i.writeUInt32BE(w, 4); i[8] = 8; i[9] = 2; const row = Buffer.concat([Buffer.from([0]), ...Array(w).fill(Buffer.from([Math.random() * 255, Math.random() * 255, Math.random() * 255]))]); return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), part('IHDR', i), part('IDAT', deflateSync(Buffer.concat(Array(w).fill(row)))), part('IEND', Buffer.alloc(0))]) }
let bad = 0; const ok = (w, p, m = '') => { if (!p) bad++; console.log(`${p ? 'PASS' : 'FAIL'}  ${w}${p ? '' : '  ' + m}`) }
const [p] = await q('select id, name, price from products where business_id = 1 and deleted_at is null order by id limit 1')
const b = await chromium.launch({ args: ['--host-resolver-rules=MAP *.abaadapp.om 127.0.0.1'] })
await q('delete from product_images where product_id = $1', [p.id]) // حدُّ الصور خمس
for (const [who, start] of [['Laravel', '/login'], ['Node', new URL(process.env.TRY).pathname]]) {
  const x = await b.newContext({ ignoreHTTPSErrors: true, locale: 'ar' }), page = await x.newPage(), seen = []; let by = ''
  page.on('response', (r) => { if (r.request().method() !== 'GET') { seen.push(`${r.request().method()} ${new URL(r.url()).pathname} ${r.status()}`); by = r.headers()['x-request-id'] ? 'Node' : 'Laravel' } })
  await page.goto(B + start); await page.goto(B + '/login'); await page.fill('input[type=email], input[name=email]', 'admin_a@poc.test'); await page.fill('input[type=password]', PW); await page.click('button[type=submit]'); await page.waitForURL(/admin/, { timeout: 20000 })
  const save = async (label) => { seen.length = 0; const done = page.waitForResponse((r) => r.request().method() === 'POST' && /products\/\d+$|profile$/.test(new URL(r.url()).pathname), { timeout: 20000 }); await page.locator('main button[type=submit], form button[type=submit]').last().click(); await done.catch(() => {}); await page.waitForTimeout(800); return seen.join(', ') }
  const now = async () => (await q('select name, price, image, updated_at from products where id = $1', [p.id]))[0]
  await page.goto(`${B}/admin/products/${p.id}/edit`, { waitUntil: 'networkidle' }); const nm = page.locator('input').filter({ hasNot: page.locator('x') }); let at = -1; for (let i = 0; i < await nm.count(); i++) if ((await nm.nth(i).inputValue().catch(() => '')) === p.name) { at = i; break }
  if (at < 0) { ok(`${who}: خانةُ الاسم`, false); continue }
  const n1 = `${p.name} ${who} 1`; await nm.nth(at).fill(n1); let s = await save(); ok(`${who}: منتجٌ بلا صورة — حُفظ`, (await now()).name === n1 && by === who, `${by} ${s}`)
  // الصورةُ لها طلبُها، ثمّ «حفظ» لبقيّة المنتج: كما فعل المالك
  const pics = async () => Number((await q("select (select count(*) from product_images where product_id = $1) + (select count(*) from products where id = $1 and coalesce(image, '') <> '') n", [p.id]))[0].n)
  await page.goto(`${B}/admin/products/${p.id}/edit`, { waitUntil: 'networkidle' }); const was = await pics(); seen.length = 0; await page.getByText('صور المنتج', { exact: true }).first().click(); const up = page.waitForResponse((r) => /images$/.test(new URL(r.url()).pathname) && r.request().method() === 'POST', { timeout: 15000 }).catch(() => null)
  await page.locator('input[type=file]').first().setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: png() }, { timeout: 8000 }); await up; await page.waitForTimeout(800); ok(`${who}: صورةُ منتجٍ — رُفعت`, (await pics()) === was + 1 && by === who, `${by} ${seen} ${was} ${await pics()}`)
  s = await save(); ok(`${who}: وحفظُ المنتج بعدها`, / (302|303)$/.test(s) && by === who, `${by} ${s}`)
  // الملفُّ الشخصيّ بصورةٍ، وهو أيضًا POST ومعه ‎_method‎
  const face = async () => (await q("select avatar from users where email = 'admin_a@poc.test'"))[0].avatar
  await page.goto(B + '/profile', { waitUntil: 'networkidle' }); const old = await face(); await page.locator('input[type=file]').first().setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: png() }, { timeout: 8000 }); await page.waitForTimeout(400); s = await save(); ok(`${who}: صورةُ الملفّ الشخصيّ — حُفظت`, (await face()) !== old && by === who, `${by} ${s} ${await face()}`)
  await q('update products set name = $2 where id = $1', [p.id, p.name]); await x.close()
}
await b.close(); await c.end(); console.log(`${bad ? 'FAIL' : 'PASS'}  المتصفّح`); process.exit(bad ? 1 : 0)
