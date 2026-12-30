// One shop never reads or touches what belongs to another.
//
// Shop 2 gets one row in every table, always with the number 900001 and the word SECRET in its texts. Then the owner of
// shop 1 asks every route of the panel and the till that carries a number, taken from the list of routes itself: a new
// route is covered on the day it is written. And the owner of shop 2 asks the same routes, or the test would prove nothing.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { before, describe, test } from 'node:test'
import { world } from './kit.mjs'

// The switches that are off for the shops are on here: a door that answers 404 to everybody would prove nothing
const w = await world({ env: { PAYMOB_REFUND_LOG: 'all', PAYMOB_REFUND_SETTLE: 'all', PAYMOB_BANK_MATCH: 'all', PAYMOB_PARTIAL_COLLECT: 'all', PAYMOB_REFUND_ENTRY: 'all', PAYMOB_FEE_TAX: 'all' } }), ID = 900001, SECRET = 'سرّ-الجار', JAR = 2
const routes = JSON.parse(readFileSync(resolve(import.meta.dirname, '../manifest/routes.json'), 'utf8')).routes.filter((r) => /^\/(admin|pos)\//.test(r.uri))
// Parameters that name a thing of the platform and not a row of a shop
const NOT_A_ROW = new Set(['code', 'tool', 'report', 'type', 'kind'])
const params = (r) => [...r.uri.matchAll(/\{(\w+)\??\}/g)].map((m) => m[1])
const numbered = routes.filter((r) => params(r).length && !params(r).every((p) => NOT_A_ROW.has(p)))
const at = (r, id = ID) => r.uri.replace(/\{(\w+)\??\}/g, (_, p) => (NOT_A_ROW.has(p) ? { code: 'OMR', kind: 'privacy', type: 'invoice' }[p] ?? 'x' : id))
/** A number nobody has. The neighbour's number is answered in the same way, or the answer itself tells that it exists */
const NOBODY = 900002, answer = (x) => `${x.status} ${x.location ? new URL(x.location, w.base).pathname.replaceAll(NOBODY, ID) : ''}`.trim()
/** Fields that many forms ask for, so that a request gets past the form and reaches the question "whose is it?" */
const BODY = { name: 'تعدٍّ', title: 'تعدٍّ', reason: 'سببٌ كافٍ', amount: '1.000', quantity: 1, price: '1.000', cost: '1.000', method: 'نقدي', payment_method: 'نقدي', status: 'ملغي', active: true, paid_at: '2026-12-01', issued_at: '2026-12-01', from: 'cash', request_key: 'x1', note: 'تعدٍّ', notes: 'تعدٍّ', body: 'تعدٍّ', reply: 'تعدٍّ', message: 'تعدٍّ', settle: 'refunded', self_approve: true, points: 5, language: 'ar', type: 'إيجار', email: 'x@poc.test', phone: '96890000009', role: 'sales', quantities: { [ID]: 1 },
  order_id: ID, order_ids: [ID], line_id: ID, basis: 'خصم', token: 'x', allow_credit_sales: true, location: 'x', account: 'x', comment: 'x', place_id: 'x', supply: { [ID]: { quantity: 1 } }, kind: 'lost', product_id: 1, qty: 1, key: 'x', checked: true, renews: true, items: [{ product_id: ID, description: 'x', name: 'x', quantity: 1, unit_price: 1, cost: 1 }] }

/** What a table asks of its rows beyond the kinds of its columns */
const FITS = { paymob_refunds: { kind: 'refund', customer_payment_link_id: null }, paymob_refund_treatments: { kind: 'compensation' } }
let tables, stranger, owner
const same = () => w.q(tables.map((t) => `select '${t.name}' t, (select md5(x::text) from "${t.name}" x where id = ${ID}) h, ${t.shop ? `(select count(*) from "${t.name}" where business_id = ${JAR})` : '0'} n`).join(' union all '))
const moved = (a, b) => b.filter((r, i) => r.h !== a[i].h || r.n !== a[i].n).map((r) => r.t)

before(async () => {
  await w.wholePlan(); await w.q('update businesses set boutiques_enabled = true, order_notes_and_edits_enabled = true, whatsapp_conversations_enabled = true, customer_invoice_preparation_enabled = true')
  const cols = await w.q(`select c.table_name t, c.column_name c, c.data_type d, c.is_nullable = 'YES' nullable, c.column_default is not null has_default, c.character_maximum_length len
    from information_schema.columns c join information_schema.tables x using (table_schema, table_name) where c.table_schema = 'public' and x.table_type = 'BASE TABLE' order by 1, c.ordinal_position`)
  const by = Map.groupBy(cols, (c) => c.t); tables = []
  const PLATFORM = /^(migrations|cache|cache_locks|jobs|job_batches|failed_jobs|sessions|businesses|plans|sectors|password_.*|personal_access_tokens|platform_.*|subscription_.*|crm_.*|signup_.*)$/
  const failed = []
  for (const [t, list] of by) {
    if (PLATFORM.test(t) || !list.some((c) => c.c === 'id' && /int/.test(c.d))) continue
    const row = {}
    for (const { c, d, nullable, has_default, len } of list) {
      if (c === 'id') row[c] = ID
      else if (c === 'business_id') row[c] = JAR
      else if (/_id$/.test(c) && /int/.test(d)) row[c] = ID
      else if (c === 'number') row[c] = String(ID)
      else if (/^(deleted|cancelled|reversed|undone|archived|read|used|approved|rejected|closed)_at$/.test(c)) continue
      else if (/char|text/.test(d) && !/_(type|status|key|token|hash|method|mode)$|^(status|type|kind|key|token|method|mode|locale|language|role|channel|currency|uuid|image|path|file|password)$/.test(c)) row[c] = SECRET.slice(0, len ?? 99)
      else if (nullable || has_default) continue
      else row[c] = /json/.test(d) ? '[]' : /int|numeric|double|real/.test(d) ? 1 : /bool/.test(d) ? false : /date|time/.test(d) ? '2026-12-01' : d === 'uuid' ? '00000000-0000-4000-8000-000000900001' : String('x').slice(0, len ?? 9)
    }
    Object.assign(row, FITS[t]); for (const c of Object.keys(row)) if (row[c] === null) delete row[c]
    const k = Object.keys(row), sql = `insert into "${t}" (${k.map((c) => `"${c}"`)}) values (${k.map((_, i) => '$' + (i + 1))})`
    // The other rows a row points to exist too: they are the ones with the same number
    try { await w.q(`do $$ begin set local session_replication_role = replica; execute ${quote(sql, k.map((c) => row[c]))}; end $$`) } catch (e) { failed.push(`${t}: ${e.message}`); continue }
    tables.push({ name: t, shop: k.includes('business_id') })
  }
  // On the preparation board, of the first branch. The stranger looks at all branches: a branch must not hide a hole
  await w.q(`update orders set status = 'قيد التجهيز', payment_method = 'نقدي', fulfillment_type = 'delivery', scheduled_for = now() where id = ${ID}`)
  const pointers = await w.q("select table_name t, array_agg(column_name::text) cs from information_schema.columns where table_schema = 'public' and column_name like '%\\_id' and data_type in ('bigint', 'integer') group by 1"), names = new Set(tables.map((t) => t.name))
  links = pointers.filter((c) => names.has(c.t)).map((c) => ({ t: c.t, cs: c.cs.filter((x) => x !== 'user_id' && x !== 'business_id') })).filter((c) => c.cs.length)
  // A table that cannot be filled is a hole in this test: it is named, not passed over
  assert.deepEqual(failed, [])
  stranger = { name: 'admin_a', me: await w.as('admin_a'), out: [] }; owner = { name: 'admin_b', me: await w.as('admin_b'), out: [] }
  await stranger.me.get('/admin/branch/all/switch'); await owner.me.get('/admin/branch/all/switch')
})
/** Rows other than the neighbour's own that point at one of them */
let links
const pointing = async () => {
  const out = {}
  for (const { t, cs } of links) out[t] = (await w.one(`select count(*) n from "${t}" where id <> ${ID} and ${ID} in (${cs.map((c) => `"${c}"`)})`)).n
  return out
}
/** Some forms end the session (or the shop's own access). A request sent back to the door proves nothing: sign in and send it again */
const outside = (x) => x.status === 419 || (x.status === 302 && ['/', '/login', '/subscription-expired'].includes(new URL(x.location, w.base).pathname))
const ask = async (who, method, path, body) => {
  let x = await who.me.send(method, path, body)
  // Too many requests is an answer that hides the real one: the counters are emptied and the request is sent again
  if (x.status === 429) { await w.q('delete from cache'); x = await who.me.send(method, path, body); assert.notEqual(x.status, 429, path) }
  if (outside(x)) { who.me = await w.as(who.name); await who.me.get('/admin/branch/all/switch'); if (who.me.signedIn) x = await who.me.send(method, path, body); if (outside(x) || !who.me.signedIn) who.out.push(`${method} ${path}`); who.me = await w.as(who.name) }
  return x
}
/** The statement with its values written in, as one SQL text */
const quote = (sql, values) => `$q$${sql.replace(/\$(\d+)/g, (_, i) => { const v = values[i - 1]; return typeof v === 'number' || typeof v === 'boolean' ? String(v) : `'${String(v).replaceAll("'", "''")}'` })}$q$`

const reads = numbered.filter((r) => r.method === 'GET'), writes = numbered.filter((r) => r.method !== 'GET')
describe('with the number of another shop', () => {
  test(`${reads.length} pages and files show nothing`, async () => {
    const leaks = []
    for (const r of reads) { const x = await ask(stranger, 'GET', at(r)); if (x.status === 200 || x.text.includes(SECRET) || x.text.includes(JSON.stringify(SECRET).slice(1, -1))) leaks.push(`${r.uri} ${x.status}`)
      const none = answer(await ask(stranger, 'GET', at(r, NOBODY))); if (answer(x) !== none) leaks.push(`${r.uri} ${answer(x)}, and for a number nobody has: ${none}`) }
    assert.deepEqual(leaks, [])
  })
  test(`${writes.length} actions change nothing`, async () => {
    const harm = [], stopped = [], had = await pointing(); let a = await same()
    for (const r of writes) { const x = await ask(stranger, r.method, at(r), BODY), b = await same(), m = moved(a, b); if (m.length || x.text.includes(SECRET)) harm.push(`${r.method} ${r.uri} ${x.status} → ${m}`); a = b
      const asked = Object.entries(x.status === 422 ? x.json?.errors ?? {} : [302, 303].includes(x.status) ? (await stranger.me.get('/admin/branches')).json?.props?.errors ?? {} : {}).filter(([, v]) => /مطلوب/.test([v].flat().join()))
      if (asked.length) stopped.push(`${r.method} ${r.uri} ${asked.map(([k]) => k)}`)
      const none = answer(await ask(stranger, r.method, at(r, NOBODY), BODY)); if (answer(x) !== none) harm.push(`${r.method} ${r.uri} ${answer(x)}, and for a number nobody has: ${none}`) }
    assert.deepEqual(harm, []); assert.deepEqual(stopped, [], 'the form asked for a field: give it one in BODY, or whose it is was never asked'); assert.deepEqual(await pointing(), had, 'a row of the stranger points at the neighbour')
  })
})
test('the shop itself reads and changes the same things, or the two tests above prove nothing', async () => {
  let seen = 0, changed = 0
  for (const r of reads) { if (await ask(owner, 'GET', at(r)).then((x) => x.status === 200, () => true)) seen++ } // 5xx: past the question of whose it is, stopped at an invented file or a PDF engine
  let a = await same()
  for (const r of writes) { await ask(owner, r.method, at(r), BODY).catch(() => null); const b = await same(); if (moved(a, b).length) changed++; a = b }
  // Counted on 2026-12-29. Fewer means that the test lost its teeth: rows that no longer open, or a form that asks for more
  assert.ok(seen >= 34, `pages: ${seen} of ${reads.length}`); assert.ok(changed >= 50, `actions: ${changed} of ${writes.length}`)
})
describe('with the number of another shop inside a form', () => {
  // Every field that points at a row, filled with the neighbour's: a sale of its product, an invoice to its customer …
  const forms = routes.filter((r) => r.method !== 'GET' && !params(r).length && !/logout|password|\/import|pos\/lock/.test(r.uri))
  let body
  before(async () => {
    const ids = Object.fromEntries([...new Set(links.flatMap((l) => l.cs))].map((c) => [c, ID]))
    body = { ...BODY, ...ids, ids: [ID], product_ids: [ID], branch_ids: [ID], branches: [ID], permissions: [], from_branch_id: 1, to_branch_id: 2, ordered_at: '2026-12-01', spent_at: '2026-12-01', subtotal: '1.000', supplier_ref: 'x', issue: true, code: 'X', value: 1, client_uuid: 'foreign', counts: { [ID]: 1 }, items: [{ ...ids, id: ID, name: 'x', description: 'x', qty: 1, quantity: 1, unit_price: 1, cost: 1 }] }
  })
  test(`${forms.length} forms write no row that points at the neighbour, and leave the neighbour as it was`, async () => {
    const a = await same(), had = await pointing(), bad = []
    let b = had
    for (const r of forms) { const x = await ask(stranger, r.method, r.uri, body), now = await pointing(), grew = Object.keys(now).filter((t) => now[t] > b[t]); if (grew.length || x.text.includes(SECRET)) bad.push(`${r.method} ${r.uri} ${x.status} → ${grew}`); b = now }
    assert.deepEqual(bad, []); assert.deepEqual(moved(a, await same()), [])
  })
  test('the neighbour itself writes such rows with the same forms', async () => {
    const a = await pointing(); let wrote = 0, b = a
    for (const r of forms) { await ask(owner, r.method, r.uri, { ...body, from_branch_id: ID }).catch(() => null); const now = await pointing(); if (Object.keys(now).some((t) => now[t] > b[t])) wrote++; b = now }
    assert.ok(wrote >= 5, `forms: ${wrote} of ${forms.length}`)
  })
})
test('the stranger was inside all along', () => assert.deepEqual([stranger.out, owner.out], [[], []]))
