// Every screen of WhatsApp and Instagram fits what it is opened on: nothing scrolls sideways, no button is cut or outside, a field does not
// make the iPhone zoom, and what is typed in a conversation stays above the keyboard. With real-looking data: long names, two numbers, a long link.
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { test } from 'node:test'
import { screens } from './browser-kit.mjs'

const w = await screens()
for (const [k, v] of [['whatsapp_merchant_link_pilot', '1'], ['whatsapp_coexistence', '1'], ['whatsapp_es_config_id', '700100'], ['whatsapp_phone_link', '1']]) await w.q('insert into settings (business_id, key, value) values (null, $1, $2)', [k, v])
for (const [waba, phone, coex] of [['601', '6101', true], ['602', '6102', false]]) await w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, display_phone_number, access_token, status, supports_inbox, coexistence, billing_exempt, connected_at, created_at, updated_at) values ('business', 1, $1, $2, $3, $4, 'active', true, $5, false, now(), now(), now())", [waba, phone, '+968 9000 ' + phone, w.sealed('t' + phone), coex])
await w.q("insert into instagram_connections (business_id, ig_user_id, username, access_token, token_expires_at, permissions, subscribed_fields, status, connected_at, created_at, updated_at) values (1, '17840001', 'a.very.long.shop.name.in.muscat', $1, now() + interval '50 days', $2, $3, 'active', now() - interval '1 day', now(), now())", [w.sealed('ig'), JSON.stringify(['instagram_basic', 'instagram_manage_messages']), JSON.stringify(['comments', 'messages'])])
let n = 0
const signed = async (body) => { const b = JSON.stringify(body); const r = await fetch(w.base + '/webhooks/whatsapp', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', 'meta-secret').update(b).digest('hex') }, body: b }); assert.equal(r.status, 200) }
const LONG = 'السلام عليكم، أريد الاستفسار عن سعر فستان العيد المطرز باليد ومتى يصل الطلب إلى صحار؟ https://example.test/a-very-long-link-without-any-space-in-it-to-see-whether-it-breaks-the-bubble-1234567890'
for (const from of ['96890000001', '96891110002', '96891110003', '96891110004']) for (const text of ['مرحبا', LONG, 'Price please?']) await signed({ object: 'whatsapp_business_account', entry: [{ id: '601', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '968', phone_number_id: '6101' }, contacts: [{ profile: { name: 'عميلة باسم طويل جدًا لا يسعه السطر الواحد ' + from }, wa_id: from }], messages: [{ from, id: 'wamid.' + ++n, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: text } }] } }] }] })
const tpl = (await w.one("insert into whatsapp_campaign_templates (business_id, waba_id, meta_name, title, language, body, status, created_at, updated_at) values (1, '602', 'eid', 'عرض العيد الكبير على كل التشكيلة الجديدة', 'ar', 'كل عام وأنتم بخير {{1}}', 'APPROVED', now(), now()) returning id")).id
await w.q("insert into whatsapp_campaigns (business_id, template_id, name, message, audience, status, total, created_at, updated_at) values (1, $1, 'حملة العيد الكبرى لكل العملاء المميزين في مسقط', '{}', '{}', 'done', 120, now(), now())", [tpl])
await w.q("insert into whatsapp_flows (business_id, name, event, conditions, timing, body_ar, status, created_at, updated_at) values (1, 'شكر العميل بعد الشراء مباشرة مع رابط التقييم', 'order_completed', '{}', '{}', 'شكرًا', 'draft', now(), now())")
// What Meta said of the ready templates: an accepted one, and one refused with a long reason in her own language
for (const [language, event, more] of [['ar', 'APPROVED', { reason: 'NONE' }], ['en', 'REJECTED', { reason: 'SOME_NEW_REASON_OF_META_THAT_NOBODY_HAS_SEEN', rejection_info: { reason: 'Your template has parameters placed next to each other (like {{1}}{{2}}) without text or punctuation between them.', recommendation: 'Separate parameters with descriptive text.' } }]])
  for (const waba of ['601', '602']) await signed({ object: 'whatsapp_business_account', entry: [{ id: waba, time: 1, changes: [{ field: 'message_template_status_update', value: { event, message_template_name: 'abaad_order_ready', message_template_language: language, ...more } }] }] })
