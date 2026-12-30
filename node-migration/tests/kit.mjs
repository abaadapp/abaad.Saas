// What a test file needs: a database and a server of its own, people who sign in, and the books to read afterwards.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { join, resolve } from 'node:path'
import { after } from 'node:test'

const SERVER = resolve(import.meta.dirname, '../server')
export const freePort = () => new Promise((ok, no) => { const s = createServer(); s.on('error', no); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)) }) })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Opens the world for one test file. Awaited at the top of the file, before anything else:
 *   const w = await world()
 */
export async function world() {
  const w = {}
  let pool, child, log
  after(async () => { if (child?.exitCode === null) child.kill('SIGKILL'); await pool?.end() })
  {
    const { NT_TMP, NT_PGPORT, NT_DATA } = process.env
    if (!NT_TMP) throw new Error('run through: node node-migration/tests/run.mjs')
    const pg = createRequire(join(SERVER, 'package.json'))('pg')
    // Amounts stay text as the database keeps them: 0.1 + 0.2 must not enter a test of money
    pg.types.setTypeParser(20, Number); pg.types.setTypeParser(1082, String); pg.types.setTypeParser(1114, String)
    const name = 'w_' + randomBytes(5).toString('hex'), at = { host: '127.0.0.1', port: Number(NT_PGPORT), user: 'abaad_test', password: 'x' }
    const admin = new pg.Client({ ...at, database: 'postgres' }); await admin.connect(); await admin.query(`create database ${name} template world`); await admin.end()
    pool = new pg.Pool({ ...at, database: name, max: 4 })
    w.q = async (sql, p = []) => (await pool.query(sql, p)).rows
    w.one = async (sql, p = []) => { const r = await w.q(sql, p); assert.equal(r.length, 1, `one row expected, ${r.length} found: ${sql}`); return r[0] }

    const port = await freePort(), dir = join(NT_TMP, name); mkdirSync(dir)
    w.base = `http://127.0.0.1:${port}`
    const set = { APP_KEY: 'base64:' + randomBytes(32).toString('base64'), APP_URL: w.base, DB_PORT: NT_PGPORT, DB_DATABASE: name, DB_USERNAME: 'abaad_test', DB_PASSWORD: 'x', BCRYPT_ROUNDS: '4' }
    writeFileSync(join(dir, '.env'), readFileSync(join(NT_TMP, 'env.example'), 'utf8').split('\n').map((l) => { const k = l.split('=')[0]; return k in set ? `${k}=${set[k]}` : l }).join('\n'))
    log = join(dir, 'server.log'); const out = openSync(log, 'a')
    child = spawn(process.execPath, ['--import=@poppinss/ts-exec', 'bin/server.ts'], {
      cwd: SERVER, stdio: ['ignore', out, out],
      env: {
        PATH: process.env.PATH, HOME: process.env.HOME, TZ: 'UTC', NODE_ENV: 'production', HOST: '127.0.0.1', PORT: String(port), LOG_LEVEL: 'error', APP_KEY: randomBytes(24).toString('hex'), APP_URL: w.base,
        SESSION_DRIVER: 'cookie', DB_DATABASE: join(dir, 'unused.sqlite3'), ABAAD_LARAVEL_ENV: join(dir, '.env'), ABAAD_DATA_DIR: NT_DATA, ABAAD_DB_POOL: '6', ABAAD_NODE_DATABASE: name,
        T4_SESSION_OWNER: 'shared', C10_NODE_ENDS_SESSIONS: '1', T5_PHP_UPLOAD_MAX_FILESIZE: '5M', T5_PHP_POST_MAX_SIZE: '48M',
      },
    })
    let gone; child.on('exit', (c) => { gone = c ?? 'signal' })
    for (let i = 0; ; i++) {
      if (await fetch(w.base + '/up', { signal: AbortSignal.timeout(2000) }).then((r) => r.status < 500, () => false)) break
      if (gone !== undefined || i > 300) throw new Error(`the server did not start (${gone ?? 'no answer'})\n` + readFileSync(log, 'utf8').slice(-3000))
      await sleep(200)
    }
  }

  /** What the server wrote to its log: shown when a request ends in 5xx */
  w.log = () => readFileSync(log, 'utf8').slice(-3000)

  /** Signs in and returns a person who sends requests as the screens do. `who` is the first part of the address: admin_a, cashier_b … */
  w.as = async (who) => {
    const jar = {}; let version = '1'
    const send = async (method, path, body, { headers = {}, status } = {}) => {
      const h = { Accept: 'text/html, application/xhtml+xml', 'X-Requested-With': 'XMLHttpRequest', 'X-Inertia': 'true', 'X-Inertia-Version': version, Referer: w.base + '/admin/expenses', Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...headers }
      if (jar['XSRF-TOKEN'] && method !== 'GET') h['X-XSRF-TOKEN'] ??= decodeURIComponent(jar['XSRF-TOKEN'])
      if (body !== undefined) h['Content-Type'] = 'application/json'
      const r = await fetch(w.base + path, { method, redirect: 'manual', headers: h, body: body === undefined ? undefined : JSON.stringify(body) })
      for (const c of r.headers.getSetCookie()) { const [p] = c.split(';'), i = p.indexOf('='); jar[p.slice(0, i)] = p.slice(i + 1) }
      const text = await r.text(); let json = null; try { json = JSON.parse(text) } catch {}
      // The screens carry the number of their build; the first answer tells it
      if (r.status === 409 && method === 'GET' && json?.version && json.version !== version) { version = json.version; return send(method, path, body, { headers, status }) }
      if (r.status >= 500) assert.fail(`${method} ${path} answered ${r.status}\n${text.slice(0, 600)}\n${w.log()}`)
      if (status !== undefined) assert.equal(r.status, status, `${method} ${path}: ${text.slice(0, 600)}`)
      return { status: r.status, location: r.headers.get('location'), json, text }
    }
    const me = { send, get: (p, o) => send('GET', p, undefined, o), post: (p, b = {}, o) => send('POST', p, b, o), put: (p, b, o) => send('PUT', p, b, o), patch: (p, b, o) => send('PATCH', p, b, o), del: (p, o) => send('DELETE', p, undefined, o) }
    await me.get('/login', { headers: { 'X-Inertia': undefined } })
    const r = await me.post('/login', { email: `${who}@poc.test`, password: 'test-only' }, { headers: { Referer: w.base + '/login' } })
    // A refused person is sent back to the door, "/"
    me.signedIn = r.status === 302 && !['/', '/login'].includes(new URL(r.location, w.base).pathname)
    me.answer = r
    return me
  }

  /** VAT of a shop. mode: exclusive (added to the price) or inclusive (inside it); no rate: not registered */
  w.vat = async (shop, rate, mode = 'exclusive') => {
    await w.q("delete from settings where business_id = $1 and key in ('vat_enabled', 'vat_rate', 'tax_mode')", [shop])
    for (const [k, v] of [['vat_enabled', rate ? '1' : '0'], ['vat_rate', String(rate ?? 0)], ['tax_mode', mode]]) await w.q('insert into settings (business_id, key, value, created_at, updated_at) values ($1, $2, $3, now(), now())', [shop, k, v])
  }
  /** Every feature a plan can hold, branch operations too */
  w.wholePlan = () => w.q("update plans set code = 'enterprise', capabilities = $1", [JSON.stringify(JSON.parse(readFileSync(resolve(SERVER, '../t5/data/constants.json'), 'utf8')).PLAN.KEYS)])
  /** [total, branch 1, branch 2] of a product; null: this branch has no shelf yet */
  w.shelf = async (product, [first, second] = [1, 2]) => {
    const { quantity } = await w.one('select quantity from products where id = $1', [product]), b = Object.fromEntries((await w.q('select branch_id, quantity from branch_stocks where product_id = $1', [product])).map((r) => [r.branch_id, r.quantity]))
    return [quantity, b[first] ?? null, b[second] ?? null]
  }
  /** Runs an act and gives back what it booked: [['مبيعات', { cash: '10.500', sales: '-10.000' }], …]; minus is credit */
  w.booked = async (act) => {
    const { m } = await w.one('select coalesce(max(id), 0) m from journal_entries'); await act()
    return (await w.q(`select e.source, json_object_agg(a.system_key, n) lines from journal_entries e join (select journal_entry_id, account_id, sum(debit - credit)::numeric(14,3)::text n from journal_lines group by 1, 2) l on l.journal_entry_id = e.id
      join accounts a on a.id = l.account_id where e.id > $1 group by e.id order by e.id`, [m])).map((r) => [r.source, r.lines])
  }
  /** True after every act, whatever it was. Called at the end of each file and wherever a test wants it */
  w.sound = async () => {
    assert.deepEqual(await w.q('select journal_entry_id from journal_lines group by 1 having sum(debit) <> sum(credit) or count(*) < 2'), [], 'an entry that does not balance')
    assert.deepEqual(await w.q('select e.id from journal_entries e where not exists (select 1 from journal_lines l where l.journal_entry_id = e.id)'), [], 'an entry without lines')
    assert.deepEqual(await w.q('select id from journal_lines where debit < 0 or credit < 0 or (debit > 0 and credit > 0)'), [], 'a line that is debit and credit, or negative')
    assert.deepEqual(await w.q('select l.id from journal_lines l join journal_entries e on e.id = l.journal_entry_id join accounts a on a.id = l.account_id where a.business_id <> e.business_id'), [], "an entry on another shop's account")
    assert.deepEqual(await w.q('select p.id, p.quantity, sum(b.quantity)::int shelves from products p join branch_stocks b on b.product_id = p.id group by p.id having p.quantity <> sum(b.quantity)'), [], 'the shelves do not sum to the product')
  }
  /** What a list of things in the shop looks like, whole: compared before and after to say that nothing moved */
  w.print = async (shop) => {
    const tables = await w.q("select table_name t from information_schema.columns where table_schema = 'public' and column_name = 'business_id' and table_name not in ('sessions') order by 1"), out = {}
    for (const { t } of tables) out[t] = (await w.q(`select count(*)::text || ':' || coalesce(md5(string_agg(x::text, '|' order by x::text)), '') h from "${t}" x where business_id = $1`, [shop]))[0].h
    return out
  }
  return w
}
/** Today in the shops' own time */
export const today = () => new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 10)
