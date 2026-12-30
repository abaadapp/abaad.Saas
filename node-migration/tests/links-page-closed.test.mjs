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
