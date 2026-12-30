// Automatic replies of a shop in two languages: what leaves for Meta when a customer writes in Arabic and in English.
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { beforeEach, describe, test } from 'node:test'
import { world } from './kit.mjs'

const w = await world(), owner = await w.as('admin_a'), neighbour = await w.as('admin_b')
await w.wholePlan()
for (const [k, v] of [['whatsapp_enabled', '1'], ['channel_automations', 'all'], ['instagram_automations', 'all'], ['instagram_link', 'all'], ['instagram_config_id', '555']]) await w.q('insert into settings (business_id, key, value) values (null, $1, $2)', [k, v])
await w.q("update businesses set whatsapp_enabled = true, whatsapp_mode = 'business_own', whatsapp_own_allowed = true, whatsapp_conversations_enabled = true, whatsapp_inbox_enabled = true where id = 1")
await w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, display_phone_number, access_token, status, supports_inbox, billing_exempt, connected_at, created_at, updated_at) values ('business', 1, '601', '6101', '+968 6000 0001', $1, 'active', true, true, now(), now(), now())", [w.sealed('wa-1')])
await w.q("insert into instagram_connections (business_id, ig_user_id, username, access_token, token_expires_at, permissions, subscribed_fields, status, connected_at, created_at, updated_at) values (1, '17840001', 'shop.a', $1, now() + interval '50 days', $2, $3, 'active', now() - interval '1 day', now(), now())",
  [w.sealed('ig-1'), JSON.stringify(['instagram_basic', 'instagram_manage_messages', 'instagram_manage_comments']), JSON.stringify(['comments', 'messages'])])

const signed = async (path, entry, object) => { const body = JSON.stringify({ object, entry: [entry] }); assert.equal((await fetch(w.base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', 'meta-secret').update(body).digest('hex') }, body })).status, 200) }
let n = 0
const writes = (from, text) => signed('/webhooks/whatsapp', { id: '601', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '968', phone_number_id: '6101' }, contacts: [{ profile: { name: 'x' }, wa_id: from }], messages: [{ from, id: 'wamid.' + ++n, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body: text } }] } }] }, 'whatsapp_business_account')
const comments = (text) => signed('/webhooks/instagram', { id: '17840001', time: Math.floor(Date.now() / 1000), changes: [{ field: 'comments', value: { id: '1790' + ++n, text, from: { id: '99' + n, username: 'sara' }, media: { id: '17900000001' } } }] }, 'instagram')
const dm = (text) => signed('/webhooks/instagram', { id: '17840001', time: Date.now(), messaging: [{ sender: { id: '88' + ++n }, recipient: { id: '17840001' }, timestamp: Date.now(), message: { mid: 'm' + n, text } }] }, 'instagram')
const calls = (part) => w.outside.calls.filter((c) => c.url.includes(part)).map((c) => c.body)
const draft = (more) => ({ name: 'x', match: 'contains', keywords: ['بكم', 'price'], excluded: [], reply_ar: 'السعر 12', reply_en: 'It costs 12', buttons: [], cooldown_minutes: 1, status: 'published', ...more })
const saved = async (channel, more, who = owner) => { const r = await who.post(`/admin/integrations/${channel}/automations`, draft(more)); return { r, row: (await w.q('select * from channel_automations where business_id = 1 order by id desc limit 1'))[0] } }
beforeEach(async () => {
  await w.q('delete from channel_automation_runs'); await w.q('delete from channel_automations'); w.outside.calls.length = 0
  w.outside.rules = [{ url: '/messages', answer: () => ({ json: { messages: [{ id: 'wamid.out' + ++n }], message_id: 'mid.out' + n, recipient_id: '1' } }) }, { url: '/replies', answer: { json: { id: '1' } } }]
})