for (const ch of ['whatsapp', 'instagram']) await w.q("insert into channel_automations (business_id, channel, name, trigger, match, keywords, reply_ar, reply_en, status, cooldown_minutes, created_at, updated_at) values (1, $1, 'الرد على سؤال السعر والتوصيل والمقاسات المتوفرة', 'keyword', 'contains', '[\"بكم\",\"السعر\",\"price\"]', 'السعر 12', 'It is 12', 'published', 60, now(), now())", [ch])


/** Runs in the page: what of it is outside the screen, cut by a box, or too small to type in without a zoom */
const AUDIT = () => {
  const vw = document.documentElement.clientWidth, vh = window.innerHeight, bad = [], name = (e) => `${e.tagName.toLowerCase()}${e.dataset.testid ? '#' + e.dataset.testid : ''}"${(e.getAttribute('aria-label') || e.innerText || e.placeholder || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 40)}"`
  const d = document.documentElement; if (d.scrollWidth - d.clientWidth > 1) bad.push(`SIDEWAYS ${d.scrollWidth - d.clientWidth}px`)
  const shown = (e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return r.width > 1 && r.height > 1 && c.visibility !== 'hidden' && c.opacity !== '0' && !e.closest('[aria-hidden=true],[inert],aside,#sidebar,nav[data-sidebar]') && !(r.left >= document.documentElement.clientWidth || r.right <= 0) && !e.closest('.sr-only') }
  const box = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const c = getComputedStyle(p); if (/(auto|scroll)/.test(c.overflowX) && p.scrollWidth > p.clientWidth + 1) return ['scroll', p]; if (/(hidden|clip)/.test(c.overflowX)) { const a = p.getBoundingClientRect(), b = e.getBoundingClientRect(); if (b.left < a.left - 2 || b.right > a.right + 2) return ['cut', p] } } return [null] }
  for (const e of document.querySelectorAll('a,button,input,select,textarea,[role=tab],[role=switch],[role=menuitem]')) {
    if (!shown(e) || e.type === 'hidden') continue; const r = e.getBoundingClientRect(), [k] = box(e)
    if (k === 'cut') bad.push('CUT ' + name(e)); else if (!k && (r.left < -1 || r.right > vw + 1)) bad.push(`OUT ${name(e)} ${Math.round(r.left)}..${Math.round(r.right)}`)
    if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.tagName) && vw < 768 && parseFloat(getComputedStyle(e).fontSize) < 16 && !['checkbox', 'radio', 'file', 'range'].includes(e.type)) bad.push('ZOOM ' + name(e))
    if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 2 && !/ellipsis/.test(getComputedStyle(e).textOverflow)) bad.push('SPILL ' + name(e))
  }
  for (const e of document.querySelectorAll('h1,h2,h3,p,span,td,dt,dd,li')) { if (!shown(e) || e.children.length) continue; const r = e.getBoundingClientRect(), [k] = box(e); if (!k && (r.right > vw + 1 || r.left < -1)) bad.push('TEXT OUT ' + name(e)) }
  return bad
}
const PAGES = ['/admin/integrations/whatsapp-business', '/admin/integrations/whatsapp', '/admin/integrations/whatsapp/automations', '/admin/integrations/whatsapp/flows', '/admin/integrations/instagram', '/admin/integrations/instagram/automations', '/admin/marketing/whatsapp', '/admin/marketing/whatsapp/campaigns', '/admin/marketing/whatsapp/campaigns?tab=templates', '/admin/marketing/whatsapp/log', '/admin/whatsapp-inbox']
const proven = (on) => w.q(on ? "insert into whatsapp_billings (business_id, waba_id, state, created_at, updated_at) values (1,'601','proven',now(),now()),(1,'602','proven',now(),now()) on conflict do nothing" : "delete from whatsapp_billings")
/** What opens over a page, or in its place */
const OPENS = [
  ['/admin/integrations/whatsapp/automations', 'new', /جديد|أنشئ|إنشاء|New|Create|أتمتة/], ['/admin/integrations/instagram/automations', 'new', /جديد|أنشئ|إنشاء|New|Create|أتمتة/],
  ['/admin/integrations/whatsapp/flows', 'new', /جديد|أنشئ|إنشاء|New|Create|أضف/], ['/admin/marketing/whatsapp/campaigns', 'new', /حملة جديدة|New campaign|أنشئ حملة|Create/], ['/admin/marketing/whatsapp/campaigns?tab=templates', 'new', /قالب جديد|New template|أنشئ قالب|Create/],
  ['/admin/integrations/instagram', 'cut', /فصل|Disconnect/], ['/admin/integrations/whatsapp-business', 'cut', /فصل|Disconnect/],
]

