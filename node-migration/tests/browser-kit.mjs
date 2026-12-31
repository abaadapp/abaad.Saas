// What a test of the screens needs: Chromium, a sign-in through the form, and an ear for all that goes wrong on a page.
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { after } from 'node:test'
import { world } from './kit.mjs'

const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true })
const routes = JSON.parse(readFileSync(resolve(import.meta.dirname, '../manifest/routes.json'), 'utf8')).routes
export const VIEWS = { computer: { viewport: { width: 1366, height: 860 } }, telephone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } }
/**
 * Screens that do not open by their own address in this world: what they answer instead, and why. Each is asked all the
 * same, so one that begins to open fails here until it is taken off the list and looked at like the others.
 */
const NO_FILE = 'shows a file that was just given; alone it goes back to its list'
export const ASIDE = {
  '/admin/customers/import/preview': ['/admin/customers', NO_FILE], '/admin/products/import/preview': ['/admin/products', NO_FILE], '/admin/suppliers/import/preview': ['/admin/suppliers', NO_FILE],
  '/admin/inventory/stock-count': [404, 'an accounting policy that is not offered yet'],
  '/admin/settings/customer-portal': [404, 'one shop alone has a portal'],
  '/admin/website/seo/store': ['/admin/website/seo', 'for a shop on the ready theme; this one built its site'],
  '/pos/setup': ['/pos', 'asked once: this device has its box'],
  '/admin/integrations/whatsapp-business': [404, 'opens where the second application of Meta is set up'],
  '/forgot-password': [404, 'recovery by mail is off for everybody (DEC-005)'],
}
/** A fault that is known and waits for its own repair: told on every run, and failing again if it grows. The repair takes its line away */
const KNOWN = [{ url: /^\/pos\//, view: 'telephone', px: 30, why: 'the head of the till is wider than a narrow telephone (docs/engineering/STATUS.md, open faults)' }]
/** A request beside the pages takes a connection of its own: one kept open is closed by the server after six seconds, and the next request on it at that very moment is cut (seen on GitHub, ECONNRESET) */
const ALONE = { Connection: 'close' }
/** Every page of the manifest that begins so and carries no number. The list of routes is the list of screens: a new page is opened by itself */
export const pages = (start) => [...new Set(routes.filter((r) => r.method === 'GET' && r.inertia_components.length && !r.domain && !r.uri.includes('{') && r.uri.startsWith(start)).map((r) => r.uri))].sort()

/** The invented world with every feature open, and a browser that ends with the file */
export async function screens() {
  const w = await world({ connections: 5, settings: { BIO_BUSINESSES: '1,2' } }), { chromium } = createRequire(import.meta.url)('playwright')
  await w.wholePlan()
  for (const [k, v] of Object.entries({ whatsapp_enabled: '1', whatsapp_campaigns: 'all', channel_automations: 'all', instagram_automations: 'all', instagram_link: 'all', instagram_config_id: '555' })) await w.q('insert into settings (business_id, key, value) values (null, $1, $2)', [k, v])
  await w.q("update businesses set whatsapp_enabled = true, whatsapp_mode = 'business_own', whatsapp_own_allowed = true, whatsapp_conversations_enabled = true, whatsapp_inbox_enabled = true, boutiques_enabled = true, order_notes_and_edits_enabled = true, customer_invoice_preparation_enabled = true")
  await w.q("insert into customers (business_id, name, phone, created_at, updated_at) values (1, 'زبون المتجر الأوّل', '96890000001', now(), now()), (2, 'زبون المتجر الثاني', '96890000002', now(), now())")
  assert.equal((await (await w.as('admin_a')).post('/admin/website', { template: 'modern' })).status, 302)
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {}); after(() => browser.close())

  /** All that a user would see broken or the console would say, gathered for one page */
  w.listen = (page) => {
    const bad = []
    page.on('pageerror', (e) => bad.push('error: ' + e.message.slice(0, 200)))
    page.on('console', (m) => { if (m.type() === 'error') bad.push('console: ' + m.text().slice(0, 200).replace(/\s+/g, ' ')) })
    page.on('requestfailed', (r) => { if (r.url().startsWith(w.base) && r.failure()?.errorText !== 'net::ERR_ABORTED') bad.push(`failed: ${r.method()} ${r.url().slice(w.base.length)} ${r.failure()?.errorText}`) })
    page.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(w.base)) bad.push(`${r.status()} ${r.request().method()} ${r.url().slice(w.base.length)}`) })
    return bad
  }
  /** A person's own browser, signed in through the form; null is a visitor. Nothing leaves the machine */
  w.browserOf = async (who, { view = 'computer', lang = 'ar' } = {}) => {
    const ctx = await browser.newContext({ ...VIEWS[view], locale: 'ar', timezoneId: 'Asia/Muscat' }); ctx.setDefaultTimeout(8000)
    await ctx.route((u) => u.origin !== w.base && u.protocol.startsWith('http'), (r) => r.fulfill({ status: 204, body: '' }))
    const p = await ctx.newPage(); await p.goto(w.base + '/login')
    if (who) {
      await p.fill('input[type=email], input[name=email]', who + '@poc.test'); await p.fill('input[type=password]', 'test-only')
      await Promise.all([p.waitForURL((u) => !['/', '/login'].includes(u.pathname)), p.click('button[type=submit]')])
    }
    if (lang !== 'ar') { const token = decodeURIComponent((await ctx.cookies()).find((c) => c.name === 'XSRF-TOKEN').value); await ctx.request.post(w.base + '/language', { headers: { ...ALONE, 'X-XSRF-TOKEN': token }, form: { locale: lang }, maxRedirects: 0 }) }
    await p.close(); return ctx
  }
  /** The till asks once which box this device is */
  w.till = async (page) => {
    await page.goto(w.base + '/pos', { waitUntil: 'networkidle' }); if (!page.url().includes('/setup')) return
    const fresh = page.locator('button', { hasText: 'صندوق جديد' }); if (await fresh.count()) await fresh.click() // asked only when the shop has boxes already
    await page.locator('button', { hasText: 'اختر الفرع' }).first().click(); await page.getByRole('option', { name: /الرئيسي/ }).first().click()
    await page.getByPlaceholder('كاشير 01').fill('جهاز ' + Date.now().toString(36)); await page.locator('button', { hasText: 'تفعيل الجهاز' }).click(); await page.waitForURL((u) => u.pathname === '/pos')
  }
  /** Opens one screen and says all that is wrong with it. 200 is not enough: it must have drawn itself, in its language and direction, inside its width */
  w.look = async (ctx, url, lang, view) => {
    const page = await ctx.newPage(), bad = w.listen(page)
    try {
      const res = await page.goto(w.base + url, { waitUntil: 'networkidle', timeout: 25000 }), at = new URL(page.url()).pathname
      if (res.status() !== 200) bad.push('answered ' + res.status())
      if (at !== url) bad.push('sent to ' + at)
      const s = await page.evaluate(() => { const d = document.documentElement; return { lang: d.lang, dir: getComputedStyle(d).direction, wide: d.scrollWidth - d.clientWidth, words: document.body.innerText.trim().length } })
      if (s.lang !== lang) bad.push(`in "${s.lang}"`)
      if (s.dir !== (lang === 'ar' ? 'rtl' : 'ltr')) bad.push('direction ' + s.dir)
      const known = KNOWN.find((k) => k.url.test(url) && k.view === view && s.wide <= k.px)
      if (s.wide > 1 && known) console.log(`KNOWN  ${url} ${view}: ${s.wide}px sideways, ${known.why}`)
      else if (s.wide > 1) bad.push(`scrolls sideways by ${s.wide}px`)
      if (s.words < 20) bad.push('an empty screen')
      if (SHOTS) await page.screenshot({ path: join(SHOTS, `${view}-${lang}${url.replace(/\W+/g, '-')}.png`) })
    } catch (e) { bad.push(e.message.split('\n')[0]) } finally { await page.close() }
    return [...new Set(bad)]
  }
  /** Every screen of the list, four at a time; all that is wrong is told at once */
  w.sweep = async (who, list, lang, view) => {
    assert.ok(list.length, 'no screen to open'); const ctx = await w.browserOf(who, { view, lang }); if (list[0].startsWith('/pos')) { const p = await ctx.newPage(); await w.till(p); await p.close() }
    const left = [...list], wrong = []
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let u; (u = left.shift()); ) {
        if (u in ASIDE) { const r = await ctx.request.get(w.base + u, { headers: ALONE, maxRedirects: 0 }), got = r.status() === 200 ? 200 : r.headers().location ? new URL(r.headers().location, w.base).pathname : r.status(); if (got !== ASIDE[u][0]) wrong.push(`${u}: answers ${got}, not ${ASIDE[u][0]}: bring ASIDE up to date`); continue }
        const bad = await w.look(ctx, u, lang, view); if (bad.length) wrong.push(`${u}: ${bad.join(' | ')}`)
      }
    }))
    await ctx.close(); assert.deepEqual(wrong.sort(), [], `${wrong.length} of ${list.length} screens`)
  }
  return w
}
