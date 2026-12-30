// Conversations of WhatsApp with Meta as a stand-in on this machine, and the papers a shop hands out.
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { beforeEach, describe, test } from 'node:test'
import { chromium, world } from './kit.mjs'

const w = await world(), owner = await w.as('admin_a'), neighbour = await w.as('admin_b'), LINE = { 1: '6101', 2: '6102' }, CUSTOMER = '96891110001'
await w.wholePlan(); await w.vat(1, 5); await w.q("insert into settings (business_id, key, value) values (null, 'whatsapp_enabled', '1')")
await w.q("update businesses set whatsapp_enabled = true, whatsapp_mode = 'business_own', whatsapp_own_allowed = true, whatsapp_conversations_enabled = true, whatsapp_inbox_enabled = true where id in (1, 2)")
for (const [shop, line] of Object.entries(LINE)) await w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, display_phone_number, access_token, status, supports_inbox, billing_exempt, connected_at, created_at, updated_at) values ('business', $1, $2, $3, '+968 6000 0001', $4, 'active', true, true, now(), now(), now())", [shop, '60' + shop, line, w.sealed('token-of-' + shop)])
/** What Meta sends, signed with the secret of the application */
const meta = async (shop, value, key = 'meta-secret') => {
  const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '60' + shop, changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '968', phone_number_id: LINE[shop] }, ...value } }] }] })
  return (await fetch(`${w.base}/webhooks/whatsapp`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', key).update(body).digest('hex') }, body })).status
}
const says = (id, body, from = CUSTOMER) => ({ contacts: [{ profile: { name: 'مريم' }, wa_id: from }], messages: [{ from, id, timestamp: String(Math.floor(Date.now() / 1000) - 60), type: 'text', text: { body } }] })
const messages = (shop, dir) => w.q('select body, status, wamid from whatsapp_chat_messages where business_id = $1 and direction = $2 order by id', [shop, dir])
const sent = () => w.outside.calls.filter((c) => c.url.endsWith('/messages'))
let out = 0
beforeEach(() => { w.outside.calls.length = 0; w.outside.rules = [{ url: '/messages', answer: () => ({ json: { messages: [{ id: 'wamid.out' + ++out }] } }) }] })

describe('a conversation', () => {
  const reply = (who, chat, body, key) => who.post(`/admin/whatsapp-inbox/${chat}/reply`, { body, client_key: key })
  let chat
  test('Meta’s handshake: its own word opens, any other does not', async () => {
    const ask = async (word) => { const r = await fetch(`${w.base}/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=${word}&hub.challenge=77`); return [r.status, await r.text()] }
    assert.deepEqual(await ask('meta-verify'), [200, '77']); const [status, text] = await ask('other'); assert.equal(status, 403); assert.ok(!text.includes('77'))
  })
  test('a message with a false signature is not read', async () => { assert.equal(await meta(1, says('wamid.false', 'x'), 'not-the-secret'), 403); assert.deepEqual(await messages(1, 'in'), []) })
  test('a message arrives once, however often Meta sends it, and is greeted once from the shop’s own number', async () => {
    for (let i = 0; i < 3; i++) assert.equal(await meta(1, says('wamid.1', 'السلام عليكم')), 200)
    assert.deepEqual((await messages(1, 'in')).map((m) => m.body), ['السلام عليكم']); chat = (await w.one('select id from whatsapp_chats where business_id = 1')).id
    assert.equal(sent().length, 1); assert.deepEqual([sent()[0].url.split('/').at(-2), sent()[0].auth, sent()[0].body.to], [LINE[1], 'Bearer token-of-1', CUSTOMER]); assert.deepEqual(await messages(2, 'in'), [])
  })
  test('the shop answers; the same press twice sends one message', async () => {
    await reply(owner, chat, 'وعليكم السلام', 'press-1'); await reply(owner, chat, 'وعليكم السلام', 'press-1'); assert.deepEqual(sent().map((c) => c.body.text.body), ['وعليكم السلام']); assert.deepEqual((await messages(1, 'out')).map((m) => [m.body, m.status]), [['وعليكم السلام', 'sent']])
  })
  test('delivered, read, and a late “delivered” does not take “read” back', async () => {
    const { wamid } = (await messages(1, 'out'))[0]; for (const status of ['delivered', 'read', 'delivered']) await meta(1, { statuses: [{ id: wamid, status, timestamp: '1766000000', recipient_id: CUSTOMER }] }); assert.equal((await messages(1, 'out'))[0].status, 'read')
  })
  test('another shop neither reads the conversation nor answers in it', async () => {
    assert.equal((await reply(neighbour, chat, 'x', 'k')).status, 404); assert.equal(sent().length, 0); const page = await neighbour.get('/admin/whatsapp-inbox'); assert.ok(!page.text.includes('السلام') && !page.text.includes(CUSTOMER))
  })
  test('the same customer writes to the neighbour: a conversation of its own, on its own number', async () => {
    await meta(2, says('wamid.2', 'مرحبا')); assert.deepEqual((await messages(2, 'in')).map((m) => m.body), ['مرحبا']); assert.equal((await messages(1, 'in')).length, 1); assert.equal(sent()[0].auth, 'Bearer token-of-2')
  })
  test('Meta refuses the answer: it is not shown as sent', async () => {
    w.outside.rules = [{ url: '/messages', answer: { status: 400, json: { error: { message: 'no', code: 131047 } } } }]; await reply(owner, chat, 'لن تصل', 'press-2'); const last = (await messages(1, 'out')).at(-1); assert.ok(last.body !== 'لن تصل' || last.status === 'failed', JSON.stringify(last))
  })
})

describe('papers', { skip: chromium() ? false : 'no Chromium here: set ABAAD_PDF_CHROMIUM' }, () => {
  const file = async (who, path) => { const r = await fetch(w.base + path, { redirect: 'manual', headers: { Cookie: who.cookie() } }); return { status: r.status, type: r.headers.get('content-type'), body: Buffer.from(await r.arrayBuffer()) } }
  const whole = (f) => f.status === 200 && f.type === 'application/pdf' && f.body.subarray(0, 5).toString() === '%PDF-' && f.body.subarray(-1024).includes('%%EOF')
  test('the invoice and the receipt of a sale are drawn, with their fonts inside', async () => {
    await owner.get('/admin/branch/1/switch'); const { invoice } = (await owner.post('/pos/checkout', { items: [{ id: 1, name: 'x', qty: 4 }], payment_method: 'نقدي', client_uuid: 'paper' }, { headers: { Accept: 'application/json' } })).json
    for (const kind of ['pdf', 'receipt', 'tax-invoice']) { const f = await file(owner, `/admin/orders/${invoice}/${kind}`); assert.ok(whole(f), `${kind} ${f.status} ${f.type}`); assert.ok(f.body.includes('/FontFile'), kind + ': no font inside, Arabic would be empty boxes') }
    assert.equal((await file(neighbour, `/admin/orders/${invoice}/pdf`)).status, 404)
  })
  test('eight papers asked for at one moment are all drawn', async () => { const n = (await w.one('select number from orders where business_id = 1 limit 1')).number, all = await Promise.all(Array.from({ length: 8 }, () => file(owner, `/admin/orders/${n}/receipt`))); assert.deepEqual(all.map(whole), Array(8).fill(true)) })
})
test('nothing but Meta was called', () => assert.deepEqual(w.outside.calls.filter((c) => !c.url.startsWith('graph.facebook.com/')), []))
