// A manager whose list was saved by hand before the links page existed: on the day it is let in he loses nothing he had.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ settings: { BIO_BUSINESSES: '1' } }), JSON_ = { headers: { Accept: 'application/json' } }
await w.q("insert into job_titles (business_id, name, role, created_at, updated_at) values (1, 'مدير ثانٍ', 'manager', now(), now())")
const owner = await w.as('admin_a'), all = (await owner.get('/admin/employees/create', { status: 200 })).json.props.titleGrants['مدير ثانٍ'], before = all.filter((k) => !k.startsWith('bio'))
assert.ok(before.includes('website.configure') && all.includes('bio') && all.includes('bio.configure'))
let n = 0
/** A person with a list written by hand, stamped with the version it was saved under */
const listed = async (permissions, known) => {
  const id = 990000 + ++n, row = (await w.one("select to_jsonb(u) j from users u where email = 'manager_a@poc.test'")).j
  await w.q('insert into users select * from jsonb_populate_record(null::users, $1)', [JSON.stringify({ ...row, id, email: `listed${id}_a@poc.test`, username: null, permissions, permissions_known: known })]); return { id, me: await w.as(`listed${id}_a`) }
}
const form = async (who) => (await who.get('/admin/employees/create', { status: 200 })).json.props
const hire = (who, email) => who.post('/admin/employees', { name: 'مدير جديد', email, job_title: 'مدير ثانٍ', status: true, login_username: 'made.by.listed' })
const known = async (id) => (await w.one('select permissions, permissions_known from users where id = $1', [id]))

test('an old list with the website in it: he still makes a manager, opens the page and writes it', async () => {
  for (const version of [null, '2026-12', '2027-01']) { const { me } = await listed(before, version), f = await form(me); assert.ok(!f.blockedTitles.includes('مدير ثانٍ'), String(version)); assert.ok(f.grantable.includes('bio') && f.grantable.includes('bio.configure')) }
  const { me } = await listed(before, '2027-01'); assert.equal((await me.get('/admin/bio')).status, 200); const { auth } = (await me.get('/admin/products', { status: 200 })).json.props; assert.ok(auth.abilities.includes('bio') && auth.mayActions.includes('bio.configure'))
  assert.equal((await me.post('/admin/bio', { handle: 'by-manager', kind: 'shop' }, JSON_)).status, 200)
  const r = await hire(me, 'made_by_listed@poc.test'); assert.notEqual(r.status, 403, r.text.slice(0, 300)); assert.equal((await w.q("select id from users where role = 'manager' and name = 'مدير جديد' and business_id = 1")).length, 1, r.text.slice(0, 300) + JSON.stringify((await me.get('/admin/employees/create')).json.props.errors))
})
test('an old list without the act of the website inherits nothing', async () => {
  const { me } = await listed(before.filter((k) => k !== 'website.configure'), '2027-01'); assert.equal((await me.get('/admin/bio')).status, 403); assert.equal((await me.post('/admin/bio', { handle: 'not-mine', kind: 'shop' }, JSON_)).status, 403); assert.ok((await form(me)).blockedTitles.includes('مدير ثانٍ'))
})
test('the owner saves his list without the page after it was let in: it does not come back', async () => {
  const { id, me } = await listed(before, '2027-01'), edit = (await owner.get(`/admin/employees/${id}/edit`, { status: 200 })).json.props.employee; assert.ok(edit.permissions.includes('bio') && edit.permissions.includes('bio.configure'), 'the form shows what he really has')
  const r = await owner.put(`/admin/employees/${id}`, { name: edit.name, email: edit.email, job_title: 'مدير ثانٍ', status: true, manual_permissions: true, permissions: before }); assert.ok([302, 303].includes(r.status), `${r.status} ${r.text.slice(0, 300)}`)
  const kept = await known(id); assert.equal(kept.permissions_known, '2027-02'); assert.ok(!JSON.stringify(kept.permissions).includes('bio')); assert.equal((await (await w.as(`listed${id}_a`)).get('/admin/bio')).status, 403); void me
})
test('taken from him after the launch, it stays taken though the switch is closed, his list is saved, and it opens again', async () => {
  const { id } = await listed(before, '2027-02'), edit = (await owner.get(`/admin/employees/${id}/edit`, { status: 200 })).json.props.employee
  w.switch('BIO_BUSINESSES', ''); assert.equal((await owner.get('/admin/bio', JSON_)).status, 404)
  const r = await owner.put(`/admin/employees/${id}`, { name: edit.name, email: edit.email, job_title: 'مدير ثانٍ', status: true, manual_permissions: true, permissions: before.filter((k) => k !== 'reports') }); assert.ok([302, 303].includes(r.status), r.text.slice(0, 300))
  w.switch('BIO_BUSINESSES', '1'); assert.equal((await owner.get('/admin/bio')).status, 200)
  const kept = await known(id); assert.ok(!kept.permissions.includes('reports')); assert.equal(kept.permissions_known, '2027-02'); assert.equal((await (await w.as(`listed${id}_a`)).get('/admin/bio')).status, 403)
})
test('closed after it was opened: a manager still edits an employee who was given it, and cannot plant it in another', async () => {
  await w.q("insert into job_titles (business_id, name, role, created_at, updated_at) values (1, 'كاشير ثانٍ', 'cashier', now(), now())")
  const { id: held } = await listed(['pos', 'dashboard', 'bio'], '2027-02'), { id: other } = await listed(['pos', 'dashboard'], '2027-02'), manager = await w.as('manager_a'), row = (id) => w.one('select name, email, permissions from users where id = $1', [id])
  const save = async (id, name) => manager.put(`/admin/employees/${id}`, { name, email: (await row(id)).email, job_title: 'كاشير ثانٍ', status: true, manual_permissions: true, permissions: ['pos', 'dashboard', 'bio'] })
  w.switch('BIO_BUSINESSES', '')
  try {
    const r = await save(held, 'اسم جديد'), now = await row(held); assert.notEqual(r.status, 403, r.text.slice(0, 300)); assert.equal(now.name, 'اسم جديد', JSON.stringify((await manager.get('/admin/employees')).json?.props?.errors)); assert.deepEqual(now.permissions, ['pos', 'dashboard', 'bio'])
    assert.equal((await save(other, 'اسم آخر')).status, 403); assert.deepEqual((await row(other)).permissions, ['pos', 'dashboard'])
  } finally { w.switch('BIO_BUSINESSES', '1') }
})
