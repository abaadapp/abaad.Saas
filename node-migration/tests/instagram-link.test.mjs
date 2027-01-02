// A shop links its Instagram account: the address as Meta documents it, what comes back is checked, one account is one shop's, and what a customer writes is answered once.
// Meta is a stand-in on this machine: a real account and a real phone are for the owner's trial.
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { beforeEach, test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 5 }), owner = await w.as('admin_a'), neighbour = await w.as('admin_b'), cashier = await w.as('cashier_a'), boss = await w.as('super')
await w.wholePlan()
for (const [k, v] of [['instagram_link', 'all'], ['instagram_config_id', '55555'], ['instagram_automations', 'all'], ['channel_automations', 'all']]) await w.q('insert into settings (business_id, key, value) values (null, $1, $2)', [k, v])
const PAGE = '/admin/integrations/instagram', CODE = 'AQD-short-lived-code-0123456789', SCOPES = ['instagram_basic', 'instagram_manage_messages', 'instagram_manage_comments']
const meta = ({ accounts = [{ id: '17840001', username: 'shop.a' }], exchange, app = '1001' } = {}) => { w.outside.calls.length = 0; w.outside.rules = [
  { url: '/oauth/access_token', answer: exchange ?? { json: { access_token: 'IG-TOKEN-0123456789' } } }, { url: '/debug_token', answer: { json: { data: { is_valid: true, app_id: app, expires_at: 0, scopes: SCOPES } } } },
  { url: '/me/assigned_instagram_accounts', answer: { json: { data: accounts } } }, { url: '/subscribed_apps', answer: { json: { success: true } } }, { url: '/messages', answer: { json: { message_id: 'mid.out', recipient_id: '1' } } },
  ...accounts.map((a) => ({ url: '/' + a.id, answer: { json: { username: a.username, name: 'x' } } })) ] }
const start = async (who = owner, body = {}) => {
  const cookie = who.cookie(), r = await fetch(w.base + PAGE + '/connect', { method: 'POST', redirect: 'manual', headers: { Cookie: cookie, 'X-XSRF-TOKEN': decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(cookie)[1]), 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/json', Referer: w.base + PAGE, 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) Version/18.5 Mobile/15E148 Safari/604.1' }, body: JSON.stringify(body) })
  assert.ok(r.status < 500, w.log()); const at = r.headers.get('x-inertia-location'); return at ? new URL(at) : null
}
const back = (q, who = owner) => who.get(`${PAGE}/callback?${new URLSearchParams(q)}`), linked = () => w.q('select business_id, ig_user_id, status from instagram_connections order by id'), exchanged = () => w.outside.calls.filter((c) => c.url.includes('/oauth/access_token'))
const whole = async (who = owner) => { const u = await start(who); await back({ code: CODE, state: u.searchParams.get('state') }, who); return u }
beforeEach(async () => { for (const t of ['instagram_events', 'channel_automation_runs', 'channel_automations', 'instagram_connections', 'cache', 'activity_logs', 'jobs']) await w.q(`delete from ${t}`); meta() })

