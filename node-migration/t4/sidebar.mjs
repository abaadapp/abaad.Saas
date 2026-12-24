// T4 — القائمة الجانبيّة وفق الصلاحيات: المتصفّح نفسه (Chrome واحد بلا واجهة) يفتح الصفحة نفسها على النظامين.
// جسم صفحة الدخول (لوحة التحكّم/المنتجات) والخصائص غير المنقولة تؤخذ من Laravel؛ auth والحرّاس يحسبها AdonisJS.
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

const POC = resolve(import.meta.dirname, '..')
const require = createRequire(resolve(POC, 'server/package.json'))
const puppeteer = require('puppeteer-core')
const L = `http://127.0.0.1:${process.env.ABAAD_LARAVEL_PORT ?? 8000}`
const N = `http://127.0.0.1:${process.env.ABAAD_NODE_PORT ?? 3333}`
const PW = readFileSync(resolve(POC, 'secrets/test-user-password.txt'), 'utf8').trim()
const ORACLE = JSON.parse(readFileSync(resolve(POC, 't4/data/oracle-users.json'), 'utf8'))
const PORTED = ['errors', 'csrf', 'locale', 'dir', 'flash', 'auth']
mkdirSync(resolve(POC, 't4/data/passthrough'), { recursive: true })

const absorb = (jar, res) => { for (const line of res.headers.getSetCookie()) { const [pair] = line.split(';'); const i = pair.indexOf('='); jar[pair.slice(0, i).trim()] = pair.slice(i + 1) } }
const cookieHeader = (jar) => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ')
let version
async function login(email) {
  const jar = {}
  const first = await fetch(L + '/login', { redirect: 'manual' })
  absorb(jar, first)
  version ??= JSON.parse((await first.text()).match(/<script data-page="app" type="application\/json">(.*?)<\/script>/s)[1]).version
  absorb(jar, await fetch(L + '/login', { method: 'POST', redirect: 'manual', headers: { Cookie: cookieHeader(jar), 'X-XSRF-TOKEN': decodeURIComponent(jar['XSRF-TOKEN']), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ email, password: PW }) }))
  return jar
}
async function laravelPage(jar, path) {
  const res = await fetch(L + path, { redirect: 'manual', headers: { Cookie: cookieHeader(jar), 'X-Inertia': 'true', 'X-Inertia-Version': version, 'X-Requested-With': 'XMLHttpRequest' } })
  absorb(jar, res)
  return res.status === 200 ? res.json() : null
}
const strip = (props, more = []) => ({ ...Object.fromEntries(Object.entries(props).filter(([k]) => ![...PORTED, ...more].includes(k))), auth: { planFeatures: props.auth?.planFeatures } })

const browser = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--no-first-run', '--disable-extensions'] })
const out = []
const extract = () => [...document.querySelectorAll('.ui-nav-link')].map((a) => ({ tag: a.tagName, path: a.getAttribute('href') ? new URL(a.getAttribute('href'), location.href).pathname : null, text: a.textContent.trim().replace(/\s+/g, ' '), active: a.classList.contains('is-active') }))

async function open(ctx, base, path, jar, shot) {
  const page = await ctx.newPage()
  await page.setViewport({ width: 1440, height: 1000 })
  const errors = []
  page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${new URL(r.url()).pathname}`) })
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
  for (const [name, value] of Object.entries(jar)) await ctx.setCookie({ name, value, domain: '127.0.0.1', path: '/', httpOnly: name !== 'XSRF-TOKEN' })
  if (base === N) await page.setExtraHTTPHeaders({ 'X-T4-Passthrough': 'file' })
  const res = await page.goto(base + path, { waitUntil: 'networkidle0', timeout: 30000 })
  let links = []
  if (res.status() === 200) { await page.waitForSelector('.ui-nav-link', { timeout: 10000 }).catch(() => {}); links = await page.evaluate(extract) }
  const meta = await page.evaluate(() => ({ dir: document.documentElement.dir, lang: document.documentElement.lang, title: document.title, user: document.querySelector('header')?.textContent?.trim().replace(/\s+/g, ' ').slice(0, 120) ?? null }))
  if (shot) await page.screenshot({ path: resolve(POC, 'results', shot) })
  await page.close()
  return { status: res.status(), links, errors, meta }
}

const users = Object.entries(ORACLE).filter(([, o]) => o.panelEntry && o.business_id && !o.blockReason).map(([e]) => e)
for (const email of users) {
  const o = ORACLE[email]
  const jar = await login(email)
  const entryPath = new URL(o.panelEntry).pathname
  const pages = [['entry', entryPath]]
  const entry = await laravelPage(jar, entryPath)
  if (!entry) { out.push({ email, page: entryPath, pass: false, note: 'Laravel لم يُرجع صفحة الدخول' }); continue }
  writeFileSync(resolve(POC, `t4/data/passthrough/${o.id}.entry.json`), JSON.stringify({ component: entry.component, props: strip(entry.props) }))
  const br = await laravelPage(jar, '/admin/branches')
  if (br) { writeFileSync(resolve(POC, `t4/data/passthrough/${o.id}.branches.json`), JSON.stringify(strip(br.props, ['branches']))); pages.push(['branches', '/admin/branches']) }

  for (const [slot, path] of pages) {
    const shots = ['admin_a@poc.test', 'sales_a@poc.test', 'accountant_a@poc.test'].includes(email) && slot === 'entry'
    const key = email.split('@')[0]
    const ctx = await browser.createBrowserContext()
    const l = await open(ctx, L, path, jar, shots ? `t4-sidebar-${key}-laravel.png` : null)
    const n = await open(ctx, N, path, jar, shots ? `t4-sidebar-${key}-adonis.png` : null)
    await ctx.close()
    const same = JSON.stringify(l.links) === JSON.stringify(n.links)
    const onlyL = l.links.filter((x) => !n.links.some((y) => y.path === x.path && y.text === x.text)).map((x) => x.text)
    const onlyN = n.links.filter((x) => !l.links.some((y) => y.path === x.path && y.text === x.text)).map((x) => x.text)
    const pass = l.status === 200 && n.status === 200 && same && l.links.length > 0 && n.errors.length === 0 && JSON.stringify(l.meta) === JSON.stringify(n.meta)
    out.push({ email, role: o.role, page: path, component: slot === 'entry' ? entry.component : 'Admin/Branches/Index', pass, laravelStatus: l.status, adonisStatus: n.status, links: l.links.length, adonisLinks: n.links.length, onlyLaravel: onlyL, onlyAdonis: onlyN, laravelErrors: l.errors, adonisErrors: n.errors, metaLaravel: l.meta, metaAdonis: n.meta, labels: l.links.map((x) => x.text) })
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${email} (${o.role}) ${path}: Laravel ${l.status} ${l.links.length} رابطًا | AdonisJS ${n.status} ${n.links.length} رابطًا | متطابقة=${same}${onlyL.length || onlyN.length ? ` | Laravel فقط: ${onlyL} | AdonisJS فقط: ${onlyN}` : ''}${n.errors.length ? ' | أخطاء AdonisJS: ' + n.errors.join(' ; ') : ''}${l.errors.length ? ' | أخطاء Laravel: ' + l.errors.join(' ; ') : ''}`)
  }
}
await browser.close()
const pass = out.filter((r) => r.pass).length
writeFileSync(resolve(POC, 'results/t4-sidebar.json'), JSON.stringify({ at: new Date().toISOString(), total: out.length, pass, fail: out.length - pass, results: out }, null, 1))
console.log(`\nSIDEBAR TOTAL ${out.length}  PASS ${pass}  FAIL ${out.length - pass}`)
