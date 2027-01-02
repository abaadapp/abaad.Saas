// The till and the WhatsApp inbox when the session is over, or must end: who is remembered goes on selling, and who may not stay is told why at the door.
import assert from 'node:assert/strict'
import { before, describe, test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 3 }); let version = '1'
before(async () => { await w.wholePlan(); await w.q('update businesses set whatsapp_inbox_enabled = true where id = 1') })

/** A browser: it keeps what it was given, drops what ran out, and says where a request comes from, as every browser does */
async function browser(who, { remember = false, device } = {}) {
  const jar = device ? { ...device } : {}
  const go = async (method, path, body) => {
    const till = path === '/pos/checkout', r = await fetch(w.base + path, { method, redirect: 'manual', body: body && JSON.stringify(body), headers: {
      Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), 'Sec-Fetch-Site': 'same-origin', Referer: w.base + (path.startsWith('/super-admin/') ? '/super-admin/businesses' : '/pos'), 'X-Requested-With': 'XMLHttpRequest', ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(till ? { Accept: 'application/json' } : { Accept: 'text/html', 'X-Inertia': 'true', 'X-Inertia-Version': version }) } })
    for (const c of r.headers.getSetCookie()) { const [p] = c.split(';'), i = p.indexOf('='); if (/max-age=0/i.test(c)) delete jar[p.slice(0, i)]; else jar[p.slice(0, i)] = p.slice(i + 1) }
    const text = await r.text(); let json = null; try { json = JSON.parse(text) } catch {}
    if (r.status === 409 && method === 'GET' && json?.version && json.version !== version) { version = json.version; return go(method, path, body) }
    assert.ok(r.status < 500, `${path} ${r.status} ${w.log()}`); return { status: r.status, to: r.headers.get('location') && new URL(r.headers.get('location'), w.base).pathname, json }
  }
  await w.calm(); await go('GET', '/'); await go('POST', '/login', { email: who + '@poc.test', password: 'test-only', remember })
  /** Follows where it is sent, and gives back the screen it ends on */
  const open = async (path) => { let r; for (let i = 0; i < 6; i++) { r = await go('GET', path); if (!r.to) return r; path = r.to } assert.fail('sent round and round: ' + path) }
  return { jar, go, open }
}
let n = 0
const sale = () => ({ items: [{ id: 1, name: 'x', qty: 1 }], payment_method: 'نقدي', client_uuid: 'till-session-' + ++n })
const night = () => w.q('update sessions set last_activity = last_activity - 30 * 24 * 3600'), sessions = async (who) => (await w.q("select 1 from sessions s join users u on u.id = s.user_id where u.email = $1", [who + '@poc.test'])).length
const status = (who, v) => w.q('update users set status = $2 where email = $1', [who + '@poc.test', v])
/** The door, with its reason */
const door = (r, why) => { assert.equal(r.status, 200); assert.equal(r.json.component, 'Auth/Login'); assert.match(r.json.props.errors.email, why) }

