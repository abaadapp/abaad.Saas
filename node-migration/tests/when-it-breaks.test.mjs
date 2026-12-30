// What a merchant sees when something breaks inside the server: a page that says so, in every way a screen asks, and
// nothing of the fault itself. It used to be a white screen: a page was named that does not exist.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { world } from './kit.mjs'

const w = await world(), owner = await w.as('admin_a'), PATH = '/admin/marketing/coupons'
const broken = async (f) => { await w.q('alter table coupons rename to coupons_away'); try { return await f() } finally { await w.q('alter table coupons_away rename to coupons') } }

describe('a fault inside the server', () => {
  const says = (text) => { assert.match(text, /^\s*<!DOCTYPE html>/i); assert.ok(text.includes('Server Error')); assert.doesNotMatch(text, /errors\/server_error|coupons|relation|select /i) }
  test('opened in the browser: the page of the fault, with no word of the database', () => broken(async () => {
    const r = await fetch(w.base + PATH, { headers: { Accept: 'text/html', Cookie: owner.cookie() } }); assert.equal(r.status, 500); says(await r.text())
  }))
  test('pressed inside the system: the same page', async () => { says((await broken(() => owner.get(PATH, { status: 500 }))).text) })
  test('a program that asks for data gets data, with no word of the database', async () => {
    const r = await broken(() => owner.get(PATH, { status: 500, headers: { Accept: 'application/json' } })); assert.deepEqual(r.json, { message: 'Server Error' }); assert.doesNotMatch(r.text, /coupons|relation|select |<html/i)
  })
  test('and the next visit works', async () => { assert.equal((await owner.get(PATH)).status, 200) })
})
