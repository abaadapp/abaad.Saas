// C9 — طفراتُ المولَّد: كلُّ شرطٍ في متحكّمات المتجر و`WebCheckout` وما يبلغانه يُقلب، ويجب أن يتبدّل الردُّ أو جملةُ كتابةٍ في حالةٍ واحدةٍ على الأقلّ ممّا قورن بـLaravel.
// (‎--only‎ يقصرها على أصناف.) في العمليّة نفسها: ساعةٌ وعشوائيّةٌ ثابتتان، ومعاملةٌ تُتراجع، وشبكةٌ وهميّة.   node c9/mutate.mjs [--only نمطُ الملفّ] [--shards 4]
import './ts.mjs'
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { appendFileSync, cpSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { OUT, POC, id, q, world } from './world.mjs'
import { PAGES } from './front_paths.mjs'
import checkout from './scenarios_checkout.mjs'
import variants from './front_variants.mjs'
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d }
const F0 = resolve(POC, 'server/app/website/front'), FM = resolve(POC, 'server/app/website/front_mut'), only = arg('only', '.') /* كلُّ المولَّد؛ وما لا تبلغه الحالاتُ هنا يطفره mutate_all.mjs حيًّا */, shard = arg('shard', null)
/** لكلّ شظيّةٍ مخطّطٌ في القاعدة نفسِها بجداوله وتسلسلاته: معاملاتُها تقفل الصفوفَ نفسَها، والتسلسلُ لا يتراجع مع المعاملة فيُردّ بيد */
const copy = async (k) => {
  const S = `c9_mut${k}`, sql = [`drop schema if exists ${S} cascade`, `create schema ${S}`]
  for (const { t } of await q("select tablename t from pg_tables where schemaname = 'public'")) sql.push(`create table ${S}."${t}" (like public."${t}" including defaults including indexes including generated)`, `insert into ${S}."${t}" select * from public."${t}"`)
  for (const { t, c, seq } of await q("select table_name t, column_name c, substring(column_default from '''(?:public\\.)?\"?([^''\"]+)') seq from information_schema.columns where table_schema = 'public' and column_default like 'nextval%'")) sql.push(`create sequence if not exists ${S}."${seq}"`, `select setval('${S}."${seq}"', (select last_value from public."${seq}"), (select is_called from public."${seq}"))`, `alter table ${S}."${t}" alter column "${c}" set default nextval('${S}."${seq}"')`)
  await q(sql.join(';\n'))
}
if (shard === null) {
  rmSync(resolve(OUT, 'gen_live.jsonl'), { force: true }); rmSync(FM, { recursive: true, force: true }); cpSync(F0, FM, { recursive: true })
  { const f = resolve(FM, 'native/pdf.ts'), a = readFileSync(f, 'utf8'), b = a.replace(/^const render = .*$/m, "const render = async (job: Job): Promise<Buffer> => Buffer.from('%PDF-' + JSON.stringify(job))"); if (a === b) throw new Error('native/pdf.ts تبدّل'); writeFileSync(f, b) }
  const g = spawnSync('php', ['c9/gen/transpile.php', '--mutants', '--out', `${FM}/generated`], { cwd: POC, encoding: 'utf8' }); if (g.status) { console.log(g.stdout.slice(-900), g.stderr.slice(-400)); process.exit(1) }
  const n = Number(arg('shards', '4')), t0 = Date.now(), parts = []
  await world([], async () => { writeFileSync(resolve(OUT, 'ids.json'), JSON.stringify(id)); for (let k = 0; k < n; k++) await copy(k); await Promise.all(Array.from({ length: n }, async (_, k) => { const log = resolve(OUT, `shard-${k}.jsonl`); rmSync(log, { force: true })
    for (let turn = 0; ; turn++) {
      const o = await new Promise((ok) => { const p = spawn('node', ['--max-old-space-size=1500', import.meta.filename, '--shard', `${k}/${n}`, '--only', only], { cwd: POC, env: process.env }); let o = ''; p.stdout.on('data', (d) => (o += d)); p.stderr.on('data', (d) => (o += d)); p.on('close', () => ok(o)) })
      try { parts.push(JSON.parse(o.trim().split('\n').at(-1))); return } catch {}
      // طفرةٌ تدور بلا نهايةٍ وتُسقط العمليّة: لا يصل الزبونَ ردٌّ، فهي مكشوفة. تُسجَّل باسمها ويُكمَل بعدها
      const L = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map((x) => JSON.parse(x)) : [], last = L.at(-1)
      if (turn > 15 || !last?.begin) { console.log(o.slice(-1500)); parts.push({ broken: 1, hit: 0, killed: 0, alive: [], total: 0 }); return }
      console.log('  أسقطت العمليّة: ' + last.name); appendFileSync(log, JSON.stringify({ m: last.begin, dead: true, crashed: true }) + '\n')
    } })); for (let k = 0; k < n; k++) await q(`drop schema c9_mut${k} cascade`) })
  const names = Object.values(JSON.parse(readFileSync(`${FM}/generated/mutants.json`, 'utf8')))
  rmSync(FM, { recursive: true, force: true })
  const alive = parts.flatMap((p) => p.alive).sort(), sum = (k) => parts.reduce((a, p) => a + (p[k] ?? 0), 0), missed = parts.find((p) => p.missed)?.missed ?? ['؟ شظيّةُ العدّ سقطت']
  writeFileSync(resolve(OUT, 'mutants.json'), JSON.stringify({ names, alive, missed, dead: parts.flatMap((p) => p.dead ?? []).sort((a, b) => a - b), broken: sum('broken') }, null, 1))
  for (const x of alive.slice(0, Number(arg('show', '60')))) console.log('  ✗ نجت: ' + x)
  console.log(`${sum('broken') ? 'FAIL' : 'PASS'}  [c9] الطفرات — ${sum('killed')}/${sum('hit')} قُتلت · ${alive.length} نجت · ${missed.length} شرطًا في النطاق لم تبلغه حالة · ${parts[0].cases} حالة (${sum('shaky')} غيرُ ثابتة) · ${((Date.now() - t0) / 1000).toFixed(0)}ث`)
  process.exit(sum('broken') ? 1 : 0)
}
// ── الشظيّة
const [k, n] = shard.split('/').map(Number), ID = JSON.parse(readFileSync(resolve(OUT, 'ids.json'))), M = (f) => import(`${FM}/${f}.js`)
const { R } = await M('runtime/index'), core = await M('runtime/core'), { withCtx } = await M('runtime/ctx'), { Req } = await M('runtime/request'), ext = await M('runtime/ext'), fac = await M('runtime/facades'), el = await M('runtime/eloquent')
await M('generated/models'); el.observe(el.classOf('App\\Models\\Order'), el.classOf('App\\Observers\\OrderObserver'))
const { requestAll } = await import(resolve(POC, 'server/app/core/validation/normalise.js')), { fromJs } = await import(resolve(POC, 'server/app/core/validation/php.js')), { db } = await import(resolve(POC, 'server/app/t4/env.js'))
const LIST = JSON.parse(readFileSync(`${FM}/generated/mutants.json`)), scope = new RegExp(only)
const inScope = Object.entries(LIST).filter(([, w]) => scope.test(w)).map(([i]) => Number(i))
const OWNER = Object.fromEntries((await db.query("select distinct on (business_id) * from users where role = 'admin' and business_id in (2, 5) and deleted_at is null order by business_id, id")).rows.map((u) => [u.business_id, { ...u, id: Number(u.id), business_id: Number(u.business_id) }]))
let rules = []; globalThis.fetch = async (url) => { const r = rules.find((x) => String(url).includes(x.url)); if (r?.down) throw new Error('fetch failed'); const b = JSON.stringify(r?.json ?? {}); return new Response(b, { status: r?.status ?? 418 }) }
const NOW = Math.floor((Date.now() + 4 * 3600e3) / 1000) * 1000, client = await db.connect()
// دفترُ C3 يقرأ ساعته هو: تُجمَّد معها
;(await import('../server/app/console/clock.js')).freeze(new Date(NOW).toISOString().slice(0, 19))
await client.query(`set search_path = c9_mut${k}`)
const SEQ = (await client.query(`select sequencename s, last_value v from pg_sequences where schemaname = 'c9_mut${k}'`)).rows, RESET = 'select ' + SEQ.map((x) => `setval('c9_mut${k}."${x.s}"', ${x.v ?? 1}, ${x.v !== null})`).join(', ')
async function once(c, mut) {
  var writes = []; let rnd = 0; fac.setRandom((len) => String(++rnd).padStart(len, 'r')); rules = c.stub ?? []
  const spy = { query: async (q, v) => { const t = q.text ?? q; const r = await client.query(q, v); if (/^\s*(insert|update|delete)/i.test(t)) writes.push([t, (q.values ?? v ?? []).map((x) => (x instanceof Date ? '' : x))]); return r } }
  await client.query('begin')
  try {
    for (const s of [c.before ?? []].flat()) await client.query(s)
    core.setMut(mut); core.hits.clear()
    const body = c.body == null ? null : requestAll({ method: 'POST', json: true, body: fromJs(c.body) }), q = new URLSearchParams(c.query ?? '')
    const req = new Req(ext.fromC1(requestAll({ method: 'GET', query: fromJs(Object.fromEntries(q)) })), c.cookies ?? {}, c.path, '127.0.0.1', {}, null, { host: c.host ?? '127.0.0.1:8000', accept: 'text/html' })
    req.http = { request: { method: () => (body ? 'POST' : 'GET'), raw: () => '' } }; if (body) req.body_ = ext.fromC1(body)
    const x = { db: spy, tx: true, locale: 'ar', now: NOW, request: req, baseUrl: (c.https ? 'https://' : 'http://') + (c.host ?? '127.0.0.1:8000'), user: c.user ? el.classOf('App\\Models\\User').hydrate(OWNER[c.user]) : null, wrote: new Set(), after: [], session: new Map([['_token', 't']]) }
    let out
    const work = withCtx(x, async () => {
      let r = await new (el.classOf(c.cls ?? 'App\\Http\\Controllers\\Store\\StorefrontController'))()[c.m](...(c.preview ? [req] : body ? [req, c.slug] : [c.slug, ...(c.p === null ? [] : [c.p])]))
      if (r instanceof fac.View) r = new fac.Response(r)
      const b = r.body instanceof fac.View ? await r.body.render() : r.body
      for (const f of x.after.splice(0)) await f()
      if (c.fulfil) { // المالُ يصل ثمّ يُكتب الطلب، في طلبٍ جديد (الذاكرةُ الساكنة لا تعبر)
        for (const q of c.sqls) await client.query(q)
        const P = el.classOf('App\\Support\\Store\\PaidIntents')
        const got = await withCtx({ ...x, memo: new Map(), console: true, locale: 'en' }, async () => { const o = []; for (const [, i] of R.each(await R.call(R.call(P.retryable(), 'orderBy', ['id']), 'get', []))) o.push((await P.fulfil(i)) ? 1 : 0); return o })
        return [r.status, got, (await client.query('select error, status, refund_status, refund_error, refunded_at is null r, order_id from store_payment_intents order by id')).rows]
      }
      return [r.status, [...r.headers.h], r.cookies ?? [], String(b)]
    })
    const stop = new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 8000).unref())
    try { out = await Promise.race([work, stop]) } catch (e) { out = ['throws', e.kind ?? e.name, e.status ?? '', e.message.slice(0, 120)] }
    const noise = (s) => s.replace(/"uuid":"[^"]*"|"createdAt":\d+/g, '')
    return createHash('sha1').update(noise(JSON.stringify([out, writes.map(([t, v]) => [t, /insert into jobs/.test(t) ? v.map((y) => (typeof y === 'number' ? 0 : y)) : v])]))).digest('hex')
  } finally { core.setMut(-1); await client.query('rollback'); if (writes.length || c.before?.length) await client.query(RESET) /* وما أدخلته تهيئةُ الحالة يدفع التسلسلَ أيضًا */ }
}
// ── الحالات: ما قورن بـLaravel نفسُه
process.env.STOREFRONT_CUSTOM_DOMAINS = 'true'
const cases = [], M_OF = { quote: 'quote', checkout: 'place' }
const publish = (v) => [...(v.sql ? v.sql.split(/;\s*/) : []), ...Object.entries(v.post ?? {}).flatMap(([key, val]) => [`delete from settings where business_id = 5 and key = '${key}'`, `insert into settings (business_id, key, value) values (5, '${key}', '${String(val === true ? '1' : val === false ? '0' : (val ?? '')).replace(/'/g, "''")}')`])]
for (const d of checkout(ID)) for (const s of d.steps) { if (!s.path || typeof s.body === 'function' || s.parallel || s.multipart || s.form || s.csrf === false) continue; const [, , slug, what] = s.path.split('?')[0].split('/'); if (M_OF[what]) cases.push({ m: M_OF[what], slug, path: s.path.split('?')[0], query: s.path.split('?')[1], body: s.body ?? {}, before: d.before, stub: d.stub, sqls: d.steps.filter((x) => x.sql).map((x) => x.sql), fulfil: d.steps.some((x) => x.run) }) }
for (const v of variants(ID).filter((x) => !x.host || x.host.endsWith('abaadapp.om'))) for (const p of v.host ? ['/', '/checkout', '/shop', ...(v.more ?? [])] : [...PAGES(ID), ...(v.more ?? [])]) for (const lang of ['', 'lang=en']) { const [path, qs] = p.split('?'); cases.push({ m: 'show', slug: v.host ? v.host.split('.')[0] : 'ribbon', p: path === '/' ? null : path.slice(1), path: '/s/ribbon' + path, query: [qs, lang].filter(Boolean).join('&'), before: publish(v) }) }
for (const v of variants(ID).filter((x) => x.host && !x.host.endsWith('abaadapp.om'))) for (const p of [null, 'shop', 'cart', 'checkout', 'terms', 'privacy-policy', 'p/' + ID.s_p0, 'zzz']) cases.push({ m: 'byHost', slug: v.host, host: v.host, p, path: '/' + (p ?? ''), query: '', before: publish(v) })
for (const v of variants(ID).filter((x) => x.host === 'ribbon-flowers.example.org')) for (const [m, body] of [['quoteByHost', { items: [{ id: ID.s_p1, qty: 2 }] }], ['placeByHost', { items: [{ id: ID.s_p1, qty: 1 }], name: 'Sara Ali', phone: '91112233', fulfil: 'pickup', date: new Date(Date.now() + 86400e3).toISOString().slice(0, 10), pay: 'cod' }]]) cases.push({ m, slug: v.host, host: v.host, path: '/', body, before: publish(v) })
for (const [who, qs, body] of [[5, '', null], [5, 'page=shop&lang=en', null], [5, 'page=page&slug=story', null], [5, 'page=page&slug=../x', null], [5, '', { draft: { store_headline: 'ع', store_hero_title: 'بطل', evil: 'x' } }], [5, '', { draft: '{"store_block_on":"1","store_block_title":"ب"}' }], [5, '', { draft: 'x' }], [5, '', { draft: { store_block_on: true, store_block_title: 'ب', store_block_text: 'ن', store_show_prices: false } }], [2, '', { draft: { store_headline: 'ع' } }], [2, '', null], [5, 'page=shop&c=roses', { draft: { store_collections: '[]' } }]]) cases.push({ m: 'preview', user: who, path: '/admin/store/preview', query: qs, body, preview: true })
// بـhttps على مضيفها: جسرُ السلّة القديمة لا يُطبع إلّا هناك
for (const [sql, h] of [[[], 'ribbon'], ["update businesses set site_slug = 'ribbon-x' where id = 5", 'ribbon'], ["update businesses set storefront_theme = 'ribbon', site_slug = 'shop-b' where id = 2; insert into settings (business_id, key, value) values (2, 'store_on', '1') on conflict do nothing", 'shop-b']]) for (const p of [null, 'cart']) cases.push({ m: 'show', slug: h, host: h + '.abaadapp.om', https: true, p, path: '/' + (p ?? ''), query: '', before: sql })
for (const p of ['web-5-seedpending', 'web-5-seedpaid', 'web-5-seedfailed', 'web-5-seeddone']) cases.push({ m: 'show', slug: 'ribbon', p: 'paying/' + p, path: '/s/ribbon/paying/' + p, query: '' })
for (const slug of ['shop-a', 'shop-b', 'none']) for (const p of [null, 'shop', 'about', 'terms', 'a/b']) cases.push({ m: 'show', slug, p, path: `/s/${slug}`, query: '' })
for (const p of ['done/' + ID.s_order, 'p/999999', 'p/' + ID.s_p5, 'page/x', 'cart/x', 'paying/x', 'receipt/1', 'nope']) cases.push({ m: 'show', slug: 'ribbon', p, path: '/s/ribbon/' + p, query: 't=x' })
// الإيصال: الورقةُ كما تُعطى للمحرّك (نصُّها ومقاسُها) لا بعد رسمها
for (const c of (await import('./receipts.mjs')).RECEIPTS(ID)) cases.push({ m: 'show', slug: 'ribbon', p: 'receipt/' + ID.s_order, path: '/s/ribbon/receipt/' + ID.s_order, query: 't=' + ID.s_token + (c.lang ? '&lang=' + c.lang : ''), before: c.before, cookies: c.cookie ? { pos_device: c.cookie } : {} })
for (const v of variants(ID).filter((x) => x.host && !x.host.endsWith('abaadapp.om'))) for (const m of ['byHost', 'byHostPart']) cases.push({ cls: 'App\\Http\\Controllers\\Store\\SitemapController', m, slug: v.host, host: v.host, p: m === 'byHost' ? null : '1', path: '/sitemap.xml', query: '', before: publish(v) })
const base = [], hit = new Map()
for (let i = 0; i < cases.length; i++) { base[i] = await once(cases[i], -1); for (const m of core.hits) (hit.get(m) ?? hit.set(m, []).get(m)).push(i) }
// حالةٌ لا يثبت توقيعُها مرّتين لا تقتل طفرةً
const shaky = new Set(); for (let i = 0; i < cases.length; i++) if (i % n === k || cases[i].m !== 'show') if ((await once(cases[i], -1)) !== base[i]) shaky.add(i)
if (shaky.size) console.error(`غيرُ ثابتة: ${[...shaky].slice(0, 5).map((i) => JSON.stringify(cases[i]).slice(0, 200)).join('\\n')} … ${shaky.size}`)
const mine = inScope.filter((m) => hit.has(m)).filter((_, i) => i % n === k), alive = [], gone = []; let killed = 0
const LOG = resolve(OUT, `shard-${k}.jsonl`), past = new Map((existsSync(LOG) ? readFileSync(LOG, 'utf8').trim().split('\n').filter(Boolean) : []).map((x) => JSON.parse(x)).filter((x) => x.m !== undefined).map((x) => [x.m, x]))
for (const m of mine) {
  if (past.has(m)) { const x = past.get(m); if (x.dead) { killed++; gone.push(m) } else alive.push(x.name); continue }
  appendFileSync(LOG, JSON.stringify({ begin: m, name: LIST[m] }) + '\n')
  const xs = hit.get(m).filter((i) => !shaky.has(i)), step = Math.max(1, Math.floor(xs.length / 60)); let dead = false
  // عيّنةٌ أوّلًا، ثمّ كلُّ ما بقي قبل أن يُقال «نجت»
  for (const rest of [false, true]) for (let j = 0; j < xs.length && !dead; j++) if ((j % step === 0) !== rest) dead = (await once(cases[xs[j]], m)) !== base[xs[j]] && (await once(cases[xs[j]], -1)) === base[xs[j]] /* ولا يُحسب قتلًا ما تبدّل ردُّه من نفسه */
  if (dead) { killed++; gone.push(m) } else alive.push(`${LIST[m]} #${m} (${xs.length})`)
  appendFileSync(LOG, JSON.stringify({ m, dead, name: `${LIST[m]} #${m} (${xs.length})` }) + '\n')
}
console.log(JSON.stringify({ hit: mine.length, killed, dead: gone, alive, cases: cases.length, shaky: shaky.size, missed: k === 0 ? inScope.filter((m) => !hit.has(m)).map((m) => LIST[m]) : undefined }))
process.exit(0)
