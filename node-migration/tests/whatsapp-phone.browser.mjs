// Linking WhatsApp from a phone, in Chromium: the way to Meta does not carry the tap, and the way back finds the same person.
// Meta is a stand-in. What iOS does with its application is known from a real iPhone alone; here only what it decides by is measured.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { screens } from './browser-kit.mjs'

const w = await screens(), CODE = 'AQD-short-lived-code-0123456789', PAGE = '/admin/integrations/whatsapp-business'
for (const [k, v] of [['whatsapp_merchant_link_pilot', '1'], ['whatsapp_coexistence', '1'], ['whatsapp_es_config_id', '700100'], ['whatsapp_phone_link', '1']]) await w.q('insert into settings (business_id, key, value) values (null, $1, $2)', [k, v])
let asked = 0
w.outside.rules = [
  { url: '/oauth/access_token', answer: { json: { access_token: 'EXCHANGED-TOKEN-0123456789', expires_in: 5184000 } } },
  { url: '/debug_token', answer: { json: { data: { is_valid: true, app_id: '1001', expires_at: 0, granular_scopes: ['whatsapp_business_management', 'whatsapp_business_messaging'].map((scope) => ({ scope, target_ids: ['610'] })) } } } },
  { url: '/610/phone_numbers', answer: { json: { data: [{ id: '6190', display_phone_number: '+968 9000 0009', verified_name: 'x', platform_type: 'CLOUD_API' }] } } },
  { url: '/610/subscribed_apps', answer: () => ({ json: asked++ ? { data: [{ whatsapp_business_api_data: { id: '1001', name: 'App' } }], success: true } : { data: [] } }) },
  { url: 'fields=is_on_biz_app', answer: { json: { is_on_biz_app: true, platform_type: 'CLOUD_API' } } }, { url: '/smb_app_data', answer: { json: { request_id: 'R1' } } }, { url: '/message_templates', answer: { json: { data: [] } } },
  { url: '/610', answer: { json: { id: '610', owner_business_info: { id: '42', name: 'Owner' } } } }, { url: '/6190', answer: { json: { id: '6190' } } }]

test('from a phone: the same tab goes to Meta without the tap, through its other addresses, and comes back linked', async () => {
  const ctx = await w.browserOf('admin_a', { view: 'telephone' }), seen = [], html = (body) => ({ status: 200, contentType: 'text/html', body })
  await ctx.addInitScript(() => Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1' }))
  await ctx.route(/^https:\/\/([a-z]+\.)?facebook\.com\//, async (r) => {
    const q = r.request(), u = new URL(q.url()); if (!q.isNavigationRequest()) return r.fulfill({ status: 204, body: '' })
    if (u.hostname === 'www.facebook.com') return r.fulfill(html(`<script>location.replace(${JSON.stringify(`https://business.facebook.com/step${u.search}`)})</script>`))
    return r.fulfill(html(`<script>location.replace(${JSON.stringify(`${u.searchParams.get('redirect_uri')}?code=${CODE}&state=${u.searchParams.get('state')}`)})</script>`))
  })
  const p = await ctx.newPage(); await p.goto(w.base + PAGE, { waitUntil: 'networkidle' }); const tabs = ctx.pages().length
  const cdp = await ctx.newCDPSession(p); await cdp.send('Network.enable'); cdp.on('Network.requestWillBeSent', (e) => { const h = new URL(e.request.url).hostname; if (e.type === 'Document' && h.endsWith('facebook.com')) seen.push([h, e.hasUserGesture]) })
  await p.getByTestId('connect-whatsapp').tap()
  for (let i = 0; i < 60 && !(await w.q("select 1 from whatsapp_connections where business_id = 1 and coexistence and status = 'active'")).length; i++) await p.waitForTimeout(100)
  assert.deepEqual(seen, [['www.facebook.com', false], ['business.facebook.com', false]], 'the tap travelled with it')
  assert.equal((await w.q("select 1 from whatsapp_connections where business_id = 1 and coexistence and status = 'active'")).length, 1, w.log())
  await p.waitForURL(w.base + PAGE); await p.waitForLoadState('networkidle'); assert.equal(ctx.pages().length, tabs, 'no other tab')
  if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/phone-linked.png` })
})
