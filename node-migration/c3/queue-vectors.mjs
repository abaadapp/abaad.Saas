// C3 — حمولةُ jobs: (أ) صفُّ Node = صفُّ Laravel بايتًا ببايت (بالمعرّف نفسه؛ والمشفَّرُ يُقارَن بعد الفكّ) (ج) Node يقرأ صفَّ Laravel ويعيد كتابته كما هو. و(ب) في scenarios/04-queue.mjs
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { q, db, POC } from '../t2/lib.mjs'
const { parsePayload, decrypt, encrypt } = await import(resolve(POC, 'server/app/console/laravel_queue.js')); const { serialize, unserialize, PhpFloat, PhpObject } = await import(resolve(POC, 'server/app/console/php_serialize.js'))
let bad = 0, n = 0; const ok = (name, c, info = '') => { n++; if (!c) { bad++; console.log(`FAIL  [c3-queue] ${name} ${info}`) } }
const NOW = '2026-03-01 10:00:00'
const env = (x = {}) => ({ ...process.env, C3_NOW: NOW, ...x })
const php = (cases, x) => { const r = spawnSync('php', [resolve(POC, 'c3/queue-push.php'), JSON.stringify(cases)], { env: env(x), encoding: 'utf8' }); if (r.status) throw new Error(r.stderr + r.stdout) }
const node = (cases, x) => { const r = spawnSync('node', ['--import', resolve(POC, 'server/node_modules/@poppinss/ts-exec/build/index.js'), resolve(POC, 'server/app/console/test_push.ts'), JSON.stringify(cases)], { env: env(x), encoding: 'utf8' }); if (r.status) throw new Error(r.stderr + r.stdout) }
const wipe = async () => { await q('delete from jobs'); await q(`delete from cache_locks where key like '%laravel_unique_job%'`) }
const take = async () => { const jobs = await q('select queue, attempts, reserved_at, available_at, created_at, payload from jobs order by id'); const locks = await q(`select key, expiration from cache_locks where key like '%laravel_unique_job%' order by key`); await wipe(); return { jobs, locks } }

await wipe()
const orders = []; for (let i = 0; i < 2; i++) orders.push((await q(`insert into orders (business_id, number, status, created_at, updated_at) values (1, 'C3Q-${i}', 'مكتمل', '2026-01-01', '2026-01-01') returning id`))[0].id)
await q(`insert into order_items (order_id, name, created_at, updated_at) values ($1, 'صنف', '2026-01-01', '2026-01-01')`, [orders[1]])
const inquiry = { name: 'سعيد "أبو" علي/ابن', email: 's@poc.test', business_name: 'م\\أ\n<b>', phone: '+96890000000', note: '', empty: null, n: 5, list: ['a', 1], nested: { x: true, 7: 'seven' }, '9': 'nine', emoji: '🌹\u2028' }
const cases = [
  ...[1, 7, 2147483648, 9007199254740991].flatMap((id) => [{ kind: 'archive', id }, { kind: 'purge', id }]),
  { kind: 'archive', id: 11, o: { queue: 'archives' } }, { kind: 'purge', id: 12, o: { delay: 0 } }, { kind: 'purge', id: 13, o: { delay: 90 } }, { kind: 'archive', id: 14, o: { queue: 'x', delay: 86400 } },
  { kind: 'order-mail', id: orders[0], to: 'a@poc.test' }, { kind: 'order-mail', id: orders[0], to: ['a@poc.test', 'b@poc.test'], o: { locale: 'en' } }, { kind: 'order-mail', id: orders[1], to: 'أ@poc.test', o: { locale: 'ar', relations: ['items', 'business'] } },
  { kind: 'lead-mail', id: 3, to: 'x@poc.test', inquiry: { name: 'x', email: 'x@poc.test', business_name: 'y' } }, { kind: 'lead-mail', id: 4, to: ['x@poc.test', 'y@poc.test'], inquiry, o: { locale: 'ar' } },
  { kind: 'archive', id: 7 }, // المكرَّرةُ الفريدة لا تُدرج على الجانبين
]
for (const x of [{}, { DB_QUEUE: 'low', CACHE_PREFIX: 'zz-', MAIL_MAILER: 'array' }]) {
  php(cases, x); const l = await take()
  const uuids = l.jobs.map((j) => JSON.parse(j.payload).uuid)
  node(cases, { ...x, C3_UUIDS: uuids.join(',') }); const m = await take()
  ok('row count', l.jobs.length === cases.length - 1 && m.jobs.length === l.jobs.length, `${l.jobs.length}/${m.jobs.length}`)
  ok('unique locks', JSON.stringify(l.locks) === JSON.stringify(m.locks) && l.locks.length === 12, JSON.stringify([l.locks.length, m.locks]).slice(0, 300))
  l.jobs.forEach((a, i) => {
    const b = m.jobs[i]; if (!b) return; const name = `${JSON.parse(a.payload).displayName}#${i}`
    for (const c of ['queue', 'attempts', 'reserved_at', 'available_at', 'created_at']) ok(`${name}.${c}`, a[c] === b[c], `${a[c]} ≠ ${b[c]}`)
    const open = (p) => { const o = JSON.parse(p); const c = o.data.command; if (c.startsWith('O:')) return p; o.data.command = decrypt(c); return JSON.stringify(o) }
    ok(`${name}.payload bytes`, open(a.payload) === open(b.payload), '\n   L ' + open(a.payload) + '\n   N ' + open(b.payload))
    const p = parsePayload(a.payload); ok(`${name} read`, p.uuid === uuids[i] && p.name === JSON.parse(a.payload).displayName)
    const plain = p.encrypted ? unserialize(decrypt(JSON.parse(a.payload).data.command)) : JSON.parse(a.payload).data.command
    ok(`${name} round trip`, serialize(p.command) === plain)
  })
}
const first = parsePayload((php([{ kind: 'archive', id: 77 }]), (await take()).jobs[0].payload)); ok('read fields', first.command.get('archiveId') === 77 && first.maxTries === 2 && first.backoff[0] === 120 && first.timeout === 3600 && first.uniqueKey.endsWith('archive:77') && first.createdAt === Date.parse('2026-03-01T06:00:00Z') / 1000)
await q(`delete from order_items where order_id = any($1)`, [orders]); await q(`delete from orders where id = any($1)`, [orders])

