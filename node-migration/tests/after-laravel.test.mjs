// After Laravel there is no second schedule beside Node's: it owns every entry, says which it leaves and why, and makes up for what
// came due while an install had it stopped. Nothing twice: the claim of each hour stays in the database.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { world } from './kit.mjs'

const w = await world({ connections: 4 }), ALL = { ABAAD_NODE_SCHEDULE: 'all' }, first = '2027-02-01 '
test('given everything, Node owns all but the permanent deletion of shops, which is off', async () => {
  const r = await w.owned(first + '12:00:00', ALL); assert.equal(r.owned.length, 35, JSON.stringify(r)); assert.deepEqual(r.refused.map((v) => v[0]), ['purge:check'])
  for (const c of ['backup:run', 'trash:purge', 'pos:printing-watch', 'images:optimize --apply --limit=10', 'images:optimize --backlog --limit=10']) assert.ok(r.owned.includes(c), c)
})
test('what the owner keeps off is not run, and is said', async () => {
  const r = await w.owned(first + '12:00:00', { ...ALL, ABAAD_NODE_SCHEDULE_EXCEPT: 'trash:purge' }); assert.ok(!r.owned.includes('trash:purge')); assert.equal(r.owned.length, 34); assert.ok(r.refused.some((v) => v[0] === 'trash:purge' && /owner/.test(v[1])))
})
test('a word that is not understood starts nothing', async () => {
  for (const more of [{ ABAAD_NODE_SCHEDULE: 'yes' }, { ...ALL, ABAAD_NODE_SCHEDULE_EXCEPT: 'trash:purg' }, { ABAAD_NODE_SCHEDULE_EXCEPT: 'trash:purge' }]) assert.match((await w.owned(first + '12:00:00', more)).error ?? '', /ABAAD_NODE_SCHEDULE/)
})
test('without that word the list shared with Laravel decides, as before', async () => { assert.deepEqual((await w.owned(first + '12:00:00')).owned, []) })
test('an install over the hour of the salaries: they are opened when the worker is back', async () => {
  const { late } = await w.owned(first + '06:04:30', ALL); assert.deepEqual(late.find((v) => v[0] === 'payroll:open-drafts'), ['payroll:open-drafts', '06:00']); assert.ok(late.some((v) => v[0] === 'payment-links:expire'))
  assert.ok(!late.some((v) => /run-campaigns$|adopt-numbers$|reconcile|fulfil/.test(v[0])), 'what comes again by itself is not made up for')
})
test('nothing older than the quarter of an hour, and nothing of yesterday', async () => {
  assert.ok(!(await w.owned(first + '06:20:00', ALL)).late.some((v) => v[0] === 'payroll:open-drafts')); assert.deepEqual((await w.owned(first + '00:03:00', ALL)).late.map((v) => v[0]).filter((c) => /report|smart/.test(c)), []); assert.deepEqual((await w.owned(first + '06:04:30', ALL, 0)).late, [])
})
test('the copy of a shop is whole and kept while the shop goes on writing', async () => {
  let going = true, n = 0; const writing = (async () => { while (going) { await w.q("insert into activity_logs (business_id, action, description, created_at, updated_at) values (1, 'x', 'x', now(), now())"); n++ } })()
  let runs = []; try { for (let i = 0; i < 3; i++) runs.push(await w.command(first + `02:00:0${i}`, 'backup:run', '--business=1')) } finally { going = false; await writing }
  assert.ok(n > 50, `the shop wrote only ${n}`); for (const r of runs) { assert.equal(r.code, 0, r.out); assert.match(r.out, /✓/) }
})
