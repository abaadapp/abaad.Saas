// The owner's tool on the server (deploy/bio/launch.sh): what must be well before anything is touched, and the employees' lists of permissions,
// which leave with the page and come back with it.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, test } from 'node:test'
import { world } from './kit.mjs'

const source = readFileSync(join(import.meta.dirname, '../deploy/bio/launch.sh'), 'utf8'), from = (a, b) => source.slice(source.indexOf(a), source.indexOf(b))
const bash = (script, env = {}) => { const r = spawnSync('bash', ['-c', 'set -uo pipefail; stop() { echo "STOP  $*"; exit 1; }\n' + script], { encoding: 'utf8', env: { ...process.env, ...env } }); return { code: r.status, out: r.stdout + r.stderr } }

describe('what must be well', () => {
  const d = mkdtempSync(join(tmpdir(), 'abaad-launch-')), file = (n, t) => { writeFileSync(join(d, n), '#!/bin/bash\n' + t); chmodSync(join(d, n), 0o755); return join(d, n) }
  const good = { SITE: '/health=200 /login=200 /admin/orders=302 /l/no-such-page-here=404', SHOW: 'screens:   node   (port 3334)\nONE OWNER FOR EACH: yes', READ: 'OK    memory available now: 300 MB\nREADINGS-OK', RUNS: '' }
  const L = file('live.sh', 'echo "$SHOW"'), DOOR = file('door', 'echo "$READ"; grep -qx READINGS-OK <<< "$READ"')
  const ask = (o) => bash(`L=${L}; DOOR=${DOOR}; site() { for x in $SITE; do [ "\${x%=*}" = "$1" ] && echo "\${x#*=}"; done; }; pgrep() { [ -n "$RUNS" ] && grep -qE -- "$RUNS" <<< "$2"; }\n${from('healthy() {', 'envf() {')}\nhealthy`, { ...good, ...o })
  test('all of them well', () => { const r = ask({}); assert.equal(r.code, 0, r.out); assert.doesNotMatch(r.out, /STOP/) })
  for (const [what, o] of [
    ['the health is not 200', { SITE: good.SITE.replace('/health=200', '/health=503') }], ['the door of the shops is not 200', { SITE: good.SITE.replace('/login=200', '/login=500') }], ['the screens do not ask who you are', { SITE: good.SITE.replace('302', '500') }],
    ['nothing answers', { SITE: '' }], ['two owners', { SHOW: good.SHOW.replace('yes', 'NO') }], ['Laravel serves', { SHOW: good.SHOW.replace('node', 'laravel') }], ['a reading says LOOK', { READ: 'LOOK  none: jobs that failed\nREADINGS-LOOK' }], ['no readings at all', { READ: '' }],
    ['PHP is being removed', { RUNS: 'php-exit' }], ['packages are being changed', { RUNS: 'apt' }],
  ]) test(`${what}: it stops`, () => { const r = ask(o); assert.notEqual(r.code, 0, r.out); assert.match(r.out, /^STOP/m) })
  test('install and open ask for all of them, with no other way in', () => {
    for (const verb of ['install)', 'open)']) assert.match(source.slice(source.lastIndexOf(`\n  ${verb}`)), /^\n[^]{0,420}?healthy \|\| stop "not every check passed\. Nothing was changed"/)
    assert.doesNotMatch(source, /(well|healthy) \|\| \[/)
  })
})

test('what it runs takes its own lock: nothing of ours tells live.sh that it is held already', () => {
  const live = readFileSync(join(import.meta.dirname, '../deploy/live/live.sh'), 'utf8'), names = [...live.matchAll(/\[ -z "\$\{(\w+):-\}" \]; then trap/g)].map((m) => m[1]); assert.deepEqual(names, ['HELD'])
  const d = mkdtempSync(join(tmpdir(), 'abaad-lock-')), code = source.replace(/^\[ .*\|\| stop .*$/gm, '').replace(/^H=.*$/m, `W=${d}; L=${d}/live.sh; H=${d}`).replace(/^(site\(\) \{)/m, 'bash "$L"; exit 0\n$1')
  writeFileSync(join(d, 'live.sh'), 'echo "live.sh sees: ${HELD-nothing}"'); writeFileSync(join(d, 'launch.sh'), code)
  for (const env of [{}, { HELD: '1' }]) { const r = spawnSync('bash', [join(d, 'launch.sh'), 'open'], { encoding: 'utf8', env: { ...process.env, ...env } }); assert.match(r.stdout + r.stderr, /live\.sh sees: nothing/) }
})

describe('the two permissions of the page in the saved lists', async () => {
  const w = await world({ connections: 2 }), dir = mkdtempSync(join(tmpdir(), 'abaad-grants-')), at = new URL('postgres://x'), db = (await w.one('select current_database() as n')).n; void at
  const run = (verb) => bash(`W=${dir}; q() { psql -X -q -At -h 127.0.0.1 -p ${process.env.NT_PGPORT} -U abaad_test -d ${db} -v ON_ERROR_STOP=1 "$@"; }\n${from('WITHOUT="', 'close_() {')}\n${verb}`, { PGPASSWORD: 'x' })
  const lists = { accountant_a: '["pos","bio","dashboard","bio.configure","orders.cancel"]', sales_a: '["bio"]', cashier_a: '["pos", "dashboard"]', cashier_b: '["dashboard","bio"]', manager_a: null }
  const of = async (who) => (await w.one('select permissions::text as p from users where email = $1', [who + '@poc.test'])).p
  const set = (who, v) => w.q('update users set permissions = $2::json where email = $1', [who + '@poc.test', v])
  test('taken out at the way back, and only they; given back as they were when it opens again', async () => {
    for (const [who, v] of Object.entries(lists)) await set(who, v)
    const off = run('grants_off'); assert.equal(off.code, 0, off.out); assert.match(off.out, /named the page: 3\./)
    assert.deepEqual(JSON.parse(await of('accountant_a')), ['pos', 'dashboard', 'orders.cancel']); assert.deepEqual(JSON.parse(await of('sales_a')), []); assert.equal(await of('cashier_a'), lists.cashier_a); assert.equal(await of('manager_a'), null)
    const on = run('grants_back'); assert.equal(on.code, 0, on.out); assert.match(on.out, /given back as they were: 3 of 3/); for (const [who, v] of Object.entries(lists)) assert.equal(await of(who), v, who)
  })
  test('a list its shop changed meanwhile is its own decision; and nothing is given back twice', async () => {
    assert.equal(run('grants_off').code, 0); await set('accountant_a', '["pos"]'); const on = run('grants_back'); assert.match(on.out, /2 of 3/); assert.equal(await of('accountant_a'), '["pos"]'); assert.equal(await of('cashier_b'), lists.cashier_b)
    await set('cashier_b', '["dashboard"]'); assert.equal(run('grants_back').out, ''); assert.equal(await of('cashier_b'), '["dashboard"]')
  })
  test('twice back with nobody holding them leaves nothing behind', async () => {
    assert.equal(run('grants_off').code, 0); const again = run('grants_off'); assert.match(again.out, /named the page: 0\./); assert.equal(readdirSync(dir).filter((f) => /\.\d{23}$/.test(f)).length, 1)
  })
})