// serialize/unserialize مقابل PHP نفسه: قيمٌ عشوائيّة متداخلة
let seed = 20261223; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
const S = ['', 'a', 'عربي', '🌹', '"', "';}", '0', '-5', '007', '5.5', 'a\0b', '\n', '9223372036854775808']
const gen = (d) => { const k = Math.floor(rnd() * (d > 0 ? 8 : 6)); return k === 0 ? null : k === 1 ? rnd() < 0.5 : k === 2 ? Math.floor((rnd() - 0.5) * 1e12) : k === 3 ? { f: [0.1, 5, -0, 1e15, 1e-7, 1.5e300, 123456789.125, 1 / 3, 1e22, 100000, 1e16, 1e17, 1e-4, 1e-5, 12345678901234567, 9007199254740993][Math.floor(rnd() * 16)] } : k < 6 ? S[Math.floor(rnd() * S.length)] : k === 6 ? Array.from({ length: Math.floor(rnd() * 4) }, () => gen(d - 1)) : { m: Array.from({ length: Math.floor(rnd() * 4) }, () => [S[Math.floor(rnd() * S.length)], gen(d - 1)]) } }
const vals = Array.from({ length: 4000 }, () => gen(3))
const toTs = (v) => (v === null || typeof v !== 'object' ? v : Array.isArray(v) ? v.map(toTs) : 'f' in v ? new PhpFloat(v.f) : new Map(v.m.map(([k, x]) => [k, toTs(x)])))
const uniq = (v) => (v !== null && typeof v === 'object' && !Array.isArray(v) && 'm' in v ? { m: [...new Map(v.m.map(([k, x]) => [k, uniq(x)]))] } : Array.isArray(v) ? v.map(uniq) : v)
const code = `$d=function($v)use(&$d){if(is_array($v)){if(array_is_list($v))return array_map($d,$v);if(array_key_exists('f',$v))return (float)$v['f'];$o=[];foreach($v['m'] as [$k,$x])$o[$k]=$d($x);return $o;}return $v;};foreach(json_decode(stream_get_contents(STDIN),true) as $v)echo base64_encode(serialize($d($v))),"\\n";`
const input = vals.map(uniq); const enc = JSON.stringify(input, (k, v) => (k === 'f' ? (Object.is(v, -0) ? '-0' : String(v)) : v))
const want = spawnSync('php', ['-r', code], { input: enc, encoding: 'utf8', maxBuffer: 1e8 }).stdout.trim().split('\n').map((l) => Buffer.from(l, 'base64').toString())
input.forEach((v, i) => { const got = serialize(toTs(v)); ok('serialize#' + i, got === want[i], `\n   php ${want[i]}\n   ts  ${got}`); let back; try { back = serialize(unserialize(want[i])) } catch (e) { back = e.message } ok('unserialize#' + i, back === want[i] || /a:\d/.test(want[i]) && serialize(unserialize(back)) === back && back.length === want[i].length, `\n   ${want[i]}\n   ${back}`) })
for (const s of ['', 'i:5', 'i:x;', 'b:2;', 's:3:"ab";', 's:-1:"";', 'a:1:{i:0;}', 'a:1:{b:1;i:1;}', 'O:3:"abc":1:{}', 'N;N;', 'a:2:{i:0;N;}', 'x:1;']) { let threw = false; try { unserialize(s) } catch { threw = true } ok('rejects ' + JSON.stringify(s), threw) }
const c = encrypt('سرّ'); ok('decrypts itself', decrypt(c) === 'سرّ'); const t = JSON.parse(Buffer.from(c, 'base64')); t.value = Buffer.from('x'.repeat(16)).toString('base64'); let threw = false; try { decrypt(Buffer.from(JSON.stringify(t)).toString('base64')) } catch (e) { threw = /MAC/.test(e.message) } ok('rejects a forged value', threw)
const dec = spawnSync('php', ['-r', `require '${POC}/t4/boot.php'; echo Illuminate\\Support\\Facades\\Crypt::decryptString($argv[1]);`, c], { encoding: 'utf8' }).stdout; ok('Laravel decrypts Node', dec === 'سرّ', dec)
await db.end(); console.log(`${n} checks — C3 queue vectors: ${n - bad} passed, ${bad} failed`); process.exit(bad ? 1 : 0)
