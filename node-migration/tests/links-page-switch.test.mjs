// The commands of the plan that open the links page for one shop and close it again, run as they are written there, on files of our own.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const plan = readFileSync(join(import.meta.dirname, '../deploy/bio/README.md'), 'utf8'), block = (n) => new RegExp('<!-- bio:' + n + ' -->\\n```bash\\n([^]*?)```').exec(plan)[1]
/** A server of files: the env file behind a link, as the real one is reached */
const server = (text, live = false) => {
  const d = mkdtempSync(join(tmpdir(), 'abaad-switch-')), env = join(d, 'shared.env'); mkdirSync(join(d, 'config')); mkdirSync(join(d, 'root'))
  writeFileSync(env, text); chmodSync(env, 0o640); symlinkSync(env, join(d, '.env')); writeFileSync(join(d, 'config/node.env'), `PORT=3333\nABAAD_LARAVEL_ENV=${d}/.env\n`)
  // After the move to Node alone the old folder is stale or gone: the release that serves leads to the file
  if (live) { mkdirSync(join(d, 'opt/releases/abc/data/laravel-ref'), { recursive: true }); symlinkSync(env, join(d, 'opt/releases/abc/data/laravel-ref/.env')); symlinkSync('releases/abc', join(d, 'opt/current')); writeFileSync(join(d, 'config/node.env'), `ABAAD_LARAVEL_ENV=${d}/gone\n`) }
  const run = (name, sets = '') => { const r = spawnSync('bash', ['-c', block(name).replace(/^(V=0; )?K=BIO_BUSINESSES;/, (m) => sets || m).replaceAll('/opt/abaad-node/config', d + '/config').replaceAll('/opt/abaad/', d + '/opt/').replaceAll('/root/', d + '/root/')], { encoding: 'utf8' }); return { code: r.status, out: r.stdout + r.stderr } }
  return { env, d, run, text: () => readFileSync(env, 'utf8') }
}
const ON = 'V=12; K=BIO_BUSINESSES;', SECRET = 'APP_KEY=base64:do-not-show\nDB_PASSWORD="p#1 x"'

for (const [what, text] of [['without a last newline', SECRET], ['with one', SECRET + '\n'], ['with Windows lines', SECRET.replace('\n', '\r\n') + '\r\n'], ['with a comment of the same name', SECRET + '\n# BIO_BUSINESSES=3']])
  test('opened and closed on a file ' + what, () => {
    const s = server(text), on = s.run('on', ON); assert.equal(on.code, 0, on.out); assert.equal(s.text(), text + (text.endsWith('\n') ? '' : '\n') + 'BIO_BUSINESSES=12\n')
    assert.match(on.out, /^WRITTEN[^\n]*\nBIO_BUSINESSES\n$/); assert.doesNotMatch(on.out, /do-not-show|p#1|12/); assert.equal(statSync(s.env).mode & 0o777, 0o640); assert.equal(statSync(s.d + '/root/env.before-BIO_BUSINESSES').mode & 0o777, 0o600)
    const again = s.run('on', 'V=13; K=BIO_BUSINESSES;'); assert.notEqual(again.code, 0); assert.match(again.out, /STOP: BIO_BUSINESSES is there already/); assert.equal(s.text().match(/^BIO_BUSINESSES=/gm).length, 1)
    writeFileSync(s.env, s.text() + 'LATER=kept\n'); const off = s.run('off'); assert.equal(off.code, 0, off.out); assert.match(off.out, /REMOVED[^\n]*\n\(nothing/); assert.doesNotMatch(off.out, /do-not-show|p#1/)
    assert.equal(s.text(), text + (text.endsWith('\n') ? '' : '\n') + 'LATER=kept\n'); assert.equal(statSync(s.env).mode & 0o777, 0o640); assert.ok(!existsSync(s.d + '/root/env.before-BIO_BUSINESSES')); assert.ok(existsSync(s.d + '/.env'))
    assert.notEqual(s.run('off').code, 0); assert.equal(s.run('on', ON).code, 0, 'and opened again')
  })
test('as it stands in the plan, or with something that is not a number, nothing is written', () => {
  for (const sets of ['', 'V=1,2; K=BIO_BUSINESSES;', 'V=; K=BIO_BUSINESSES;', 'V=yes; K=BIO_OPEN;', 'V=1; K=APP_KEY;']) { const s = server(SECRET), r = s.run('on', sets); assert.notEqual(r.code, 0); assert.match(r.out, /^STOP: write the number/); assert.equal(s.text(), SECRET) }
})
test('for everyone, and back to the one shop', () => {
  const s = server(SECRET); assert.equal(s.run('on', ON).code, 0); assert.equal(s.run('on', 'V=true; K=BIO_OPEN;').code, 0); assert.match(s.text(), /\nBIO_BUSINESSES=12\nBIO_OPEN=true\n$/); const r = s.run('off', 'K=BIO_OPEN;'); assert.equal(r.code, 0, r.out); assert.match(r.out, /\nBIO_BUSINESSES\n$/); assert.equal(s.text(), SECRET + '\nBIO_BUSINESSES=12\n')
})
test('after the move to Node alone: the file of the release that serves', () => {
  const s = server(SECRET + '\n', true), on = s.run('on', ON); assert.equal(on.code, 0, on.out); assert.equal(s.text(), SECRET + '\nBIO_BUSINESSES=12\n'); const off = s.run('off'); assert.equal(off.code, 0, off.out); assert.equal(s.text(), SECRET + '\n')
})
