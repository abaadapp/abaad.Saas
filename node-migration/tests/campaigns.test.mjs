// A WhatsApp campaign to a set number of people: who gets it, and who the next one reaches.
import assert from 'node:assert/strict'
import { beforeEach, describe, test } from 'node:test'
import { world } from './kit.mjs'

const w = await world(), owner = await w.as('admin_a')
await w.wholePlan()
for (const [k, v] of [['whatsapp_enabled', '1'], ['whatsapp_campaigns', 'all']]) await w.q('insert into settings (business_id, key, value) values (null, $1, $2)', [k, v])
await w.q("update businesses set whatsapp_enabled = true, whatsapp_mode = 'business_own', whatsapp_own_allowed = true where id = 1")
const template = async (shop, name) => (await w.one("insert into whatsapp_campaign_templates (business_id, waba_id, meta_name, title, language, body, status, created_at, updated_at) values ($1, '601', $2, $2, 'ar', 'x', 'APPROVED', now(), now()) returning id", [shop, name])).id
await w.q("insert into whatsapp_connections (owner_type, business_id, waba_id, phone_number_id, display_phone_number, access_token, status, supports_inbox, billing_exempt, connected_at, created_at, updated_at) values ('business', 1, '601', '6101', '+968 6000 0001', $1, 'active', true, true, now(), now(), now())", [w.sealed('wa-1')])
const eid = await template(1, 'eid'), other = await template(1, 'other')
await w.q('update customers set phone = null, contact_phone = null where business_id = 1')
const PHONES = Array.from({ length: 7 }, (_, i) => '9689222000' + i)
for (const p of PHONES) await w.q("insert into customers (business_id, name, phone, created_at, updated_at) values (1, 'x', $1, now(), now())", [p])

const ask = async (more, template_id = eid) => (await owner.post('/admin/marketing/whatsapp/campaigns/preview', { audience: { segment: 'all', quiet_days: 0, ...more }, template_id })).json
const send = async (more, confirm_count, template_id = eid, last_campaign) => {
  last_campaign ??= (await ask(more, template_id)).last_campaign
  const [{ n }] = await w.q('select coalesce(max(id), 0) as n from whatsapp_campaigns')
  // Two campaigns of one template within two minutes are taken for a double click
  await w.q("update whatsapp_campaigns set created_at = now() - interval '1 hour'")
  // Ten a minute is the limit of the door: the test is not about it
  await w.q('delete from cache')
  const r = await owner.post('/admin/marketing/whatsapp/campaigns', { name: 'c', template_id, confirm_count, last_campaign, consent: true, audience: { segment: 'all', quiet_days: 0, ...more } })
  assert.equal(r.status, 302)
  const [c] = await w.q('select * from whatsapp_campaigns where id > $1', [n])
  return c && { ...c, to: (await w.q('select phone from whatsapp_campaign_recipients where campaign_id = $1 order by id', [c.id])).map((r) => r.phone) }
}
beforeEach(() => w.q('delete from whatsapp_campaigns'))

