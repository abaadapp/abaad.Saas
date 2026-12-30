// The links page before it is let in anywhere: its tables may not be there yet, and nobody notices.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { world } from './kit.mjs'

const w = await world()
await w.q('alter table bio_pages drop constraint bio_pages_published_version_id_foreign'); await w.q('drop table bio_versions, bio_handles, bio_pages')
test('without its tables the public address is a plain 404, and so is the panel', async () => {
  const r = await fetch(w.base + '/l/sidra', { redirect: 'manual' }); assert.equal(r.status, 404)
  const a = await w.as('admin_a'); assert.equal((await a.get('/admin/bio', { headers: { Accept: 'application/json' } })).status, 404); assert.equal((await a.get('/admin/products')).status, 200)
})
test('a list saved while the switch is closed is of the time before the page: its owner inherits it on the day it opens', async () => {
  await w.q("insert into job_titles (business_id, name, role, created_at, updated_at) values (1, 'مدير', 'manager', now(), now())")
  const a = await w.as('admin_a'), { id } = await w.one("select id from users where email = 'manager_a@poc.test'"), e = (await a.get(`/admin/employees/${id}/edit`, { status: 200 })).json.props, list = e.titleGrants['مدير']
  assert.ok(!list.includes('bio')); await w.q("update users set permissions = $2, permissions_known = '2026-12' where id = $1", [id, JSON.stringify(list)])
  await a.put(`/admin/employees/${id}`, { name: e.employee.name, email: e.employee.email, job_title: 'مدير', status: true, manual_permissions: true, permissions: list.filter((k) => k !== 'reports') }); const kept = await w.one('select permissions, permissions_known from users where id = $1', [id]); assert.ok(!kept.permissions.includes('reports') && kept.permissions.includes('website.configure')); assert.equal(kept.permissions_known, '2027-01')
})
