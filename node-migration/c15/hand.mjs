// C15 — طفراتُ حرّاس الورق المكتوبة بيد (http, papers, portal, secure, throttle, routes_c15) على خادم البناء نفسه:
// كلُّ شرطٍ و‎??‎ ونداءٍ وحدٍّ يُطفَر وحده، ويجب أن يتغيّر ردٌّ واحدٌ (الحالة، كلُّ الترويسات، الجسمُ بايتًا ببايت) أو ما كُتب في القاعدة. والأساسُ نفسُه مطابقٌ لـLaravel بـhttp.mjs وportal.mjs.
//   bash c15/build.sh build ; node c15/hand.mjs [--only re]        النتيجة: قُتل · مكافئٌ مسمًّى في hand-equivalent.json · حيّ · غيرُ مبلوغ
import './ts.mjs'
import { spawn } from 'node:child_process'
import { createHash, createHmac } from 'node:crypto'
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { request } from 'node:http'
import { resolve } from 'node:path'
const POC = resolve(import.meta.dirname, '..'), OUT = `${POC}/results/c15/hand`, N = 4, arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : (process.argv[i + 1] ?? true) }
const B = process.env.C15_BUILD_DIR ?? `${process.env.HOME}/build-${process.env.ABAAD_POC_DB}`, FILES = '/(app/pdf/(http|papers|portal|secure|throttle)|start/routes_c15)\\.js$', role = arg('role'), sh = Number(arg('shard', 0)), PORT = Number(process.env.ABAAD_NODE_PORT) + 40 + sh * 2
const sha = (s) => createHash('sha256').update(s).digest('hex'), HOST = 'ribbon.abaadapp.om'
mkdirSync(OUT, { recursive: true })
if (!role) {
  const { q, db, jarOf } = await import('../auto/lib.mjs'), { C } = await import('../server/app/settings/constants.ts'), one = async (s) => Object.values((await q(s))[0] ?? { x: 1 })[0], t0 = Date.now()
  const { encryptLaravelCookie } = await import('../server/app/t4/laravel_cookie.ts'), { appKey, appKeyRaw } = await import('../server/app/t4/env.ts'), CK = (k, v) => `${k}=${encryptLaravelCookie(k, v, appKey)}`
  const jar = {}; for (const a of ['admin_a', 'admin_b', 'sales_a', 'super', 'psales', 'suspended_a']) jar[a] = (await jarOf(a)).ck()
  const I = (t, w = '') => one(`select id from ${t} where business_id = 1 ${w} order by id desc limit 1`), prep = await one('select max(id) from customer_invoice_preparations'), doc = (await q('select id, signup_request_id r from signup_request_documents order by id limit 1'))[0], b1 = await one('select max(business_id) from invoices where signup_document_id is not null')
  const lead = (await q('select d.id, r.crm_lead_id l from signup_request_documents d join signup_requests r on r.id = d.signup_request_id where r.crm_lead_id is not null limit 1'))[0], C1 = 'customer-invoices/' + (await I('customer_invoices')), num = 'C15-0001'
  const R = [], add = (name, who, path, o = {}) => R.push({ name, who, path, ...o }), E = (p) => p + (p.includes('?') ? '&' : '?') + 'expected_business_id=1', J = { Accept: 'application/json' }
  // كلُّ مسارٍ مرّةً لصاحبه: لا يبقى سطرُ تسجيلٍ بلا طلب
  const paths = ['reports/pdf', 'finance/pdf?range=month', 'orders/export-pdf?range=month', 'products/export-pdf', 'inventory/export-pdf', 'expenses/export-pdf', `orders/${num}/pdf`, `orders/${num}/receipt`, `orders/${num}/tax-invoice`, `orders/${num}/delivery-note`, 'orders/C15-0006/delivery-note/thermal', `customers/${await I('customers')}/statement`, `${C1}/pdf`, `finance/receivables/${await I('customers')}/statement/pdf`, `customer-invoices/credit-notes/${await I('customer_credit_notes')}/pdf`, `customer-invoices/debit-notes/${await I('customer_debit_notes')}/pdf`, `customer-payments/${await I('customer_payments')}/pdf`, `inventory/receipts/${await I('goods_receipt_notes')}/pdf`, `purchases/${await I('purchase_orders')}/pdf`, `purchases/invoices/${await I('supplier_invoices')}/pdf`, `preparation/${num}/receipt`, `preparation/${num}/sheet`, `preparation/${num}/delivery-note`, 'preparation/C15-0006/delivery-note/thermal', `preparation/customer-invoices/${prep}/sheet`, `preparation/customer-invoices/${prep}/internal/pdf`, `preparation/customer-invoices/${prep}/delivery-note/thermal`, `quotations/${await I('quotations')}/pdf`, `delivery-notes/${await I('delivery_notes')}/pdf`, 'customer-invoices/sales/export-pdf?range=month', 'customers/export/pdf', 'products/export/pdf', 'suppliers/export/pdf', 'reports/vat/export/pdf?range=month']
  for (const p of paths) add('تاجر ' + p, 'admin_a', '/admin/' + E(p))
  const plat = ['reports/pdf', 'businesses/export-pdf', 'subscriptions/invoices/pdf', 'service-terms/book', `invoices/${await one('select number from invoices order by id desc limit 1')}/pdf`, `documents/${await one('select max(id) from platform_documents')}/pdf`, `documents/templates/${await one('select min(id) from platform_document_templates')}/preview.pdf`, `businesses/${b1}/final-invoice`, `businesses/${b1}/subscription-file`, `signup-requests/${doc.r}/documents/${doc.id}/pdf`, ...(lead ? [`crm/leads/${lead.l}/signup-documents/${lead.id}/pdf`] : [])]
  for (const p of plat) add('منصّة ' + p, 'super', '/super-admin/' + p)
  for (const p of [plat[0], plat[10] ?? plat[9]]) for (const w of ['psales', 'admin_a', null]) add(`منصّة ${w} ${p}`, w, '/super-admin/' + p)
  add('منصّة بمتجرٍ لمديرها', 'super', `/super-admin/businesses/${b1}/subscription-file`, { sql: ["update users set business_id = 1 where email = 'super@poc.test'"] })
  for (const h of [{}, J]) add('منصّة مفقود', 'super', '/super-admin/documents/999999/pdf', { headers: h }), add('منصّة ملفٌّ بلا فاتورة', 'super', `/super-admin/businesses/${b1}/final-invoice?invoice=999999`, { headers: h })
  // الرفضُ وصيغتُه وترتيبُ Accept
  for (const [n, h] of [['html', {}], ['json', J], ['vnd', { Accept: 'application/vnd.api+json' }], ['بلا', { Accept: null }], ['html ثمّ json', { Accept: 'text/html, application/json' }], ['json ثمّ html', { Accept: 'application/json, text/html' }], ['xhr', { 'X-Requested-With': 'XMLHttpRequest' }]]) {
    add('تاجر مفقود ' + n, 'admin_a', '/admin/' + E('customer-invoices/999999/pdf'), { headers: h }); add('عامّ مفقود ' + n, null, `/q/${'x'.repeat(48)}/pdf`, { headers: h }); add('منصّة ملفٌّ مفقود ' + n, 'super', '/super-admin/invoices/NOPE/pdf', { headers: h })
  }
  for (const w of [null, 'admin_b', 'sales_a', 'suspended_a']) for (const p of [`${C1}/pdf`, 'reports/pdf']) for (const h of [{}, J]) add(`${w} ${p}`, w, '/admin/' + E(p), { headers: h })
  for (const p of [`orders/${num}/pdf`, 'reports/pdf', 'reports/vat/export/pdf']) for (const x of ['', '?expected_business_id=', '?expected_business_id=2', '?expected_business_id=abc']) add(`رقمُ المتجر «${x}» ${p}`, 'admin_a', `/admin/${p}${x}`)
  // جلسةٌ لا تُعرف: كعكةٌ حاضرةٌ وصاحبُها زائر
  for (const p of ['/admin/' + E(`${C1}/pdf`), '/super-admin/reports/pdf']) for (const h of [{}, J]) add('كعكةٌ لا تُعرف ' + p, null, p, { cookie: 'x=1', headers: h })
  // الباقة: ميزةٌ مُطفأة، وتقريرٌ مفتوحٌ رغمها
  for (const p of ['reports/pdf', 'reports/orders/export/pdf', 'reports/vat/export/pdf', `${C1}/pdf`, `quotations/${await I('quotations')}/pdf`, 'suppliers/export/pdf']) add(`باقةٌ بلا ميزات ${p}`, 'admin_a', '/admin/' + E(p), { sql: ["update plans set capabilities = '[]' where id = (select plan_id from businesses where id = 1)"] })
  // ما كُتب وختمُه: رابطٌ عامٌّ يُنشأ (متجر)، ونشاطٌ يكتبه تصدير، ومديرٌ بلا متجر
  add('رابطٌ قائم', 'admin_a', '/admin/' + E(`${C1}/pdf`), { twice: true }); add('إنجليزيّ', 'admin_a', '/admin/' + E(`${C1}/pdf`), { sql: ["update users set locale = 'en' where email = 'admin_a@poc.test'"] })
  add('رقمٌ فيه محرفُ تحكّم', 'admin_a', '/admin/' + E('orders/C15%01A/pdf'), { sql: [`update orders set number = 'C15' || chr(1) || 'A' where number = '${num}'`] }); add('رقمٌ عربيّ', 'admin_a', '/admin/' + E(`orders/${encodeURIComponent('طلب-١')}/pdf`), { sql: [`update orders set number = 'طلب-١' where number = '${num}'`] })
  add('طابورٌ ممتلئ', 'admin_a', '/admin/' + E('orders/export-pdf?range=all'), { burst: 4 }); add('طابورٌ ممتلئ json', 'admin_a', '/admin/' + E('orders/export-pdf?range=all'), { burst: 4, headers: J })
  // نفدت الذاكرةُ أثناء الرسم: 503 بقولٍ واضح، بلغة القارئ وصيغته
  for (const [n, x] of [['', {}], [' json', { headers: J }], [' إنجليزيّ json', { headers: J, sql: ["update users set locale = 'en' where email = 'admin_a@poc.test'"] }], [' إنجليزيّ', { sql: ["update users set locale = 'en' where email = 'admin_a@poc.test'"] }]]) add('نفدت الذاكرة' + n, 'admin_a', '/admin/' + E('orders/export-pdf?range=all'), { ...x, oom: true, must: n.includes('إنجليزيّ') ? 'more memory than the server has right now' : 'ذاكرةً أكبر من المتاح على الخادم' })
  add('سقط المتصفّحُ مرّتين', 'admin_a', '/admin/' + E('orders/export-pdf?range=all'), { oom: 'browser', must: 'ذاكرةً أكبر من المتاح على الخادم' })
  // العامّ برمز: معروفٌ ومجهول، زائرٌ وداخل، وكعكةُ النسخة الموقّعة، والعدّادُ عند كلّ حدّ
  const T48 = 'c5'.repeat(24), T32 = 'c5'.repeat(16), H = (t) => `encode(sha256('${t}'::bytea), 'hex')`
  const open = [`update invoices set share_token_hash = ${H(T48)}, share_token_enc = 'x', share_expires_at = now() + interval '9 days', share_revoked_at = null, status = 'مدفوعة' where id = (select max(id) from invoices)`, `update signup_request_documents set token_hash = ${H(T48)}, token_expires_at = now() + interval '9 days', token_revoked_at = null where id = ${doc.id}`, `update platform_documents set token = '${T32}', token_hash = ${H(T32)}, copy_key_hash = ${H('copy-key')} where id = (select max(id) from platform_documents)`]
  const PUB = { pi: `/pi/${T48}/pdf`, q: `/q/${T48}/pdf`, sign: `/sign/${T32}/pdf` }, MAX = { pi: 60, q: 60, sign: 30 }, PRE = { pi: 'platform-invoice', q: 'signup-quote', sign: 'sign-paper' }, key = (who, pre) => C.CACHE_PREFIX + pre + createHash('sha1').update(who).digest('hex')
  const uid = Number(await one("select id from users where email = 'admin_a@poc.test'")), NOW = Math.floor(Date.now() / 1000), hit = (k, v, dt = 60, timer = true, tdt = dt) => [`insert into cache (key, value, expiration) values ('${k}', 'i:${v};', ${NOW + dt})`, ...(timer ? [`insert into cache (key, value, expiration) values ('${k}:timer', 'i:${NOW + tdt};', ${NOW + tdt})`] : [])]
  for (const [k, p] of Object.entries(PUB)) {
    for (const w of [null, 'admin_a']) { add(`عامّ ${k} ${w}`, w, p, { sql: open }); const kk = key(w ? String(uid) : '|127.0.0.1', PRE[k])
      for (const [n, s] of [['أخيرٌ مسموح', hit(kk, MAX[k] - 1, 20)], ['بلغ الحدّ', hit(kk, MAX[k], 20)], ['مؤقّتٌ غائب', hit(kk, MAX[k], 20, false)], ['مؤقّتٌ في لحظته', hit(kk, MAX[k], 20, true, 0)], ['انتهى العدّاد', hit(kk, 7, -1)], ['انتهى لحظتَه', hit(kk, 7, 0)], ['عدّادٌ عند الصفر', hit(kk, 0, 20)], ['مؤقّتٌ تالف', [...hit(kk, MAX[k], 20, false), `insert into cache (key, value, expiration) values ('${kk}:timer', 's:1:"x";', ${NOW + 20})`]], ['محاه غيرُه أثناء العدّ', ["create trigger c15h before update on cache for each row execute function c15h()"]]]) add(`عامّ ${k} ${w} ${n}`, w, p, { sql: [...open, ...s] })
      add(`عامّ ${k} ${w} بلغ الحدّ json`, w, p, { sql: [...open, ...hit(kk, MAX[k], 20)], headers: J }) }
    add(`عامّ ${k} دفعة`, null, `/${k}/${'x'.repeat(k === 'sign' ? 32 : 48)}/pdf`, { burst: MAX[k] + 9 }); add(`عامّ ${k} دفعةٌ ومؤقّتٌ قديم`, null, `/${k}/${'x'.repeat(k === 'sign' ? 32 : 48)}/pdf`, { burst: 9, sql: hit(key('|127.0.0.1', PRE[k]), MAX[k] - 1, 20) })
  }
  for (const v of ['copy-key', 'other']) add('كعكةُ النسخة ' + v, null, PUB.sign, { sql: open, cookie: CK('abaad_signed_copy', v) }); add('كعكةُ النسخة مزوَّرة', null, PUB.sign, { sql: open, cookie: 'abaad_signed_copy=copy-key' })
  // ورقُ الصندوق من papers.ts نفسه
  add('صندوق', 'admin_a', `/pos/receipt/${num}/pdf`); add('صندوق ورقة', 'admin_a', `/pos/receipt/${num}/paper`)
  // بوّابةُ العملاء: صفوفُها تُكتب مرّةً في القالب الذي تُنسخ منه القواعد
  const secret = createHmac('sha256', appKeyRaw).update('ribbon-customer-portal').digest(), phash = (p) => createHmac('sha256', secret).update('phone|' + p).digest('hex'), now = '2026-12-23 10:00:00', tok = (k) => sha('c15h-' + k)
  const src = Number(await one(`select id from orders where number = '${num}'`)), id = 990001, like = (t, from, over) => `insert into ${t} select (jsonb_populate_record(x, '${JSON.stringify(over)}'::jsonb)).* from ${t} x where id = ${from}`, stamps = `'${now}', '${now}'`
  const cols = async (t, o) => { const c = new Set((await q('select column_name c from information_schema.columns where table_name = $1', [t])).map((r) => r.c)); return Object.fromEntries(Object.entries(o).filter(([k]) => c.has(k))) }
  const seed = ["create or replace function c15h() returns trigger language plpgsql as 'begin return null; end'", "update businesses set site_slug = 'c15-ribbon' where id = 5", ...[['A', 1], ['B', 2]].map(([n, i]) => `insert into customers (id, business_id, name, phone, language, created_at, updated_at) values (${id + i}, 5, 'زبون ${n}', '9555100${i}', 'ar', ${stamps})`),
    `insert into customer_portal_links (id, business_id, customer_id, token_hash, nonce, phone_hash, created_at, updated_at) values (${id}, 5, ${id + 1}, '${sha('t')}', '${sha('n')}', '${phash('96895551001')}', ${stamps})`, `insert into customer_portal_sessions (id, business_id, customer_id, link_id, token_hash, expires_at, last_seen_at, created_at, updated_at) values (${id}, 5, ${id + 1}, ${id}, '${sha(tok('in'))}', '2030-01-01', '${now}', ${stamps})`,
    ...(await Promise.all([[1, 1], [2, 2]].map(async ([n, c]) => like('orders', src, await cols('orders', { id: id + n, business_id: 5, branch_id: null, document_snapshot: null, employee_id: null, coupon_id: null, shift_id: null, number: 'C15H-' + n, customer_id: id + c, client_uuid: null })))))]
  const P = (part, n = 1) => `/my/paper/order/${id + n}/${part}`, IN = CK('rb_my', tok('in')), ph = { Host: HOST }, pk = (who) => key(who, 'ribbon-portal-paper')
  for (const part of ['sheet', 'pdf']) {
    add(`بوّابة ${part}`, null, P(part), { cookie: IN, headers: ph }); add(`بوّابة ${part} لغيره`, null, P(part, 2), { cookie: IN, headers: ph }); for (const h of [{}, J]) add(`بوّابة ${part} بلا جهاز`, null, P(part), { headers: { ...ph, ...h } }), add(`بوّابة ${part} مفقودة`, null, `/my/paper/order/5/${part}`, { cookie: IN, headers: { ...ph, ...h } })
    add(`بوّابة ${part} إنجليزيّ`, null, P(part), { cookie: `${IN}; ${CK('rb_my_lang', 'en')}`, headers: ph }); add(`بوّابة ${part} كعكةُ __Host-`, null, P(part), { cookie: CK('__Host-rb_my', tok('in')), headers: ph }); add(`بوّابة ${part} __Host- بـhttps`, null, P(part), { cookie: CK('__Host-rb_my', tok('in')), headers: { ...ph, 'X-Forwarded-Proto': 'https' } }); add(`بوّابة ${part} مزوَّرة`, null, P(part), { cookie: 'rb_my=' + tok('in'), headers: ph })
    // ومن له جلسةُ لوحةٍ أيضًا: تُجدَّد جلستُه وكعكاتُه، والعنوانُ السابق لغير AJAX
    add(`بوّابة ${part} داخلٌ في اللوحة`, 'admin_a', P(part), { cookie: IN, headers: ph }); add(`بوّابة ${part} داخلٌ وAJAX`, 'admin_a', P(part) + '?x=1', { cookie: IN, headers: { ...ph, 'X-Requested-With': 'XMLHttpRequest' } })
    for (const [n, w, who] of [['زائر', null, HOST + '|127.0.0.1'], ['داخل', 'admin_a', String(uid)]]) for (const v of [119, 120]) for (const h of [{}, J]) add(`بوّابة ${part} ${n} العدّاد ${v}`, w, P(part), { cookie: IN, sql: hit(pk(who), v, 20), headers: { ...ph, ...h } })
    add(`بوّابة ${part} مطفأة`, null, P(part), { cookie: IN, headers: ph, sql: ["update businesses set site_slug = 'ribbon' where id = 1"] }); add(`بوّابة ${part} مطفأة json`, null, P(part), { cookie: IN, headers: { ...ph, ...J }, sql: ["update businesses set site_slug = 'ribbon' where id = 1"] }); add(`قيدُ ${part}`, null, `/my/paper/quote/1/${part}`, { cookie: IN, headers: ph }); add(`${part} على نطاقٍ آخر`, null, P(part), { cookie: IN })
  }
  add('تنزيل', null, P('pdf') + '?download=1', { cookie: IN, headers: ph }); add('سجلُّ نشاط', 'admin_a', '/admin/' + E('reports/activity/export/pdf?range=month'))
  writeFileSync(`${OUT}/plan.json`, JSON.stringify({ R, jar, seed, NOW })); await db.end()
  const own = await (await import('./clones.mjs')).clones(N, 'h'), run = (role) => Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok) => spawn(process.execPath, ['--no-warnings', import.meta.filename, '--role', role, '--shard', String(i), ...process.argv.slice(2)], { env: { ...own.env(i), C15_BUILD_DIR: B }, stdio: 'inherit' }).on('close', ok))))
  for (const f of ['base', 'kill']) for (let i = 0; i < N; i++) rmSync(`${OUT}/${f}${i}.jsonl`, { force: true })
  try {
    if ((await run('base')).some(Boolean)) throw new Error('الأساس'); console.log(`الأساس: ${R.length} طلبًا · ${((Date.now() - t0) / 1000).toFixed(0)}ث`)
    if ((await run('kill')).some(Boolean)) throw new Error('الطفرات')
  } finally { await own.drop() }
  const read = (f) => Array.from({ length: N }, (_, i) => readFileSync(`${OUT}/${f}${i}.jsonl`, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l))).flat(), list = JSON.parse(readFileSync(`${OUT}/list.json`, 'utf8')), eqf = `${POC}/c15/hand-equivalent.json`, eq = existsSync(eqf) ? JSON.parse(readFileSync(eqf, 'utf8')) : {}
  const { verdict } = await import('./hand_ast.mjs'), bad = verdict('C15-HAND', list, read('kill'), eq, !arg('only')); console.log(`${((Date.now() - t0) / 1000).toFixed(0)}ث`); process.exit(bad)
}
// ── شظيّة: خادمُها وقاعدتُها ──
const { R, jar, seed, NOW } = JSON.parse(readFileSync(`${OUT}/plan.json`, 'utf8')), { db } = await import('../server/app/t4/env.ts'), q = async (s, a) => (await db.query(s, a)).rows
let child = null
const ctl = (p) => fetch(`http://127.0.0.1:${PORT + 1}${p}`).then((r) => r.json())
async function up(on = 0, lib = true) {
  if (child) { child.kill('SIGKILL'); await new Promise((r) => (child.exitCode !== null || child.signalCode ? r() : child.once('exit', r))) }
  child = spawn(process.execPath, ['--no-warnings', '--import', `${POC}/c15/hand_preload.mjs`, 'bin/server.js'], { cwd: B, stdio: ['ignore', 'ignore', 'ignore'], env: { ...process.env, NODE_ENV: 'production', PORT: String(PORT), HOST: '127.0.0.1', ABAAD_DATA_DIR: POC, T4_SESSION_OWNER: 'laravel', ABAAD_PDF_PARALLEL: '1', ABAAD_PDF_QUEUE: '0', C15_HAND_ROOT: `${POC}/server`, C15_HAND_FILES: FILES, C15_HAND_PORT: String(PORT + 1), C15_HAND_NOW: String(NOW * 1000 + 500), C15_HAND_ON: String(on), C15_HAND_NOLIB: lib ? '' : '1' } })
  for (let i = 0; i < 100; i++) { await new Promise((r) => setTimeout(r, 150)); if (child.exitCode !== null) return false; if (await fetch(`http://127.0.0.1:${PORT}/up-c15`).then(() => true, () => false)) return true } return false
}
const get = (path, headers) => new Promise((ok) => { const r = request(`http://127.0.0.1:${PORT}${path}`, { headers, agent: false }, (res) => { const b = []; res.on('data', (x) => b.push(x)).on('end', () => ok({ status: res.statusCode, h: res.headers, b: Buffer.concat(b) })).on('error', () => ok({ status: 'انقطع' })) }); r.setTimeout(9000, () => { r.destroy(); ok({ status: 'مهلة' }) }); r.on('error', (e) => ok({ status: e.code })); r.end() })
const TABLES = ['businesses', 'plans', 'users', 'orders', 'invoices', 'signup_request_documents', 'platform_documents', 'sessions', 'customer_portal_links', 'customer_portal_sessions', 'platform_attachments']
if (role === 'base') for (const s of seed) await q(s)
const m0 = { a: Number((await q('select coalesce(max(id),0) m from activity_logs'))[0].m), d: Number((await q('select coalesce(max(id),0) m from document_links'))[0].m) }
/** ما يغيّره طلبٌ أو إعدادُه يُكتب في معاملةٍ لا يراها الخادم، فلا بدّ من ردّه بعده: الصفوفُ التي تغيّرت من نسخةٍ في الذاكرة */
const keep = {}; for (const t of TABLES) keep[t] = new Map((await q(`select id::text id, md5(x::text) h, to_jsonb(x) j from ${t} x`)).map((r) => [r.id, r]))
async function reset() {
  await q('drop trigger if exists c15h on cache'); await q('delete from cache'); await q('delete from activity_logs where id > $1', [m0.a]); await q('delete from document_links')
  for (const t of TABLES) for (const r of await q(`select id::text id, md5(x::text) h from ${t} x`)) { const k = keep[t].get(r.id); if (!k) await q(`delete from ${t} where id::text = $1`, [r.id]); else if (k.h !== r.h) { const c = Object.keys(k.j).filter((x) => x !== 'id').map((x) => `"${x}"`).join(); await q(`update ${t} t set (${c}) = (select ${c} from jsonb_populate_record(null::${t}, $1::jsonb)) where id::text = $2`, [JSON.stringify(k.j), r.id]) } }
}
const wrote = async () => JSON.stringify([await q('select key, case when key like \'%live-stamp%\' then \'ختم\' else value end v, expiration from cache order by key'), (await q('select to_jsonb(x) - \'id\' - \'created_at\' - \'updated_at\' j from activity_logs x where id > $1 order by id', [m0.a])), await q("select to_jsonb(x) - 'id' - 'created_at' - 'updated_at' j from document_links x order by linkable_type, linkable_id"), (await q("select to_jsonb(x) - 'path' - 'size' - 'sha256' j, id::text id from platform_attachments x order by id")).filter((r) => !keep.platform_attachments.get(r.id)).map(({ j: { id, ...j } }) => j), ...(await Promise.all(['sessions', 'customer_portal_links', 'customer_portal_sessions'].map(async (t) => (await q(`select to_jsonb(x) j, md5(x::text) h, id::text id from ${t} x order by id`)).filter((r) => keep[t].get(r.id)?.h !== r.h).map((r) => r.j)))) ])
/** يقتل عمليّةَ رسمِ هذا الخادم حين تكبر، كما يفعل النظامُ إن نفدت ذاكرتُه */
const reap = (what) => { const mine = (p) => { for (let i = 0; i < 6 && p > 1; i++) { if (p === child.pid) return true; try { p = Number(/^PPid:\s+(\d+)/m.exec(readFileSync(`/proc/${p}/status`, 'utf8'))[1]) } catch { return false } } return false }; return setInterval(() => { for (const p of readdirSync('/proc')) if (/^\d+$/.test(p)) try { if (what === 'browser') { const c = readFileSync(`/proc/${p}/cmdline`, 'latin1'); if (c.includes('--remote-debugging-pipe') && !c.includes('--type=') && mine(Number(p))) process.kill(Number(p), 'SIGKILL') } else if (readFileSync(`/proc/${p}/cmdline`, 'latin1').includes('--type=renderer') && Number(/VmRSS:\s+(\d+)/.exec(readFileSync(`/proc/${p}/status`, 'utf8'))[1]) > 170000 && mine(Number(p))) process.kill(Number(p), 'SIGKILL') } catch { /* انتهت */ } }, 15) }
const body = (r) => (r.h?.['content-type']?.includes('pdf') ? r.b.toString('latin1').replace(/\/(CreationDate|ModDate) ?\(D:[^)]*\)/g, '').replace(/\/ID ?\[[^\]]*\]/g, '') : (r.b?.toString('utf8') ?? ''))
async function probe(i, mut) {
  const c = R[i]; await reset(); for (const s of c.sql ?? []) await q(s)
  const cookie = [c.who && jar[c.who], c.cookie].filter(Boolean).join('; '), h = { Host: '127.0.0.1:3333', Accept: 'text/html', ...(cookie ? { Cookie: cookie } : {}), ...c.headers }; for (const k of Object.keys(h)) if (h[k] === null) delete h[k]
  await ctl(`/on?i=${mut}`)
  if (c.burst) { const r = await Promise.all(Array.from({ length: c.burst }, () => get(c.path, h))), by = {}; for (const x of r) (by[x.status] ??= []).push(x); const n = c.path.includes('export') ? Object.keys(by).sort() : Object.entries(by).map(([k, v]) => k + '×' + v.length).sort(); const hits = await ctl('/on?i=0'); return { sig: JSON.stringify([n, ...Object.values(by).map((v) => (v[0].status === 200 ? '' : [...new Set(v.map((x) => JSON.stringify([x.h?.['content-type'], x.status === 429 ? x.h?.['x-ratelimit-reset'] : '', x.h?.['retry-after'], x.b?.toString()])))].sort()))]), hits, text: JSON.stringify(n) } }
  const axe = c.oom && reap(c.oom), r = await get(c.path, h); clearInterval(axe); let r2 = null; if (c.twice) r2 = await get(c.path, h)
  const hits = await ctl('/on?i=0').catch(() => []), head = r.h && Object.fromEntries(Object.entries(r.h).filter(([k]) => !['date', 'connection', 'keep-alive', 'content-length', 'transfer-encoding', 'x-request-id'].includes(k)))
  const parts = [r.status, head, sha(body(r)), r2 && [r2.status, sha(body(r2))], await wrote()]; return { sig: JSON.stringify(parts), hits, body: c.must ? body(r) : '', text: `${r.status} ${r.h?.['content-type']}`, parts }
}
let rc = 0
if (role === 'base') {
  if (!(await up())) { console.log('✗ لم يقم خادمُ البناء'); process.exit(1) }
  if (sh === 0) writeFileSync(`${OUT}/list.json`, JSON.stringify(await ctl('/list')))
  const boot = await ctl('/on?i=0'); if (sh === 0) writeFileSync(`${OUT}/boot.json`, JSON.stringify(boot))
  for (let i = 0; i < R.length; i++) {
    if (i % N !== sh) continue; const t = performance.now(), a = await probe(i, 0), ms = performance.now() - t, b = await probe(i, 0)
    if (R[i].must && !(a.parts?.[0] === 503 && (a.body.startsWith('{') ? JSON.parse(a.body).message : a.body).includes(R[i].must))) { rc = 1; console.log(`✗ ${R[i].name}: المنتظَر 503 «${R[i].must}» وخرج ${a.parts?.[0]} ${a.body?.replace(/<[^>]*>/g, ' ').slice(0, 200)}`) }
    if (a.sig !== b.sig) { rc = 1; const d = (a.parts ?? []).findIndex((x, k) => JSON.stringify(x) !== JSON.stringify(b.parts[k])); console.log(`⚠ غيرُ ثابت: ${R[i].name} [${d}] ${JSON.stringify(a.parts?.[d] ?? a.sig).slice(0, 300)} ≠ ${JSON.stringify(b.parts?.[d] ?? b.sig).slice(0, 300)}`) }
    appendFileSync(`${OUT}/base${sh}.jsonl`, JSON.stringify({ i, name: R[i].name, sig: sha(a.sig), ok: a.sig === b.sig, hits: a.hits, ms: Math.round(ms), text: a.text, parts: a.parts }) + '\n')
  }
  await reset()
} else {
  const base = Array.from({ length: N }, (_, i) => readFileSync(`${OUT}/base${i}.jsonl`, 'utf8').trim().split('\n').map((l) => JSON.parse(l))).flat().filter((b) => b.ok).sort((a, b) => a.ms - b.ms), list = JSON.parse(readFileSync(`${OUT}/list.json`, 'utf8')), boot = new Set(JSON.parse(readFileSync(`${OUT}/boot.json`, 'utf8'))), re = new RegExp(arg('only', ''))
  const quick = base.find((b) => b.name.startsWith('تاجر suppliers')), join = base.find((b) => b.name.includes('subscription-file')); await up()
  for (let id = 1; id <= list.length; id++) {
    if (id % N !== sh || !re.test(list[id - 1].file + ' ' + list[id - 1].text)) continue
    const early = boot.has(id), first = (b) => (/^عامّ .* دفعة$|^كعكةُ النسخة copy|^منصّة psales crm|subscription-file$|^بوّابة sheet$/.test(b.name) ? 0 : 1), c = early ? [...base].sort((a, b) => first(a) - first(b)) : base.filter((b) => b.hits.includes(id)); let by = null, tried = 0
    if (early && !(await up(id))) by = 'لا يقوم الخادم'
    // لا تُحسب مقتولةً حتّى يعود الردُّ إلى أساسه بعد إطفائها: فرقٌ من غيرها لا يُحسب لها
    for (const b of c) { if (by) break; tried++; const p = await probe(b.i, id); if (/^(مهلة|انقطع|E)/.test(p.text)) await up(early ? id : 0); if (sha(p.sig) === b.sig) continue; if (early) await up(); if (sha((await probe(b.i, 0)).sig) === b.sig) by = b.name; else { const z = (await probe(b.i, 0)).parts ?? [], k = z.findIndex((x, j) => JSON.stringify(x) !== JSON.stringify(b.parts?.[j])); console.log(`⚠ لا يعود إلى أساسه: ${b.name} بعد #${id} [${k}] ${JSON.stringify(z[k])?.slice(0, 260)} ≠ ${JSON.stringify(b.parts?.[k])?.slice(0, 260)}`) }; if (early && !by) await up(id) }
    if (early) await up()
    // بلا حزمة الضمّ: المسارُ وحده يغيب وغيرُه يُسجَّل
    if (!by && !tried && !early) { const seen = async (on) => ((await up(on, false)) ? [new Set(await ctl(`/on?i=${on}`)).has(id), sha((await probe(quick.i, on)).sig), (await probe(join.i, on)).text] : [true, 'لا يقوم', '']), a = await seen(0); if (a[0]) { tried++; const b = await seen(id); if (JSON.stringify(a) !== JSON.stringify(b)) by = `بلا pdf-lib: ${a[2]} ← ${b[2]}` } await up() }
    appendFileSync(`${OUT}/kill${sh}.jsonl`, JSON.stringify({ id, by, tried }) + '\n')
  }
}
child?.kill('SIGTERM'); await db.end(); setTimeout(() => process.exit(rc), 300) // طلبٌ لا يثبت لا يُسقَط من الحساب بصمت: يُسقط التشغيل