describe('WhatsApp: the language of the customer’s own record', () => {
  const EN = '96891110002', AR = '96891110003'
  test('the text and its buttons come in one language', async () => {
    for (const [phone, language] of [[EN, 'en'], [AR, 'ar']]) await w.q('insert into customers (business_id, name, phone, language, created_at, updated_at) values (1, $1, $2, $1, now(), now())', [language, phone])
    const { row } = await saved('whatsapp', { buttons: [{ type: 'reply', title: 'التوصيل', title_en: ' Delivery ' }, { type: 'reply', title: 'العنوان' }] })
    assert.deepEqual(row.buttons, [{ type: 'reply', title: 'التوصيل', title_en: 'Delivery' }, { type: 'reply', title: 'العنوان' }])
    for (const phone of [EN, AR]) await writes(phone, 'price')
    const said = calls('/messages').filter((b) => b.type === 'interactive').map((b) => [b.to, b.interactive.body.text, b.interactive.action.buttons.map((x) => x.reply.title)])
    // The second button has no English title: it arrives with the one it has
    assert.deepEqual(said, [[EN, 'It costs 12', ['Delivery', 'العنوان']], [AR, 'السعر 12', ['التوصيل', 'العنوان']]])
  })
  test('no English text: the Arabic text leaves with its Arabic buttons, not half of each', async () => {
    await saved('whatsapp', { reply_en: '', buttons: [{ type: 'link', title: 'اطلب', title_en: 'Order', url: 'https://x.test/a' }] }); await writes(EN, 'price')
    const [b] = calls('/messages').filter((x) => x.type === 'interactive'); assert.deepEqual([b.interactive.body.text, b.interactive.action.parameters.display_text], ['السعر 12', 'اطلب'])
  })
  test('a customer we do not know is answered in the language of what they wrote; the record comes first for those we know', async () => {
    await saved('whatsapp', {}); await writes('96891110008', 'price?'); await writes('96891110009', 'بكم'); await writes(AR, 'price')
    assert.deepEqual(calls('/messages').filter((b) => b.type === 'text').map((b) => [b.to, b.text.body]), [['96891110008', 'It costs 12'], ['96891110009', 'السعر 12'], [AR, 'السعر 12']])
  })
  test('one language is enough: the other, still waiting for the shop’s words, neither stops it nor is ever sent', async () => {
    const texts = () => calls('/messages').filter((b) => b.type === 'text').map((b) => b.text.body)
    for (const [ar, en, all] of [['من 9 إلى 5', 'Our hours: [write your hours]', 'من 9 إلى 5'], ['دوامنا: [اكتب ساعاتك]', 'From 9 to 5', 'From 9 to 5'], ['', 'From 9 to 5', 'From 9 to 5']]) {
      await w.q('delete from channel_automation_runs'); await w.q('delete from channel_automations'); w.outside.calls.length = 0
      const { row } = await saved('whatsapp', { reply_ar: ar, reply_en: en }); assert.equal(row?.status, 'published', ar + en)
      await writes(EN, 'price'); await writes(AR, 'بكم'); assert.deepEqual(texts(), [all, all])
    }
    await w.q('delete from channel_automations'); await saved('whatsapp', { reply_ar: 'دوامنا: [اكتب ساعاتك]', reply_en: '' }); assert.deepEqual(await w.q('select id from channel_automations'), [])
  })
  test('a shop without a website: the link goes with the words that lead to it; the price is written in the language of the message', async () => {
    const texts = () => calls('/messages').filter((b) => b.type === 'text').map((b) => b.text.body), [ar, en] = ['{المنتج} بسعر {السعر}\nتفاصيله وطلبه من هنا: {رابط_المنتج}', '{product} costs {price}\nDetails and ordering: {product_link}']
    const { price, name } = await w.one('select price, name from products where id = 1'), n = Number(price).toFixed(3)
    await saved('whatsapp', { reply_ar: ar, reply_en: en, product_id: 1 }); await writes(EN, 'price'); await writes(AR, 'price'); assert.deepEqual(texts(), [`${name} costs ${n} OMR`, `${name} بسعر ${n} ر.ع`])
    await w.q('delete from channel_automations'); w.outside.calls.length = 0
    await saved('whatsapp', { reply_ar: 'شكرًا لك — موقعنا:\n{رابط_المتجر}', reply_en: '' }); await writes(AR, 'بكم'); assert.deepEqual(texts(), ['شكرًا لك'])
  })
  test('a title longer than Meta takes is refused, and another shop’s automation is not reached', async () => {
    await saved('whatsapp', { buttons: [{ type: 'reply', title: 'x', title_en: 'y'.repeat(21) }] }); assert.deepEqual(await w.q('select id from channel_automations'), [])
    const { row } = await saved('whatsapp', { buttons: [{ type: 'reply', title: 'x', title_en: 'y' }] })
    assert.equal((await neighbour.put(`/admin/integrations/whatsapp/automations/${row.id}`, draft({ buttons: [{ type: 'reply', title: 'x', title_en: 'z' }] }))).status, 404)
    assert.equal((await w.one('select buttons from channel_automations')).buttons[0].title_en, 'y')
  })
})

