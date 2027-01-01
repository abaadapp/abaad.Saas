// On a phone the sign-in of Meta is opened from its phone address: the other one is taken by the Facebook app, which then shows its home.
// A computer keeps the address it had. The rest of the request is the same for both, and nobody but the owner gets one.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 4 }), owner = await w.as('admin_a'), cashier = await w.as('cashier_a')
await w.wholePlan()
for (const [k, v] of [['instagram_link', 'all'], ['instagram_config_id', '555']]) await w.q('insert into settings (business_id, key, value) values (null, $1, $2)', [k, v])
/** Where the browser is told to go: the answer names it in a header that the kit does not keep */
const to = async (body, who = owner) => {
  const cookie = who.cookie(), token = decodeURIComponent(/XSRF-TOKEN=([^;]+)/.exec(cookie)[1])
  const r = await fetch(w.base + '/admin/integrations/instagram/connect', { method: 'POST', redirect: 'manual', headers: { Cookie: cookie, 'X-XSRF-TOKEN': token, 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  return new URL(r.headers.get('x-inertia-location') ?? r.headers.get('location') ?? '/nowhere', w.base)
}
const rest = (u) => { const q = Object.fromEntries(u.searchParams); delete q.state; delete q.display; return q }

test('a phone is sent to the phone address, a computer to the one it had, with the same request', async () => {
  const phone = await to({ phone: 1 }), computer = await to({})
  assert.deepEqual([phone.host, phone.pathname, phone.searchParams.get('display')], ['m.facebook.com', '/dialog/oauth', 'touch'])
  assert.deepEqual([computer.host, computer.pathname, computer.searchParams.get('display')], ['www.facebook.com', '/dialog/oauth', null])
  assert.deepEqual(rest(phone), rest(computer)); assert.ok(rest(phone).redirect_uri); assert.notEqual(phone.searchParams.get('state'), computer.searchParams.get('state'))
})
test('what is written in the request changes nothing but that, and a cashier is not sent to Meta', async () => {
  assert.equal((await to({ phone: 'evil.test' })).host, 'www.facebook.com')
  assert.ok(!String(await to({ phone: 1 }, cashier)).includes('facebook.com'))
})
