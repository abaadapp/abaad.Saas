// Notifications of conversations in a real browser: the button, the real worker, a real push event, and what the phone shows.
import assert from 'node:assert/strict'
import { createECDH } from 'node:crypto'
import { join } from 'node:path'
import { test } from 'node:test'
import { screens } from './browser-kit.mjs'

const w = await screens(), e = createECDH('prime256v1'); e.generateKeys()
w.outside.rules = [{ url: 'fcm.googleapis.com', answer: { status: 201 } }]
const lead = (await w.one("insert into crm_leads (phone, name, last_contact_at, created_at, updated_at) values ('96891230009', 'سالم', now(), now(), now()) returning id")).id
await w.q("insert into crm_messages (lead_id, direction, body, created_at, updated_at) values ($1, 'in', 'كم السعر؟', now(), now())", [lead])

for (const [view, lang, url] of [['telephone', 'ar', '/super-admin/crm/conversations'], ['computer', 'en', '/super-admin/conversations']]) test(`turned on, rung and turned off: ${view}, ${lang}`, async (t) => {
  const ctx = await w.browserOf('super', { view, lang }); await ctx.grantPermissions(['notifications'], { origin: w.base })
  // Google's own service is outside this machine: only the address it would give is invented; the worker and its event are the browser's
  await ctx.addInitScript(({ p256dh }) => {
    const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/real', toJSON: () => ({ endpoint: sub.endpoint, keys: { p256dh, auth: 'BwcHBwcHBwcHBwcHBwcHBw' } }), unsubscribe: async () => { sessionStorage.removeItem('sub'); return true } }
    PushManager.prototype.getSubscription = async () => (sessionStorage.getItem('sub') ? sub : null)
    PushManager.prototype.subscribe = async (o) => { if (new Uint8Array(o.applicationServerKey).length !== 65) throw new Error('key'); sessionStorage.setItem('sub', '1'); return sub }
    // A headless browser answers "denied" whatever is granted
    Object.defineProperty(Notification, 'permission', { get: () => 'granted' }); Notification.requestPermission = async () => 'granted'
  }, { p256dh: e.getPublicKey('base64url') })
  const page = await ctx.newPage(), bad = w.listen(page), cdp = await ctx.newCDPSession(page), shot = (n) => process.env.SHOTS && page.screenshot({ path: join(process.env.SHOTS, `push-${view}-${lang}-${n}.png`) })
  const workers = []; cdp.on('ServiceWorker.workerRegistrationUpdated', (r) => workers.push(...r.registrations)); await cdp.send('ServiceWorker.enable')
  await page.goto(w.base + url, { waitUntil: 'networkidle' }); await shot('off')
  const words = lang === 'ar' ? ['تفعيل الإشعارات', 'إرسال إشعار تجريبي', 'إيقاف الإشعارات'] : ['Enable notifications', 'Send a test notification', 'Turn off notifications']
  await page.getByRole('button', { name: words[0] }).click(); await page.getByRole('button', { name: words[1] }).click()
  for (let i = 0; i < 60 && !w.outside.calls.some((c) => c.url.includes('/real')); i++) await page.waitForTimeout(50)
  assert.ok(w.outside.calls.some((c) => c.url === 'fcm.googleapis.com/fcm/send/real')); await shot('on')
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0)
  const reg = workers.find((r) => r.scopeURL.endsWith('/brand/abaad/')); assert.ok(reg, 'the worker is registered')
  assert.equal(await page.evaluate(() => navigator.serviceWorker.controller), null, 'the worker holds no page')
  // The small headless browser refuses every notification, whatever is granted: there the last step is not proven, and says so
  const refused = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration('/brand/abaad/'); try { await r.showNotification('probe', { tag: 'probe' }); for (const x of await r.getNotifications()) x.close(); return null } catch (e) { return e.message } })
  if (refused) t.diagnostic(`NOT RUN: what the phone shows (${refused.split('.')[0]}); set CHROME to a full Chromium`)
  else {
  await cdp.send('ServiceWorker.deliverPushMessage', { origin: w.base, registrationId: reg.registrationId, data: JSON.stringify({ title: 'سالم', body: 'كم السعر؟', tag: 'crm-1', url }) })
  const seen = async () => page.evaluate(async () => (await (await navigator.serviceWorker.getRegistration('/brand/abaad/')).getNotifications()).map((x) => [x.title, x.body, x.tag]))
  let shown = []; for (let i = 0; i < 40 && !shown.length; i++) { shown = await seen(); await page.waitForTimeout(50) }
  assert.deepEqual(shown, [['سالم', 'كم السعر؟', 'crm-1']])
  }
  await page.reload({ waitUntil: 'networkidle' }); await page.getByRole('button', { name: words[2] }).click(); await page.getByRole('button', { name: words[0] }).waitFor()
  assert.deepEqual(await w.q('select id from push_subscriptions'), []); assert.deepEqual(bad, []); await ctx.close(); w.outside.calls.length = 0
})