// The smallest iPhone in the longer language, the usual one in Arabic, and a tablet held wide
for (const [name, width, height, lang] of [['a small iPhone', 320, 568, 'en'], ['an iPhone', 390, 844, 'ar'], ['a tablet on its side', 1024, 768, 'en']]) test(`${name}, ${lang}`, async () => {
  const first = await w.browserOf('admin_a', { lang }), state = await first.storageState(), ctx = await first.browser().newContext({ storageState: state, viewport: { width, height }, hasTouch: true, isMobile: true, locale: lang }); ctx.setDefaultTimeout(8000); await first.close()
  await ctx.route((u) => u.origin !== w.base && u.protocol.startsWith('http'), (r) => r.fulfill({ status: 204, body: '' }))
  const wrong = {}, add = (k, l) => { if (l.length) wrong[k] = [...new Set(l)] }
  const open = async (url) => { const p = await ctx.newPage(), bad = w.listen(p); const r = await p.goto(w.base + url, { waitUntil: 'networkidle' }); assert.equal(r.status(), 200, url); add(url + ' says', bad.filter((b) => b.startsWith('error'))); return p }
  await proven(false)
  await Promise.all([0, 1, 2, 3].map(async (i) => { for (let j = i; j < PAGES.length; j += 4) { const p = await open(PAGES[j]); add(PAGES[j], await p.evaluate(AUDIT)); await p.close() } }))
  await proven(false); await proven(true)
  for (const [url, k, re] of OPENS) { const p = await open(url), main = p.locator('main'); await main.getByRole('button', { name: re }).or(main.getByRole('link', { name: re })).first().click(); await p.waitForTimeout(400); add(`${url} > ${k}`, await p.evaluate(AUDIT)); await p.close() }
  const f = await open('/admin/integrations/whatsapp/flows'); await f.evaluate(() => { for (const d of document.querySelectorAll('main details')) d.open = true }); await f.getByTestId('reason-en').getByText('SOME_NEW_REASON', { exact: false }).waitFor(); await f.getByTestId('body-ar').first().waitFor(); add('the texts of the templates', await f.evaluate(AUDIT))
  if (process.env.SHOTS) await f.screenshot({ path: `${process.env.SHOTS}/flows-${width}-${lang}.png`, fullPage: true }); await f.close()
  const p = await open('/admin/whatsapp-inbox'); await p.getByText('9000 6101').first().click(); await p.getByTestId('chat-row').first().click(); const box = p.locator('textarea').last(); await box.fill('رد طويل '.repeat(20)); add('a conversation', await p.evaluate(AUDIT))
  // On an iPhone the keyboard covers the page and does not shrink it: the page is told its height (lib/keyboard.ts)
  await p.waitForTimeout(300); const kb = Math.round(height * 0.45); await p.evaluate((k) => { const r = document.documentElement; r.style.setProperty('--kb', k + 'px'); r.toggleAttribute('data-kb', true) }, kb); await p.waitForTimeout(150)
  const at = await box.evaluate((e) => { const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)] }); if (at[0] < 0 || at[1] > height - kb) add('typing', [`the box is at ${at}, the keyboard begins at ${height - kb}`])
  await ctx.close(); assert.deepEqual(wrong, {})
})