describe('Instagram: the language of what was written', () => {
  const PUBLIC = ['أرسلنا لك على الخاص', '{الاسم} — check your messages']
  test('the public answer under a comment is in the language of the comment', async () => {
    await saved('instagram', { trigger: 'comment', public_replies: PUBLIC })
    // Four of each: which version leaves is taken from the number of the comment, so one alone could be right by luck
    for (const text of ['price please', 'بكم؟', 'بكم price', '{ price }']) for (let i = 0; i < 4; i++) await comments(text)
    await w.worker(); const four = (x) => Array(4).fill(x), EN = 'sara — check your messages'
    assert.deepEqual(calls('/messages').map((b) => b.message.text), [...four('It costs 12'), ...four('السعر 12'), ...four('السعر 12'), ...four('It costs 12')])
    assert.deepEqual(calls('/replies').map((b) => b.message), [...four(EN), ...four(PUBLIC[0]), ...four(PUBLIC[0]), ...four(EN)])
  })
  test('versions in Arabic only: an English comment is still answered, as before', async () => {
    await saved('instagram', { trigger: 'comment', public_replies: [PUBLIC[0]] }); await comments('price'); await w.worker(); assert.deepEqual(calls('/replies').map((b) => b.message), [PUBLIC[0]])
  })
  test('the buttons of a private message follow it', async () => {
    await saved('instagram', { trigger: 'message', buttons: [{ type: 'reply', title: 'التوصيل', title_en: 'Delivery' }] }); await dm('price'); await dm('بكم'); await w.worker()
    assert.deepEqual(calls('/messages').map((b) => [b.message.text, b.message.quick_replies[0].title]), [['It costs 12', 'Delivery'], ['السعر 12', 'التوصيل']])
  })
})

test('every ready template is whole in both languages', async () => {
  const both = { ar: /[\u0600-\u06ff]/, en: /^[^\u0600-\u06ff]+$/ }; let seen = 0
  for (const channel of ['whatsapp', 'instagram']) for (const t of (await owner.get(`/admin/integrations/${channel}/automations`)).json.props.view.templates) {
    seen++; assert.ok(both.ar.test(t.reply_ar) && both.en.test(t.reply_en), t.key)
    for (const b of t.buttons) assert.ok(both.ar.test(b.title) && both.en.test(b.title_en) && b.title_en.length <= 20, t.key)
    if (t.trigger === 'comment') assert.ok(t.public_replies.length <= 5 && t.public_replies.some((r) => both.ar.test(r)) && t.public_replies.some((r) => both.en.test(r)), t.key)
    if (t.keywords.length) assert.ok(t.keywords.some((k) => both.ar.test(k)) && t.keywords.some((k) => both.en.test(k)), t.key)
  }
  assert.equal(seen, 12)
})
