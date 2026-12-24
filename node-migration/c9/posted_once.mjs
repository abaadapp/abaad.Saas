// C9 — بيعةُ الموقع في الدفتر مرّةً واحدة ولو رحّلتها أيدٍ معًا (‎ASaleIsPostedOnceWhateverPostsItAtOnceTest‎ في Laravel، #472): وصلاتٌ مستقلّة، وكلُّ قيدٍ يُبطَّأ
// داخل معاملته فيتّسع ما بين السؤال والالتزام: بلا القفل قبل السؤال يسقط في كلّ تشغيلٍ لا مصادفةً.   node c9/posted_once.mjs
import './ts.mjs'
import { spawn } from 'node:child_process'
import { raw } from './front.mjs'
import { id, L, POC, q, stub, world } from './world.mjs'
const F = '../server/app/website/front'; await import(`${F}/runtime/index.js`)
const { withCtx } = await import(`${F}/runtime/ctx.js`), { classOf } = await import(`${F}/runtime/eloquent.js`), { Req } = await import(`${F}/runtime/request.js`), { boot } = await import(`${F}/serve.js`), { db, laravelBase } = await import('../server/app/t4/env.js')
await import(`${F}/generated/models.js`); boot()
const { Books } = await import(`${F}/native/books.js`)
const say = (ok, name, x) => { if (!ok) failed++; n++; console.log(`${ok ? '  ✓' : '  ✗'} ${name}${ok ? '' : '  ' + JSON.stringify(x)}`) }
let failed = 0, n = 0
const run = (cmd, args) => new Promise((ok) => { const p = spawn(cmd, args, { cwd: POC }); let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', (code) => ok({ code, out })) })
const node = (order) => withCtx({ db, locale: 'ar', user: null, request: new Req(), baseUrl: laravelBase, wrote: new Set(), after: [], session: new Map() }, async () => Books.recordSale(await classOf('App\\Models\\Order').query().find(order))).then(() => ({ code: 0, out: '' }), (e) => ({ code: 1, out: String(e?.stack ?? e) }))
const php = (order) => run('php', ['-r', `require 'laravel-ref/vendor/autoload.php'; $app = require 'laravel-ref/bootstrap/app.php'; $app->make(Illuminate\\Contracts\\Console\\Kernel::class)->bootstrap(); app()->setLocale('ar'); App\\Support\\Books::recordSale(App\\Models\\Order::find(${order}));`])
const nightly = () => run('php', ['laravel-ref/artisan', 'finance:post-missing-sales', '--business=5'])
const checkout = async (body) => {
  const first = await raw(L, { path: '/', host: 'ribbon.abaadapp.om' }), c = Object.fromEntries(first.headers['set-cookie'].map((x) => x.split(';')[0].split(/=(.*)/s)))
  const r = await raw(L, { path: '/checkout', host: 'ribbon.abaadapp.om', method: 'POST', body: JSON.stringify({ items: [{ id: id.s_p1, qty: 2 }], name: 'Sara Ali', phone: '91112233', fulfil: 'delivery', area: 'الخوير', address: 'Street 5, house 9', date: new Date(Date.now() + 28 * 3600e3).toISOString().slice(0, 10), pay: 'cod', ...body }), headers: { 'Content-Type': 'application/json', Accept: 'application/json', Cookie: Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), 'X-XSRF-TOKEN': decodeURIComponent(c['XSRF-TOKEN']) } })
  if (r.status !== 200) throw new Error(`checkout ${r.status} ${r.body.toString().slice(0, 300)}`)
}
const TYPE = 'App\\Models\\Order'
/** ما كُتب للطلب: كلُّ قيدٍ بمصدره وأطرافه */
const book = async (order) => (await q('select e.source, e.description, e.posted, json_agg(json_build_array(a.system_key, l.debit, l.credit) order by l.id) as lines from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id where e.sourceable_type = $1 and e.sourceable_id = $2 group by e.id order by e.id', [TYPE, order])).map((r) => JSON.stringify(r))
const wipe = (order) => q('delete from journal_entries where sourceable_type = $1 and sourceable_id = $2', [TYPE, order])
await world([], async () => {
  await q("create or replace function c9_slow() returns trigger language plpgsql as $$ begin perform pg_sleep(0.15); return new; end $$"); await q('create trigger c9_slow before insert on journal_entries for each row execute function c9_slow()')
  try {
    for (const k of ['vat_enabled=1', 'vat_rate=5', 'tax_mode=exclusive']) { const [a, b] = k.split('='); await q('delete from settings where business_id = 5 and key = $1', [a]); await q('insert into settings (business_id, key, value) values (5, $1, $2)', [a, b]) }
    await checkout({}); const [{ id: order }] = await q('select max(id) id from orders where business_id = 5')
    const right = await book(order); say(right.length === 2, 'الضابط: للطلب قيدُ إيرادٍ وقيدُ تكلفة', right)
    const same = async (name, hands) => { await wipe(order); const out = await Promise.all(hands.map((f) => f(order))), got = await book(order); say(out.every((o) => o.code === 0) && JSON.stringify(got) === JSON.stringify(right), name, { كُتب: got.length, سقط: out.filter((o) => o.code).map((o) => o.out.slice(0, 400)), got, right }) }
    await same('يدٌ واحدة من Node: القيدان كما كتبهما Laravel', [node])
    await same('وصلتان من Node معًا: مرّةً واحدة', [node, node])
    await same('أربعُ وصلاتٍ من Node معًا', [node, node, node, node])
    await same('Node وLaravel معًا على الطلب نفسه', [node, php])
    await same('Node وأمرُ الليل في Laravel معًا', [node, nightly, node])
    // المدفوعُ قبل طلبه: أمران معًا على نيّةٍ واحدة — طلبٌ واحد، وقيداه، وحركةُ مخزونه
    await q('update payment_gateways set active = true where business_id = 5'); await stub([{ url: '/v1/intention/', status: 201, json: { client_secret: 'cs_1', intention_order_id: 777 } }])
    await checkout({ pay: 'card' }); await q("update store_payment_intents set status = 'paid', paid_at = now() at time zone 'Asia/Muscat', provider_transaction_id = '5551' where reference !~ 'seed' and order_id is null")
    const shelf = async () => Number((await q('select quantity from products where id = $1', [id.s_p1]))[0].quantity), had = await shelf(), was = (await q('select max(id) id from orders'))[0].id, fulfil = () => run('node', ['c9/fulfil.mjs']), fulfilL = () => run('php', ['laravel-ref/artisan', 'store:fulfil-paid-intents'])
    const out = await Promise.all([fulfil(), fulfil(), fulfilL()]), made = await q('select id from orders where id > $1', [was]), b = made[0] ? await book(made[0].id) : []
    say(out.every((o) => o.code === 0) && made.length === 1 && b.length === 2 && had - (await shelf()) === 2, 'نيّةٌ مدفوعةٌ يكتبها أمران من Node وأمرُ Laravel معًا: طلبٌ واحد وقيداه، والرفُّ ينقص مرّة', { طلبات: made.length, قيود: b.length, رفّ: [had, await shelf()], out: out.map((o) => o.out.slice(0, 300)) })
    const [t] = await q('select sum(l.debit) = sum(l.credit) as ok from journal_lines l join journal_entries e on e.id = l.journal_entry_id where e.business_id = 5'); say(t.ok, 'الميزانُ متوازن', t)
  } finally { await q('drop trigger if exists c9_slow on journal_entries'); await q('drop function if exists c9_slow()') }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c9] بيعةُ الموقع تُقيَّد مرّةً واحدة — ${n} حالة، ${failed} مختلفة`)
process.exit(failed ? 1 : 0)
