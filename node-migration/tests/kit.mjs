// What a test file needs: a database and a server of its own, people who sign in, and the books to read afterwards.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createCipheriv, createHmac, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer as createHttp } from 'node:http'
import { createServer } from 'node:net'
import { join, resolve } from 'node:path'
import { after } from 'node:test'

const SERVER = resolve(import.meta.dirname, '../server')
/** A browser that draws the papers, or nothing: then the server answers 503 to a PDF, and the test of papers says so */
export const chromium = () => [process.env.ABAAD_PDF_CHROMIUM, '/opt/pw-browsers/headless_shell_as_downloaded/chrome-headless-shell', '/usr/bin/chromium-headless-shell', '/usr/bin/chromium', '/usr/bin/google-chrome'].find((p) => p && existsSync(p)) ?? ''
export const freePort = () => new Promise((ok, no) => { const s = createServer(); s.on('error', no); s.listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)) }) })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/**
 * Opens the world for one test file. Awaited at the top of the file, before anything else:
 *   const w = await world()
 * One connection to the database: a request that asks for a second while it holds the first waits for itself, and fails
 * here. A file that lets many come at one moment asks for as many as the live server has: { connections: 5 }
 * `settings`: lines of the server's own env file that the example does not hold, such as a launch switch
 */
export async function world({ connections = 1, settings = {}, now = '' } = {}) {
  const w = {}
  let pool, child, log, stand, appKey, env, folder
  // The world outside: rules answer, calls are kept. A host nobody expected is answered 418 and stays in `calls`
  w.outside = { rules: [], calls: [] }
  after(async () => { if (child?.exitCode === null) child.kill('SIGKILL'); stand?.closeAllConnections(); stand?.close(); await pool?.end() })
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
    /** Someone else's hand on a row, until it is let go */
    w.hold = async (sql, p = []) => { const c = await pool.connect(); await c.query('begin'); await c.query(sql, p); return { free: async () => { await c.query('rollback'); c.release() } } }
    w.one = async (sql, p = []) => { const r = await w.q(sql, p); assert.equal(r.length, 1, `one row expected, ${r.length} found: ${sql}`); return r[0] }

    stand = createHttp(async (req, res) => {
      const parts = []; for await (const c of req) parts.push(c)
      const text = Buffer.concat(parts).toString(), url = req.url.slice(1); let body = text; try { body = JSON.parse(text) } catch {}
      w.outside.calls.push({ method: req.method, url, body, auth: req.headers.authorization })
      const rule = w.outside.rules.find((r) => url.includes(r.url)), { status = 200, json = {}, down } = typeof rule?.answer === 'function' ? await rule.answer({ url, body }) : (rule?.answer ?? { status: 418 })
      if (down) return req.socket.destroy()
      res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(json))
    })
    await new Promise((ok) => stand.listen(0, '127.0.0.1', ok))
    appKey = randomBytes(32)
    const port = await freePort(), dir = join(NT_TMP, name); mkdirSync(dir); folder = dir
    w.base = `http://127.0.0.1:${port}`
    const set = { APP_KEY: 'base64:' + appKey.toString('base64'), APP_URL: w.base, DB_PORT: NT_PGPORT, DB_DATABASE: name, DB_USERNAME: 'abaad_test', DB_PASSWORD: 'x', BCRYPT_ROUNDS: '4', META_WHATSAPP_APP_ID: '1001', META_WHATSAPP_APP_SECRET: 'meta-secret', META_WHATSAPP_VERIFY_TOKEN: 'meta-verify', META_GRAPH_URL: `http://127.0.0.1:${stand.address().port}/graph.facebook.com`, INSTAGRAM_UNIFIED_GRAPH_URL: `http://127.0.0.1:${stand.address().port}/graph.facebook.com` }
    writeFileSync(join(dir, '.env'), readFileSync(join(NT_TMP, 'env.example'), 'utf8').split('\n').map((l) => { const k = l.split('=')[0]; return k in set ? `${k}=${set[k]}` : l }).concat(Object.entries(settings).map(([k, v]) => `${k}=${v}`)).join('\n'))
    log = join(dir, 'server.log'); const out = openSync(log, 'a')
    env = {
      PATH: process.env.PATH, HOME: process.env.HOME, TZ: 'UTC', NODE_ENV: 'production', HOST: '127.0.0.1', PORT: String(port), LOG_LEVEL: 'error', APP_KEY: randomBytes(24).toString('hex'), APP_URL: w.base,
      SESSION_DRIVER: 'cookie', DB_DATABASE: join(dir, 'unused.sqlite3'), ABAAD_LARAVEL_ENV: join(dir, '.env'), ABAAD_DATA_DIR: NT_DATA, ABAAD_DB_POOL: String(connections), ABAAD_NODE_DATABASE: name,
      NT_NOW: now, NT_OUTSIDE: `http://127.0.0.1:${stand.address().port}`, ABAAD_PAYMOB_BASE: 'https://oman.paymob.com',
      ABAAD_PDF_CHROMIUM: chromium(), ABAAD_PDF_NO_SANDBOX: '1',
      T4_SESSION_OWNER: 'shared', C10_NODE_ENDS_SESSIONS: '1', T5_PHP_UPLOAD_MAX_FILESIZE: '5M', T5_PHP_POST_MAX_SIZE: '48M',
    }
    child = spawn(process.execPath, ['--import=@poppinss/ts-exec', '--import=' + join(import.meta.dirname, 'outside.mjs'), 'bin/server.ts'], {
      cwd: SERVER, stdio: ['ignore', out, out],
      env,
    })
    // What the server put aside for later is done by its worker, as on the live machine, until nothing is left
    w.worker = async () => {
      const near = `http://127.0.0.1:${stand.address().port}/`, meta = { META_GRAPH_URL: near + 'graph.facebook.com', INSTAGRAM_UNIFIED_GRAPH_URL: near + 'graph.facebook.com', MAIL_MAILER: 'log' }
      const hand = spawn(process.execPath, ['ace', 'node:worker'], { cwd: SERVER, stdio: ['ignore', out, out], env: { ...env, ...meta, ABAAD_NODE_WORKER: 'alone' } })
      let over; hand.on('exit', (c) => { over = c ?? 'signal' })
      try { for (let i = 0; (await w.one('select count(*) n from jobs')).n > 0; i++) { if (over !== undefined || i > 150) assert.fail(`the worker left work undone (${over ?? 'too slow'})\n${w.log()}`); await sleep(200) } } finally { hand.kill('SIGKILL') }
      assert.deepEqual(await w.q('select exception from failed_jobs'), [])
    }
    let gone; child.on('exit', (c) => { gone = c ?? 'signal' })
    /** A clean stop, as the service manager asks for it; gives back the exit code */
    w.stop = () => new Promise((ok) => { if (gone !== undefined) return ok(gone); child.once('exit', ok); child.kill('SIGTERM') })
    for (let i = 0; ; i++) {
      if (await fetch(w.base + '/up', { signal: AbortSignal.timeout(2000) }).then((r) => r.status < 500, () => false)) break
      if (gone !== undefined || i > 300) throw new Error(`the server did not start (${gone ?? 'no answer'})\n` + readFileSync(log, 'utf8').slice(-3000))
      await sleep(200)
    }
  }

  /** A line of the server's env file, changed while it runs: a launch switch closed and opened again */
  w.switch = (key, value) => { const f = join(folder, '.env'); writeFileSync(f, readFileSync(f, 'utf8').split('\n').filter((l) => !l.startsWith(key + '=')).concat(value ? `${key}=${value}` : []).join('\n')) }

  /** What the server wrote to its log: shown when a request ends in 5xx */
  w.log = () => readFileSync(log, 'utf8').slice(-3000)

  /** A secret as the application keeps it in the database (Laravel's encrypter) */
  w.sealed = (text) => {
    const iv = randomBytes(16), c = createCipheriv('aes-256-cbc', appKey, iv), value = c.update(text, 'utf8', 'base64') + c.final('base64'), i = iv.toString('base64')
    return Buffer.from(JSON.stringify({ iv: i, value, mac: createHmac('sha256', appKey).update(i + value).digest('hex'), tag: '' })).toString('base64')
  }
  /** What Paymob sends when a card was used, signed with the shop's own key. `more` changes the transaction */
  w.paymob = async (key, more = {}) => {
    const obj = { id: 9001, amount_cents: 0, currency: 'OMR', created_at: '2026-12-23T10:00:00.000000', error_occured: false, has_parent_transaction: false, integration_id: 4569876, is_3d_secure: true, is_auth: false, is_capture: false, is_refunded: false, is_standalone_payment: true, is_voided: false, owner: 5, pending: false, success: true, source_data: { pan: '2346', type: 'card', sub_type: 'MasterCard' }, ...more }
    // The fields and their order are Paymob's
    const signed = ['amount_cents', 'created_at', 'currency', 'error_occured', 'has_parent_transaction', 'id', 'integration_id', 'is_3d_secure', 'is_auth', 'is_capture', 'is_refunded', 'is_standalone_payment', 'is_voided', 'order.id', 'owner', 'pending', 'source_data.pan', 'source_data.sub_type', 'source_data.type', 'success']
      .map((f) => String(f.split('.').reduce((v, k) => v?.[k], obj) ?? '')).join('')
    const r = await fetch(`${w.base}/webhooks/paymob?hmac=${createHmac('sha512', key).update(signed).digest('hex')}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ type: 'TRANSACTION', obj }) })
    if (r.status >= 500) assert.fail(`the notice was answered ${r.status}\n${w.log()}`)
    return r.status
  }
  /** Limits of requests per minute count by address, and every visitor here has the same one */
  w.calm = () => w.q('delete from cache')
  /** A visitor without an account, with the cookies of their own browser */
  w.visitor = () => {
    const jar = {}
    return async (path, body, { headers = {} } = {}) => {
      const r = await fetch(w.base + path, { method: body === undefined ? 'GET' : 'POST', redirect: 'manual', body: body === undefined ? undefined : JSON.stringify(body), headers: { Cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...(body === undefined ? {} : { Accept: 'application/json', 'Content-Type': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(jar['XSRF-TOKEN'] ?? '') }), ...headers } })
      for (const c of r.headers.getSetCookie()) { const [p] = c.split(';'), i = p.indexOf('='); jar[p.slice(0, i)] = p.slice(i + 1) }
      const text = await r.text(); let json = null; try { json = JSON.parse(text) } catch {}
      if (r.status >= 500) assert.fail(`${path} answered ${r.status}\n${text.slice(0, 400)}\n${w.log()}`)
      return { status: r.status, location: r.headers.get('location'), json, text }
    }
  }

  /** Runs one of the console's own files as a process, at an hour of the test's choosing, and gives back what it said and mailed */
  const console_ = (file, args, now, more = {}) => new Promise((done) => {
    const box = join(folder, 'mail-' + randomBytes(4).toString('hex')); writeFileSync(box, '')
    const p = spawn(process.execPath, ['--import=@poppinss/ts-exec', '--import=' + join(import.meta.dirname, 'outside.mjs'), 'app/console/' + file, ...args], { cwd: SERVER, env: { ...env, C3_NOW: now, C3_MAIL: box, ...more } })
    let out = ''; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d })
    p.on('exit', (code) => done({ code, out, mail: readFileSync(box, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) }))
  })
  /** A scheduled command by its name: w.command('2026-03-01 00:10:00', 'subscriptions:expire'). The hour is the shops' own */
  w.command = (now, ...args) => console_('test_entry.ts', args, now)
  /** A hand that stays and runs one command after another, each at its hour: for a file that passes through many minutes */
  w.hand = () => {
    const p = spawn(process.execPath, ['--import=@poppinss/ts-exec', '--import=' + join(import.meta.dirname, 'outside.mjs'), 'app/console/test_hand.ts'], { cwd: SERVER, env }); after(() => p.kill('SIGKILL')); p.unref(); let text = '', wake = null, gone = false
    p.stdout.on('data', (d) => { text += d; const m = /\n@@(.*)\n/.exec(text); if (m) { text = text.slice(m.index + m[0].length); wake?.(JSON.parse(m[1])) } }); let said = ''; p.stderr.on('data', (d) => { said += d }); p.on('exit', () => { gone = true; wake?.({ code: 1, out: said }) })
    return (now, ...args) => new Promise((done) => { if (gone) return done({ code: 1, out: said }); wake = (r) => done({ ...r, out: r.out + said }); said = ''; p.stdin.write(JSON.stringify({ now, args }) + '\n') })
  }
  /** The minutes of the schedule itself, one after another: what is due runs, what is not does not */
  w.minutes = (...at) => console_('test_day.ts', [JSON.stringify(at)], at[0])
  /** What the worker of the server would own with these settings, and what it would make up for when it starts at that hour */
  w.owned = async (now, more = {}, minutes = 15) => JSON.parse((await console_('test_owned.ts', [now, String(minutes)], now, more)).out.trim().split('\n').at(-1))
  /** Works the queue until it is empty; at most `most` jobs. Gives back the mail that went out */
  w.queue = async (now, most = 20) => {
    const mail = []
    for (let i = 0; i < most && (await w.one("select count(*) n from jobs where reserved_at is null and available_at <= extract(epoch from ($1::timestamp - interval '4 hours'))", [now])).n; i++) { const r = await console_('test_worker.ts', [], now); if (r.code) assert.fail(r.out); mail.push(...r.mail) }
    return mail
  }
  /** A service as it runs on the server (node:worker, node:schedule), until `enough` says so */
  w.service = async (name, more, enough, seconds = 25) => {
    const p = spawn(process.execPath, ['--import=' + join(import.meta.dirname, 'outside.mjs'), 'ace.js', name], { cwd: SERVER, env: { ...env, ...more } }); let out = '', gone = false; for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { out += d })
    const end = new Promise((r) => p.on('exit', (c) => { gone = true; r(c) })); for (let i = 0; i < seconds * 4 && !gone && !(await enough()); i++) await sleep(250)
    if (!gone) p.kill('SIGTERM'); const t = setTimeout(() => p.kill('SIGKILL'), 8000), code = await end; clearTimeout(t); return { code, out }
  }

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
      if (r.status >= 500 && r.status !== status) assert.fail(`${method} ${path} answered ${r.status}\n${text.slice(0, 600)}\n${w.log()}`)
      if (status !== undefined) assert.equal(r.status, status, `${method} ${path}: ${text.slice(0, 600)}`)
      return { status: r.status, location: r.headers.get('location'), json, text }
    }
    const me = { send, cookie: () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), get: (p, o) => send('GET', p, undefined, o), post: (p, b = {}, o) => send('POST', p, b, o), put: (p, b, o) => send('PUT', p, b, o), patch: (p, b, o) => send('PATCH', p, b, o), del: (p, o) => send('DELETE', p, undefined, o) }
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
  /** The platform as it sells to who signs up: a small Basic plan, the till an add-on on it, and the integrations each a service of its own */
  w.sells = async () => {
    const setting = async (k, v) => { await w.q('delete from settings where business_id is null and key = $1', [k]); if (v !== null) await w.q('insert into settings (business_id, key, value) values (null, $1, $2)', [k, v]) }
    const BASIC = (await w.one("insert into plans (name, monthly_price, yearly_price, max_branches, max_employees, max_products, capabilities, code, sector_id, created_at, updated_at) values ('الباقة الأساسية', 10, 100, 1, 3, 100, '[\"website\"]', 'basic', 1, now(), now()) returning id")).id
    await w.q("insert into plan_policy_prices (plan_id, policy, monthly_price, yearly_price, created_at, updated_at) values ($1, 'addons_v1', 10, 100, now(), now())", [BASIC])
    const SOLD = { pos: 'addon', website: 'addon', marketing_tools: 'addon', loyalty: 'addon', whatsapp: 'addon', gift_orders: 'addon', branches: 'addon', whatsapp_business_app: 'integration', whatsapp_api: 'integration', instagram: 'integration' }
    for (const [c, kind] of Object.entries(SOLD)) {
      const { id } = await w.one("insert into subscription_addons (code, name, capability, pricing, unit, monthly_price, yearly_price, kind, created_at, updated_at) values ($1, $1, $1, $2, $3, 5, 50, $4, now(), now()) returning id", [c, kind === 'addon' ? 'paid' : 'quote', c === 'branches' ? 'branch' : 'store', kind])
      await w.q("insert into subscription_addon_plans (subscription_addon_id, plan_id, mode, created_at, updated_at) values ($1, $2, $3, now(), now())", [id, BASIC, c === 'website' ? 'included' : 'eligible'])
    }
    for (const [k, v] of Object.entries({ new_merchant_addon_pricing_enabled: '1', whatsapp_enabled: '1', whatsapp_campaigns: 'all', channel_automations: 'all', instagram_automations: 'all', instagram_link: 'all', instagram_config_id: '555' })) await setting(k, v)
    return { setting, BASIC }
  }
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