describe('a set number of people', () => {
  test('the first ones, in one fixed order; the next campaign reaches the next ones, even while the first is still going out', async () => {
    assert.deepEqual([(await ask({ limit: '3', skip_sent: true })).count, (await ask({ limit: '3', skip_sent: true })).matched], [3, 7])
    const first = await send({ limit: '3', skip_sent: true }, 3); assert.deepEqual(first.to, PHONES.slice(0, 3)); assert.equal(first.total, 3)
    const then = await ask({ limit: '٣', skip_sent: true }); assert.deepEqual([then.count, then.matched, then.skipped.sent], [3, 4, 3])
    assert.deepEqual((await send({ limit: '٣', skip_sent: true }, 3)).to, PHONES.slice(3, 6))
    // One is left: the campaign goes to them, not to the three that were asked for
    assert.deepEqual((await send({ limit: 3, skip_sent: true }, 1)).to, PHONES.slice(6))
    assert.equal(await send({ limit: 3, skip_sent: true }, 3), undefined)
  })
  test('a number that two customers carry is one person: sent to once, and skipped as one', async () => {
    const { id } = await w.one("insert into customers (business_id, name, phone, created_at, updated_at) values (1, 'twin', $1, now(), now()) returning id", [PHONES[0]])
    await send({ limit: 2 }, 2)
    const r = await ask({ limit: 2, skip_sent: true }); assert.deepEqual([r.count, r.matched, r.skipped.sent, r.skipped.duplicate], [2, 5, 2, 1])
    await w.q('delete from customers where id = $1', [id])
  })
  test('pressed again after a lost answer: the next people are not messaged by accident', async () => {
    for (const skip_sent of [true, false]) {
      await w.q('delete from whatsapp_campaigns')
      const { last_campaign } = await ask({ limit: 3 }); assert.ok(await send({ limit: 3, skip_sent }, 3, eid, last_campaign))
      await w.q("update whatsapp_campaigns set status = 'done'")
      assert.equal(await send({ limit: 3, skip_sent }, 3, eid, last_campaign), undefined)
      // And a set number that does not say what it was counted on is refused
      assert.equal(await send({ limit: 3, skip_sent }, 3, eid, 'x'), undefined)
    }
  })
  test('a campaign that came back from a backup without its list is told, not passed over', async () => {
    const c = await send({ limit: 2 }, 2); assert.equal((await ask({ limit: 2, skip_sent: true })).forgotten, false)
    await w.q('delete from whatsapp_campaign_recipients where campaign_id = $1', [c.id]); assert.equal((await ask({ limit: 2, skip_sent: true })).forgotten, true)
  })
  test('without skipping, the same people again; another template starts from the first', async () => {
    await send({ limit: 2 }, 2)
    assert.deepEqual((await send({ limit: 2 }, 2)).to, PHONES.slice(0, 2))
    assert.deepEqual((await send({ limit: 2, skip_sent: true }, 2, other)).to, PHONES.slice(0, 2))
  })
  test('who a cancelled campaign never reached is still to come; who it reached, or failed to, is not', async () => {
    const c = await send({ limit: 4 }, 4)
    for (const [i, status] of ['read', 'failed', 'skipped'].entries()) await w.q('update whatsapp_campaign_recipients set status = $1 where campaign_id = $2 and phone = $3', [status, c.id, PHONES[i]])
    await owner.post(`/admin/marketing/whatsapp/campaigns/${c.id}/cancel`)
    assert.equal((await w.one('select status from whatsapp_campaigns where id = $1', [c.id])).status, 'cancelled')
    assert.deepEqual((await send({ limit: 3, skip_sent: true }, 3)).to, PHONES.slice(2, 5))
  })
  test('a number that is not one reaches nobody, never everybody', async () => {
    for (const limit of ['0', '-5', 'abc', '2.5', 0, false, ['5']]) {
      assert.equal((await ask({ limit })).count, 0, String(limit))
      for (const n of [1, 2, 7]) assert.equal(await send({ limit }, n), undefined, String(limit))
    }
  })
  test('no number asked: everybody, as before; and the count written must be the count shown', async () => {
    assert.equal((await ask({})).count, 7); assert.equal(await send({ limit: 3 }, 7), undefined)
    const c = await send({ limit: null, skip_sent: false }, 7); assert.deepEqual(c.to, PHONES)
    assert.deepEqual(Object.keys(c.audience).sort(), ['branch_id', 'days', 'language', 'min_spent', 'quiet_days', 'segment'])
  })
  test('what another shop sent to the same numbers changes nothing', async () => {
    const theirs = await template(2, 'theirs')
    const { id } = await w.one("insert into whatsapp_campaigns (business_id, template_id, name, message, audience, status, created_at, updated_at) values (2, $1, 'x', '{}', '{}', 'done', now(), now()) returning id", [theirs])
    await w.q("insert into whatsapp_campaign_recipients (business_id, campaign_id, phone, status, created_at, updated_at) values (2, $1, $2, 'read', now(), now())", [id, PHONES[0]])
    assert.deepEqual([(await ask({ skip_sent: true }, theirs)).count, (await ask({ skip_sent: true })).count], [7, 7])
  })
})
