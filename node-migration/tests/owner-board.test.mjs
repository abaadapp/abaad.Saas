// The platform owner's number on Abaad's shared WhatsApp line goes to their own board, and leaves nothing in Abaad.
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { beforeEach, test } from 'node:test'
import { world } from './kit.mjs'

const OWNER = '96890000001', OTHER = '96890000002', SECRET = 'board-secret-'.repeat(3), SHARED = '7001', SHOP = '7002'
const w = await world({ settings: { OWNER_BOARD_PHONE: '+968 9000 0001', OWNER_BOARD_URL: 'https://board.example/relay', OWNER_BOARD_SECRET: SECRET } })
await w.wholePlan(); await w.q("insert into settings (business_id, key, value) values (null, 'whatsapp_enabled', '1')")
await w.q("update businesses set whatsapp_enabled = true, whatsapp_mode = 'business_own', whatsapp_own_allowed = true, whatsapp_conversations_enabled = true, whatsapp_inbox_enabled = true where id = 1")
// The owner is also a merchant here: without the exception, support would match this number and keep the message
await w.q("update users set phone = $1 where id = (select id from users where business_id = 1 order by id limit 1)", [OWNER])
const line = (owner, shop, number) => w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, display_phone_number, access_token, status, supports_inbox, billing_exempt, connected_at, created_at, updated_at) values ($1, $2, '70', $3, '968', $4, 'active', true, true, now(), now(), now())", [owner, shop, number, w.sealed('token-of-' + number)])
await line('platform', null, SHARED); await line('business', 1, SHOP)

const meta = async (number, messages, key = 'meta-secret') => {
  const body = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: '70', changes: [{ field: 'messages', value: { messaging_product: 'whatsapp', metadata: { display_phone_number: '968', phone_number_id: number }, contacts: messages.map((m) => ({ profile: { name: 'x' }, wa_id: m.from })), messages } }] }] })
  return (await fetch(`${w.base}/webhooks/whatsapp`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', key).update(body).digest('hex') }, body })).status
}
const says = (id, body, from = OWNER) => ({ from, id, timestamp: String(Math.floor(Date.now() / 1000)), type: 'text', text: { body } })
const board = () => w.outside.calls.filter((c) => c.url.startsWith('board.example/')), sent = () => w.outside.calls.filter((c) => c.url.endsWith('/messages'))
/** The answer leaves after Meta was answered: wait for it, three seconds at most */
const until = async (f) => { for (let i = 0; i < 60 && !f(); i++) await new Promise((r) => setTimeout(r, 50)); assert.ok(f(), w.log()) }
/** Every table that keeps what people write, counted */
const kept = async () => { const t = (await w.q("select distinct table_name t from information_schema.columns where table_schema = 'public' and data_type in ('text', 'character varying', 'json', 'jsonb')")).map((r) => r.t); let n = 0; for (const x of t) n += (await w.q(`select count(*) n from "${x}" r where r::text like '%سرّ-اللوحة%'`))[0].n; return n }
let answer
beforeEach(() => { w.outside.calls.length = 0; answer = { json: { reply: '✓ سُجّلت', undo: true } }; w.outside.rules = [{ url: 'board.example', answer: () => answer }, { url: '/messages', answer: { json: { messages: [{ id: 'wamid.o' + Math.random() }] } } }] })

test('the owner’s message reaches the board, signed, and the answer comes back from Abaad’s number', async () => {
  assert.equal(await meta(SHARED, [says('wamid.1', 'دفعت 20 سرّ-اللوحة')]), 200); await until(() => sent().length)
  const [c] = board(); assert.deepEqual([c.body.id, c.body.text], ['wamid.1', 'دفعت 20 سرّ-اللوحة']); assert.deepEqual(Object.keys(c.body), ['id', 'at', 'text'])
  assert.equal(c.headers['x-board-signature'], 'sha256=' + createHmac('sha256', SECRET).update(JSON.stringify(c.body)).digest('hex')); assert.equal(c.auth, undefined)
  const [m] = sent(); assert.deepEqual([m.url.split('/').at(-2), m.auth, m.body.to, m.body.interactive.body.text, m.body.interactive.action.buttons[0].reply.id], [SHARED, 'Bearer token-of-' + SHARED, OWNER, '✓ سُجّلت', 'تراجع'])
  assert.equal(await kept(), 0)
})
test('a press on the button is passed as its word; an answer without a button is plain text', async () => {
  answer = { json: { reply: 'أُلغي', undo: false } }
  await meta(SHARED, [{ from: OWNER, id: 'wamid.2', timestamp: '1798000000', type: 'interactive', interactive: { type: 'button_reply', button_reply: { id: 'تراجع', title: 'تراجع' } } }]); await until(() => sent().length)
  assert.equal(board()[0].body.text, 'تراجع'); assert.equal(sent()[0].body.text.body, 'أُلغي')
})
test('the board is down: the owner is told, and the message still does not enter Abaad', async () => {
  answer = { status: 500 }; await meta(SHARED, [says('wamid.3', 'سرّ-اللوحة')]); await until(() => sent().length); assert.match(sent()[0].body.text.body, /لم يُسجَّل شيء/); assert.equal(await kept(), 0)
})
test('a message the board has already done is not answered twice', async () => {
  answer = { json: { reply: null } }; await meta(SHARED, [says('wamid.1', 'x')]); await until(() => board().length); await new Promise((r) => setTimeout(r, 400)); assert.equal(sent().length, 0)
})
test('a false signature reaches nobody', async () => { assert.equal(await meta(SHARED, [says('wamid.4', 'x')], 'other'), 403); await new Promise((r) => setTimeout(r, 300)); assert.deepEqual(w.outside.calls, []) })
test('another number in the same notice goes where it always went, and never to the board', async () => {
  await meta(SHARED, [says('wamid.5', 'من زبون', OTHER), says('wamid.6', 'مني')]); await until(() => sent().length); assert.deepEqual(board().map((c) => c.body.id), ['wamid.6'])
})
test('the owner writing to a shop’s own number is that shop’s customer, as before', async () => {
  await meta(SHOP, [says('wamid.7', 'السلام عليكم سرّ-اللوحة')]); assert.equal(board().length, 0); assert.ok(await kept() > 0)
})