describe('remembered, and the session ran out', () => {
  test('the sale is written at once, and only once', async () => {
    const b = await browser('admin_a', { remember: true }); await night(); const s = sale(), a = await b.go('POST', '/pos/checkout', s); assert.equal(a.status, 200)
    assert.equal((await b.go('POST', '/pos/checkout', s)).status, 200); assert.equal((await w.q('select 1 from orders where client_uuid = $1', [s.client_uuid])).length, 1); assert.equal(await sessions('admin_a'), 2, 'the old one and a single new one')
  })
  test('the till opens in the morning', async () => { const b = await browser('cashier_a', { remember: true }); await night(); assert.match((await b.open('/pos')).json.component, /^Pos\//) })
  test('and who is not remembered signs in again, and sells nothing', async () => {
    const b = await browser('cashier_a'); await night(); assert.equal((await b.go('GET', '/pos')).to, '/'); const s = sale(); assert.ok([401, 419].includes((await b.go('POST', '/pos/checkout', s)).status)); assert.equal((await w.q('select 1 from orders where client_uuid = $1', [s.client_uuid])).length, 0)
  })
  test('remembered, but stopped since: the door, and no sale', async () => {
    const b = await browser('cashier_a', { remember: true }); await night(); await status('cashier_a', 'موقوف'); const s = sale(), r = await b.go('POST', '/pos/checkout', s); await status('cashier_a', 'نشط')
    assert.equal(r.status, 403); assert.equal(r.json.blocked, 'user_suspended'); assert.equal((await w.q('select 1 from orders where client_uuid = $1', [s.client_uuid])).length, 0); assert.equal((await b.go('GET', '/pos')).to, '/', 'the old key of remembering opens nothing')
  })
})
describe('who may not stay', () => {
  test('a cashier stopped while at work: the reason at the door, and the session is over', async () => {
    for (const how of ['page', 'sale']) {
      const b = await browser('cashier_a'); assert.match((await b.open('/pos')).json.component, /^Pos\//); await status('cashier_a', 'موقوف')
      if (how === 'page') door(await b.open('/pos'), /موقوف/); else { const r = await b.go('POST', '/pos/checkout', sale()); assert.deepEqual([r.status, r.json.ok, r.json.blocked], [403, false, 'user_suspended']); assert.match(r.json.message, /موقوف/) }
      await status('cashier_a', 'نشط'); assert.equal((await b.go('GET', '/pos')).to, '/')
    }
  })
  test('the inbox of WhatsApp: the same', async () => {
    const b = await browser('admin_a'); assert.equal((await b.go('GET', '/admin/whatsapp-inbox')).status, 200); await status('admin_a', 'موقوف'); door(await b.open('/admin/whatsapp-inbox'), /موقوف/); await status('admin_a', 'نشط')
  })
  test('a cashier on a till that is not theirs: of another branch, and of another shop with the button that forgets it', async () => {
    const owner = await browser('admin_a'); await owner.go('POST', '/pos/setup', { branch_id: 1, name: 'صندوق' }); const device = { pos_device: owner.jar.pos_device }; assert.ok(device.pos_device, Object.keys(owner.jar).join())
    await w.q("insert into branch_user (user_id, branch_id, created_at, updated_at) select id, 2, now(), now() from users where email = 'cashier_a@poc.test'")
    const a = await (await browser('cashier_a', { device })).open('/pos'); door(a, /فرعٍ لست مُسنَدًا إليه/); assert.equal(a.json.props.foreignDevice, false)
    const b = await (await browser('cashier_b', { device })).open('/pos'); door(b, /صندوقٌ لمتجرٍ آخر/); assert.equal(b.json.props.foreignDevice, true); await w.q("delete from branch_user where user_id = (select id from users where email = 'cashier_a@poc.test')")
  })
  test('the same from the button that locks the till: the browser keeps the door’s own session, with the reason', async () => {
    const b = await browser('cashier_a'); await b.open('/pos'); await status('cashier_a', 'موقوف'); const r = await b.go('POST', '/pos/lock', {}); assert.equal(r.to, '/'); door(await b.open('/'), /موقوف/); await status('cashier_a', 'نشط')
  })
  test('what waits on the device is not sent afterwards in the name of who was put out', async () => {
    const b = await browser('cashier_a'); await b.go('POST', '/pos/cashier', { employee_id: (await w.one("select id from users where email = 'cashier_a@poc.test'")).id }); await b.go('POST', '/pos/till-ticket', {}); const live = async () => (await w.one("select count(*)::int n from pos_till_tickets t join users u on u.id = t.user_id where u.email = 'cashier_a@poc.test' and t.revoked_at is null")).n
    assert.ok((await live()) > 0, 'the till gave no ticket'); await status('cashier_a', 'موقوف'); await b.open('/pos'); await status('cashier_a', 'نشط'); assert.equal(await live(), 0)
  })
  test('support as a cashier without a branch: the manager of the platform goes back to his own account', async () => {
    await w.q("insert into branches (id, business_id, name, deleted_at, created_at, updated_at) values (990, 1, 'أُغلق', now(), now(), now())"); const { id } = await w.one("select id from users where email = 'cashier_a@poc.test'")
    const b = await browser('super'), token = async () => (await w.one('select remember_token t from users where id = $1', [id])).t, had = await token()
    const r = await b.go('POST', `/super-admin/users/${id}/impersonate`, {}); assert.equal(r.to, '/pos'); // The only branch is closed while he is inside: before it, the door itself refuses
    await w.q('insert into branch_user (user_id, branch_id, created_at, updated_at) values ($1, 990, now(), now())', [id]); const end = await b.open('/pos')
    assert.match(end.json.component, /^Platform\//); assert.match(end.json.props.flash.toast.msg, /غير مُسنَد إلى أي فرع/); assert.equal(await token(), had); assert.equal((await b.go('GET', '/super-admin/dashboard')).status, 200)
  })
})
