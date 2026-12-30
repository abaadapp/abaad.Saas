// What a shop is told from the day its subscription ends until the system stops. One shop for each day after the end, all
// read at one moment: the notice each of them gets is the notice of that day.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { today, world } from './kit.mjs'

const w = await world({ connections: 5 }), day = today(), DAYS = 18, NOW = day + ' 07:30:00'
const minus = (n) => new Date(Date.parse(day) - n * 86400e3).toISOString().slice(0, 10)
await w.q('update businesses set ends_at = null')
for (let n = 0; n < DAYS; n++) await w.q("insert into businesses (name, email, phone, status, ends_at, created_at, updated_at) values ($1, $2, $3, 'نشط', $4, now(), now())", ['يوم ' + n, `day${n}@poc.test`, '968900000' + String(n).padStart(2, '0'), minus(n)])
const grace = async (n) => { await w.q("delete from settings where business_id is null and key = 'grace_days'"); if (n !== null) await w.q("insert into settings (business_id, key, value) values (null, 'grace_days', $1)", [String(n)]) }
const STAGE = [[/ends today/, () => 'today'], [/system stops in (\d+)/, (m) => 'grace ' + m[1]], [/has stopped/, () => 'locked']]
const stage = (s) => { for (const [r, f] of STAGE) { const m = r.exec(s); if (m) return f(m) } return s }
const run = async (...a) => { const r = await w.command(NOW, 'subscriptions:notify', ...a); assert.equal(r.code, 0, r.out); return r }
/** Day after the end → what the letter of that day says */
const letters = async (n) => { await grace(n); return Object.fromEntries((await run()).mail.map((m) => [Number(/\d+/.exec(m.to)[0]), stage(m.subject)])) }

describe('from the end of a subscription to the stop', () => {
  // A week before the stop IS the day of the end, which has its own letter: nothing was said until the last day
  test('a week of grace, the usual one: told on its first day, with the days that are left, and on its last', async () => {
    const told = { 0: 'today', 1: 'grace 6', 6: 'grace 1', 8: 'locked' }
    assert.deepEqual(await letters(null), told); assert.deepEqual(await letters(7), told)
  })
  test('a longer or a shorter grace is told as it was', async () => {
    assert.deepEqual(await letters(8), { 0: 'today', 1: 'grace 7', 7: 'grace 1', 9: 'locked' })
    assert.deepEqual(await letters(14), { 0: 'today', 7: 'grace 7', 13: 'grace 1', 15: 'locked' })
    assert.deepEqual(await letters(6), { 0: 'today', 5: 'grace 1', 7: 'locked' })
    assert.deepEqual(await letters(1), { 0: 'today', 2: 'locked' })
  })
  test('who signed up alone and never paid has no grace, and is not told of one; a shop that is switched off hears nothing', async () => {
    await w.q("update businesses set registration_source = 'self_signup' where name = 'يوم 1'"); await w.q("update businesses set status = 'معطل' where name = 'يوم 6'")
    assert.deepEqual(await letters(7), { 0: 'today', 1: 'locked', 8: 'locked' })
    await w.q("update businesses set registration_source = null, status = 'نشط' where name in ('يوم 1', 'يوم 6')")
  })
  test('by WhatsApp the same days, once a day whatever is run again, and never to a demo shop', async () => {
    await grace(null); await w.q("insert into whatsapp_connections (owner_type, purpose, waba_id, phone_number_id, display_phone_number, access_token, status, connected_at, created_at, updated_at) values ('platform', 'notifications', '9000', 'PLATFORM', '+968 7000 0001', $1, 'active', now(), now(), now())", [w.sealed('platform-token')])
    await w.q("update businesses set is_demo = true where name = 'يوم 0'"); const names = ['ends_soon', 'ends_today', 'grace', 'locked'].map((n) => 'abaad_subscription_' + n); let n = 0
    w.outside.rules = [{ url: '/message_templates', answer: { json: { data: names.map((name, id) => ({ id: String(id), name, language: 'ar', status: 'APPROVED', category: 'UTILITY' })) } } }, { url: '/messages', answer: () => ({ json: { messages: [{ id: 'wamid.g' + ++n }] } }) }]
    await run(); await run()
    const sent = w.outside.calls.filter((c) => c.url.endsWith('/messages')).map((c) => [Number(c.body.to.slice(-2)), c.body.template.name.replace('abaad_subscription_', ''), c.body.template.components?.[0].parameters.at(-1).text])
    // The day of the stop is the same in the letter of the first day and in that of the last
    assert.deepEqual(sent, [[1, 'grace', minus(1 - 7)], [6, 'grace', minus(6 - 7)], [8, 'locked', minus(8)]])
  })
})