test('the address is the one Meta documents for Unified Login, and a phone differs by the host and the way it is shown', async () => {
  const [a, b] = [await start(), await start(owner, { from: 'browser' })]
  assert.deepEqual([a, b].map((u) => u.origin + u.pathname), ['https://www.facebook.com/dialog/oauth', 'https://m.facebook.com/dialog/oauth'])
  assert.deepEqual([a, b].map((u) => u.searchParams.get('display')), [null, 'popup']); b.searchParams.delete('display')
  for (const u of [a, b]) { assert.equal(new URL(u.searchParams.get('redirect_uri')).pathname, PAGE + '/callback'); assert.ok(u.searchParams.get('state').length >= 40); u.searchParams.delete('state'); u.searchParams.delete('redirect_uri') }
  assert.deepEqual(Object.fromEntries(a.searchParams), { client_id: '1001', config_id: '55555', response_type: 'code', prompt: 'login' }); assert.equal(a.search, b.search)
})
test('linked once, the code exchanged with the very address, comments and messages asked for; the token is sealed', async () => {
  const u = await whole(); assert.deepEqual(await linked(), [{ business_id: 1, ig_user_id: '17840001', status: 'active' }])
  assert.equal(new URL(exchanged()[0].url, 'http://x').searchParams.get('redirect_uri'), u.searchParams.get('redirect_uri')); assert.ok(w.outside.calls.some((c) => c.url.includes('/17840001/subscribed_apps')))
  assert.ok(!(await w.one('select access_token from instagram_connections')).access_token.includes('IG-TOKEN')); assert.ok(!JSON.stringify((await owner.get(PAGE)).json.props).includes('IG-TOKEN'))
  await back({ code: CODE, state: u.searchParams.get('state') }); assert.equal(exchanged().length, 1, 'the same address twice asks Meta once')
})
test('what comes back without our secret, with the neighbour’s, refused at Meta, or for another application links nothing', async () => {
  await back({ code: CODE }); await back({ code: CODE, state: 'x'.repeat(40) }); await back({ code: CODE, state: (await start()).searchParams.get('state') }, neighbour); await back({ error: 'access_denied', state: (await start()).searchParams.get('state') }); assert.equal(exchanged().length, 0)
  meta({ app: '9' }); await whole(); meta({ accounts: [] }); await whole(); meta({ accounts: [{ id: '1', username: 'a' }, { id: '2', username: 'b' }] }); await whole(); assert.deepEqual(await linked(), [])
  assert.equal(await start(cashier), null)
})
test('an account is one shop’s; a refused second try leaves the first as it was', async () => {
  await whole(); await whole(neighbour); assert.deepEqual((await linked()).map((c) => c.business_id), [1])
  meta({ exchange: { status: 400, json: { error: { code: 100, message: 'x' } } } }); await whole(); assert.deepEqual(await linked(), [{ business_id: 1, ig_user_id: '17840001', status: 'active' }])
})
test('where a phone stopped is written for the platform, without the code; a computer’s start is not', async () => {
  const said = async () => (await w.q("select business_id, description from activity_logs where description like 'إنستقرام — %' order by id")).map((r) => [r.business_id, r.description])
  await start(); assert.deepEqual(await said(), []); const u = await start(owner, { from: 'app' }); await back({ error: 'access_denied', state: u.searchParams.get('state') })
  const s = await said(); assert.equal(s.length, 2); assert.match(s[0][1], /بدأ الربط من الهاتف — iPhone أو iPad، من أيقونة أبعاد/); assert.match(s[1][1], /لم يكتمل الربط/); assert.ok(s.every(([b]) => b === 1))
  assert.ok(JSON.stringify((await boss.get('/super-admin/activity')).json.props).includes('إنستقرام — بدأ'))
})
test('after linking, a customer’s message is answered once from the shop’s own account; a repeated or unsigned notice and another account’s change nothing', async () => {
  await whole(); await owner.post(PAGE + '/automations', { name: 'x', match: 'contains', keywords: ['بكم'], excluded: [], reply_ar: 'السعر 12', reply_en: '', buttons: [], cooldown_minutes: 1, status: 'published', trigger: 'message' })
  const hook = async (account, mid, { sign = true } = {}) => { const body = JSON.stringify({ object: 'instagram', entry: [{ id: account, time: Date.now(), messaging: [{ sender: { id: '881' }, recipient: { id: account }, timestamp: Date.now(), message: { mid, text: 'بكم' } }] }] }); return (await fetch(w.base + '/webhooks/instagram', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=' + createHmac('sha256', sign ? 'meta-secret' : 'other').update(body).digest('hex') }, body })).status }
  w.outside.calls.length = 0; assert.equal(await hook('17840001', 'm0', { sign: false }), 403); assert.equal(await hook('17840001', 'm1'), 200); assert.equal(await hook('17840001', 'm1'), 200); assert.equal(await hook('17849999', 'm2'), 200); await w.worker()
  const out = w.outside.calls.filter((c) => c.url.includes('/messages')); assert.deepEqual(out.map((c) => [/\/17840001\/messages/.test(c.url), c.body.recipient.id, c.body.message.text]), [[true, '881', 'السعر 12']])
})
