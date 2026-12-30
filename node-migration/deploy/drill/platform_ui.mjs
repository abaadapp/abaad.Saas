// شاشاتُ مدير المنصّة في متصفّحٍ حقيقيّ، مكتبًا وجوّالًا: تفتح، بلا خطأٍ ولا تمريرٍ أفقيّ. على النسخة المعزولة وحدها.   DRILL_DIR=… PW_FILE=… [SHOT=<مجلّد>] node platform_ui.mjs
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const { chromium } = createRequire(import.meta.url)('playwright'), B = 'https://app.abaadapp.om', PW = readFileSync(process.env.PW_FILE, 'utf8').trim(); let bad = 0
const b = await chromium.launch({ args: ['--host-resolver-rules=MAP *.abaadapp.om 127.0.0.1'] })
for (const [who, viewport] of [['مكتب', { width: 1366, height: 860 }], ['جوّال', { width: 390, height: 844 }]]) {
  const x = await b.newContext({ ignoreHTTPSErrors: true, locale: 'ar', viewport }), p = await x.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('response', (r) => { if (r.status() >= 400 && !/favicon|(avatars|logos)\/fill/.test(r.url())) errs.push(`${r.status()} ${new URL(r.url()).pathname}`) })
  await p.goto(B + '/login'); await p.fill('input[type=email], input[name=email]', 'super@poc.test'); await p.fill('input[type=password]', PW); await p.click('button[type=submit]'); await p.waitForURL(/super-admin/, { timeout: 30000 })
  for (const path of ['/super-admin/dashboard', '/super-admin/sectors', '/super-admin/subscriptions/plans', '/super-admin/subscriptions/addons', '/super-admin/trials', '/super-admin/businesses', '/super-admin/businesses/5', '/super-admin/businesses/create', '/super-admin/subscriptions', '/super-admin/signup-requests/new']) {
    errs.length = 0; const r = await p.goto(B + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(500); const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), text = (await p.locator('main, #app').first().innerText()).length, fine = r.status() === 200 && !errs.length && wide <= 1 && text > 120
    if (!fine) bad++; console.log(`${fine ? 'PASS' : 'FAIL'}  ${who} ${path}${fine ? '' : ` ${r.status()} عرضٌ زائد ${wide} نصّ ${text} ${errs.slice(0, 3).join(' | ')}`}`); if (process.env.SHOT && /plans|\/5$/.test(path)) await p.screenshot({ path: `${process.env.SHOT}/${who === 'مكتب' ? 'd' : 'm'}-${path.split('/').pop()}.png` }) } }
await b.close(); console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0)
