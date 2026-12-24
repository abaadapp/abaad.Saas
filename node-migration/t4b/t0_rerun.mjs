// إعادة تشغيل فحوص T0 وقت التشغيل على نسخة اللقطة (منفذ 3334): عرض الصفحتين في Chrome وبروتوكول Inertia
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { writeFileSync } from 'node:fs'
const POC = resolve(import.meta.dirname, '..')
const require = createRequire(resolve(POC, 'server/package.json'))
const puppeteer = require('puppeteer-core')
const B = process.argv[2] ?? `http://127.0.0.1:${Number(process.env.ABAAD_NODE_PORT ?? 3333) + 1}`
const tag = process.argv[3] ?? 'dev'
const out = []
const rec = (name, pass, d = {}) => { out.push({ name, pass, ...d }); console.log(`${pass ? 'PASS' : 'FAIL'}  [T0-${tag}] ${name}${pass ? '' : ' ' + JSON.stringify(d).slice(0, 300)}`) }

const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-first-run', '--disable-extensions'] })
async function render(path, shot) {
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 1000 })
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
  const res = await page.goto(B + path, { waitUntil: 'networkidle0', timeout: 30000 })
  const info = await page.evaluate(() => ({ dir: document.documentElement.dir, lang: document.documentElement.lang, text: document.body.innerText.length, links: document.querySelectorAll('.ui-nav-link').length, inputs: document.querySelectorAll('input').length }))
  await page.screenshot({ path: resolve(POC, 'results', shot) })
  await page.close()
  return { status: res.status(), errors, ...info }
}
const login = await render('/login', `t4b-t0-${tag}-login.png`)
rec(`عرض Auth/Login (${login.status}، حقول ${login.inputs}، أخطاء ${login.errors.length})`, login.status === 200 && login.inputs >= 2 && login.errors.length === 0, login)
const ar = await render('/admin/branches', `t4b-t0-${tag}-branches.png`)
rec(`عرض Admin/Branches/Index عربيّ (${ar.dir}/${ar.lang}، روابط القائمة ${ar.links}، أخطاء ${ar.errors.length})`, ar.status === 200 && ar.dir === 'rtl' && ar.links > 0 && ar.errors.length === 0, ar)
const en = await render('/admin/branches?lang=en', `t4b-t0-${tag}-branches-en.png`)
rec(`الصفحة نفسها إنجليزيّ (${en.dir}/${en.lang}، أخطاء ${en.errors.length})`, en.status === 200 && en.dir === 'ltr' && en.errors.length === 0, en)
await browser.close()

if (tag === 'dev') {
  const html = await (await fetch(B + '/admin/branches')).text()
  const initial = JSON.parse(html.match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)[1])
  const h = { 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', 'X-Inertia-Version': String(initial.version) }
  const x = await fetch(B + '/admin/branches', { headers: h })
  const xp = await x.json()
  rec(`زيارة XHR ترجع كائن الصفحة (${x.status}، ${xp.component})`, x.status === 200 && x.headers.get('x-inertia') === 'true' && xp.component === 'Admin/Branches/Index' && Array.isArray(xp.props.branches))
  const part = await (await fetch(B + '/admin/branches', { headers: { ...h, 'X-Inertia-Partial-Component': 'Admin/Branches/Index', 'X-Inertia-Partial-Data': 'branches' } })).json()
  rec(`تحميل جزئيّ يقتصر على branches (${Object.keys(part.props).join(', ')})`, Object.keys(part.props).includes('branches') && Object.keys(part.props).length < Object.keys(xp.props).length + 1)
  const stale = await fetch(B + '/admin/branches', { headers: { ...h, 'X-Inertia-Version': 'stale' }, redirect: 'manual' })
  rec(`نسخة قديمة ⇒ ${stale.status} مع x-inertia-location`, stale.status === 409 && !!stale.headers.get('x-inertia-location'))
}
writeFileSync(resolve(POC, `results/t4b-t0-rerun-${tag}.json`), JSON.stringify(out, null, 1))
console.log(`T0-${tag} TOTAL ${out.length} PASS ${out.filter((r) => r.pass).length}`)
