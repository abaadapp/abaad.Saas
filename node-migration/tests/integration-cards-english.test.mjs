// The cards of the integrations page say their name and line in English to who reads English: a line without a translation is shown in Arabic.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const read = (path) => readFileSync(join(import.meta.dirname, '../..', path), 'utf8')
test('every card of the catalogue has its English', () => {
  const catalogue = read('node-migration/server/app/t11/gen/generated/classes/Integrations.ts').split('\n').find((l) => l.includes('static get CATALOG()'))
  const lines = [...catalogue.matchAll(/\["(?:name|line)", ("(?:[^"\\]|\\.)*")\]/g)].map((m) => JSON.parse(m[1])), english = JSON.parse(read('lang/en.json'))
  assert.equal(lines.length, 10, 'five cards, each with a name and a line')
  assert.deepEqual(lines.filter((l) => /[\u0600-\u06ff]/.test(l) && !english[l]), [])
})
