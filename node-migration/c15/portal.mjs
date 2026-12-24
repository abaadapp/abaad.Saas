// C15 — ورقتا بوّابة العملاء على الخادمين: جهازٌ داخل ومنتهٍ ومُغلقٌ وبلا جهاز، وورقةُ صاحبها وغيره والمعلّقةُ والمسودّةُ والمفقودة، وHTML بايتًا ببايت وPDF بصفحاته، وما كُتب.
//   node c15/portal.mjs     (صفوفٌ مصطنعة في المتجر 5 تُنشأ وتُمحى)
import './ts.mjs'
import { createHash, createHmac } from 'node:crypto'
import { request } from 'node:http'
import { L, N, q, db } from '../auto/lib.mjs'
const { encryptLaravelCookie } = await import('../server/app/t4/laravel_cookie.ts'), { appKey, appKeyRaw } = await import('../server/app/t4/env.ts')
const HOST = 'ribbon.abaadapp.om', sha = (s) => createHash('sha256').update(s).digest('hex'), secret = createHmac('sha256', appKeyRaw).update('ribbon-customer-portal').digest(), phash = (p) => createHmac('sha256', secret).update('phone|' + p).digest('hex')
const get = (base, path, { cookie, headers = {}, host = HOST } = {}) => new Promise((ok, no) => { const r = request(base + path, { headers: { Host: host, Accept: 'text/html', ...(cookie ? { Cookie: cookie } : {}), ...headers } }, (res) => { const b = []; res.on('data', (x) => b.push(x)).on('end', () => ok({ status: res.statusCode, h: res.headers, body: Buffer.concat(b) })) }); r.on('error', no); r.end() })
const made = [], put = async (t, row) => { const ks = Object.keys(row), id = Number((await q(`insert into ${t} (${ks.join()}) values (${ks.map((_, i) => '$' + (i + 1)).join()}) returning id`, Object.values(row)))[0].id); made.push([t, id]); return id }
/** نسخةُ صفٍّ بأعمدةٍ مبدَّلة */
const copy = async (t, id, over) => { const seq = `nextval(pg_get_serial_sequence('${t}', 'id'))`, n = Number((await q(`insert into ${t} select (jsonb_populate_record(x, $2::jsonb || jsonb_build_object('id', ${seq}))).* from ${t} x where id = $1 returning id`, [id, JSON.stringify(over)]))[0].id); made.push([t, n]); return n }
const now = '2026-12-23 10:00:00', st = { created_at: now, updated_at: now }, tok = (k) => sha('c15-' + k), CK = (k, name = 'rb_my') => `${name}=${encryptLaravelCookie(name, tok(k), appKey)}`
let pass = 0, fail = 0, tail = 0; const said = []
const slug = (await q('select site_slug from businesses where id = 5'))[0].site_slug, base0 = { l: Number((await q('select coalesce(max(id),0) m from document_links'))[0].m) }
try {
  await q("update businesses set site_slug = coalesce(site_slug, 'ribbon') where id = 5")
  const man = async (name, phone, x = {}) => put('customers', { business_id: 5, name, phone, language: 'ar', ...st, ...x }), A = await man('زبون <ورق>', '95551001'), B = await man('زبون آخر', '95551002'), M = await man('بدّل هاتفه', '95551003'), S = await man('موقوف', '95551004')
  const link = async (k, c, phone, x = {}) => put('customer_portal_links', { business_id: 5, customer_id: c, token_hash: sha('t' + k), nonce: sha('n' + k), phone_hash: phash(phone), ...st, ...x }), dev = (k, c, l, x = {}) => put('customer_portal_sessions', { business_id: 5, customer_id: c, link_id: l, token_hash: sha(tok(k)), expires_at: '2030-01-01 00:00:00', last_seen_at: now, ...st, ...x })
  const la = await link('c15a', A, '96895551001'), lm = await link('c15m', M, '96890000000'), ls = await link('c15s', S, '96895551004', { revoked_at: now, revoked_why: 'staff' })
  await dev('in', A, la); await dev('old', A, la, { expires_at: '2026-01-01 00:00:00' }); await dev('shut', A, la, { revoked_at: now }); await dev('moved', M, lm); await dev('stop', S, ls)
  const src = Number((await q("select id from orders where number = 'C15-0001'"))[0].id), inv = Number((await q("select id from customer_invoices where number = 'CINV-000038' and business_id = 1"))[0].id)
  const own = { business_id: 5, branch_id: null, document_snapshot: null, employee_id: null, coupon_id: null, shift_id: null }
  const cols = async (t) => new Set((await q('select column_name c from information_schema.columns where table_name = $1', [t])).map((r) => r.c)), fit = async (t, o) => { const c = await cols(t); return Object.fromEntries(Object.entries(o).filter(([k]) => c.has(k))) }
  const order = async (n, c, x = {}) => { const id = await copy('orders', src, await fit('orders', { ...own, number: 'C15P-' + n, customer_id: c, client_uuid: null, ...x })); for (const { id: i } of await q('select id from order_items where order_id = $1 order by id', [src])) await copy('order_items', i, await fit('order_items', { order_id: id, product_id: null, business_id: 5, boutique_id: null })); return id }
  const invoice = async (n, c, x = {}) => { const id = await copy('customer_invoices', inv, await fit('customer_invoices', { ...own, number: n && 'C15P-' + n, customer_id: c, ...x })); for (const { id: i } of await q('select id from customer_invoice_items where customer_invoice_id = $1 order by id', [inv])) await copy('customer_invoice_items', i, await fit('customer_invoice_items', { customer_invoice_id: id, product_id: null, order_item_id: null, parent_item_id: null, addon_id: null })); return id }
  const o1 = await order('1', A), o2 = await order('2', B), held = await order('3', A, { is_held: true }), i1 = await invoice('I1', A), i2 = await invoice('I2', B), draft = await invoice(null, A, { status: 'مسودة' })
  const P = [['order', o1], ['invoice', i1], ['order', o2], ['invoice', i2], ['order', held], ['invoice', draft], ['order', 999999], ['order', i1]], TEXT = {}
  const state = async () => JSON.stringify([await q('select id, revoked_at is not null r, revoked_why w, last_used_at > $1 u from customer_portal_links order by id', [now]), await q('select id, revoked_at is not null r, last_seen_at > $1 s, expires_at::date e from customer_portal_sessions order by id', [now]), (await q('select linkable_type t, linkable_id i, business_id b from document_links where id > $1 order by linkable_type, linkable_id', [base0.l]))])
  const reset = async () => { await q("update customer_portal_links set revoked_at = null, revoked_why = null, last_used_at = null where id = any($1)", [[la, lm]]); await q("update customer_portal_sessions set last_seen_at = $1, expires_at = '2030-01-01 00:00:00' where id = any(select id from customer_portal_sessions where token_hash = any($2))", [now, ['in', 'moved', 'stop'].map((k) => sha(tok(k)))]); await q("update customer_portal_sessions set revoked_at = null where token_hash = any($1)", [['in', 'moved'].map((k) => sha(tok(k)))]); await q('delete from document_links where id > $1', [base0.l]); await q("delete from cache where key like '%ribbon-portal-paper%'") }
  const clean = (b) => b.toString('utf8').replace(/\/d\/[A-Za-z0-9]+|\/i\/[A-Za-z0-9]+/g, '/i/«رمز»').replace(/\b\d\d:\d\d(:\d\d)?\b/g, '«و»').replace(/src="data:image\/(png|svg\+xml);base64,[^"]+"/g, (m) => m.length > 2000 ? 'src="«صورة»"' : m)
  const one = async (name, path, o) => {
    const out = [], w = []; for (const b of [L, N]) { await reset(); out.push(await get(b, path, o)); await new Promise((z) => setTimeout(z, 40)); w.push(await state()) }
    const [l, n] = out, d = []; if (l.status !== n.status) d.push(`الحالة ${l.status} ≠ ${n.status}`)
    for (const h of ['content-type', 'content-disposition', 'content-security-policy', 'x-robots-tag', 'cache-control', 'pragma', 'location', 'retry-after']) { if (h === 'cache-control' && l.status === 404 && !l.h['x-robots-tag'] && !n.h['x-robots-tag']) continue // لا مسارَ أصلًا: ردُّ الخادم العامّ لا ردُّ البوّابة
      const f = (x) => (h === 'cache-control' ? x?.split(', ').sort().join() : h === 'content-type' ? x?.toLowerCase() : x)?.replace(/nonce-[\w-]+/, 'nonce'); if (f(l.h[h]) !== f(n.h[h])) d.push(`${h}: ${l.h[h]} ≠ ${n.h[h]}`) }
    if (l.h['content-type']?.includes('pdf')) { const c = (b) => (b.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length; if (c(l.body) === c(n.body) + 1) tail++ // mPDF يرمي رمزَ QR وحده إلى صفحةٍ أخيرة فارغة (PDF-CUTOVER §3 بند 3) — يُعدّ ويُطبع
      else if (c(l.body) !== c(n.body)) d.push(`صفحات ${c(l.body)} ≠ ${c(n.body)}`) }
    else if (l.h['content-type']?.includes('json')) { if (JSON.parse(l.body).message !== JSON.parse(n.body).message) d.push(`رسالة ${JSON.parse(l.body).message} ≠ ${JSON.parse(n.body).message}`) }
    else { const a = clean(l.body), b = clean(n.body); if (a !== b && !(l.status >= 400 && a.includes('<!DOCTYPE html>') && l.body.length > 50000)) { let i = 0; while (a[i] === b[i]) i++; d.push(`نصٌّ @${i} L ${JSON.stringify(a.slice(i - 40, i + 80))} N ${JSON.stringify(b.slice(i - 40, i + 80))}`) } }
    if (w[0] !== w[1]) d.push(`كُتب L ${w[0]} N ${w[1]}`)
    if (d.length) { fail++; if (said.length < 14) said.push(`✗ ${name}: ${d.join(' | ').slice(0, 900)}`) } else pass++; TEXT[l.status] = (TEXT[l.status] ?? 0) + 1
  }
  for (const part of ['sheet', 'pdf']) {
    for (const [k, id] of P) await one(`${part} ${k} ${id} داخل`, `/my/paper/${k}/${id}/${part}`, { cookie: CK('in') })
    for (const who of ['old', 'shut', 'moved', 'stop', 'ghost', null]) for (const json of [false, true]) await one(`${part} جهاز ${who}${json ? ' json' : ''}`, `/my/paper/order/${o1}/${part}`, { ...(who ? { cookie: CK(who) } : {}), headers: json ? { Accept: 'application/json' } : {} })
    await one(`${part} كعكةُ __Host- على http`, `/my/paper/order/${o1}/${part}`, { cookie: CK('in', '__Host-rb_my') }); await one(`${part} كعكةٌ مزوَّرة`, `/my/paper/order/${o1}/${part}`, { cookie: 'rb_my=' + tok('in') })
    for (const lang of ['ar', 'en']) { await one(`${part} لغةُ الصفحة ${lang}`, `/my/paper/invoice/${i1}/${part}`, { cookie: `${CK('in')}; rb_my_lang=${encryptLaravelCookie('rb_my_lang', lang, appKey)}` }) }
    for (const p of [`/my/paper/quote/1/${part}`, `/my/paper/order/0/${part}`, `/my/paper/order/abc/${part}`]) await one(`${part} قيدُ المسار ${p}`, p, { cookie: CK('in') })
  }
  await one('تنزيل', `/my/paper/order/${o1}/pdf?download=1`, { cookie: CK('in') }); await one('تنزيلُ فاتورة', `/my/paper/invoice/${i1}/pdf?download=1`, { cookie: CK('in') })
  // العدّادُ نفسُه: 120 في الدقيقة لكلّ عنوان
  await q("update businesses set site_slug = 'c15-moved' where id = 5"); await one('بوّابةٌ لم يعد عنوانُها للمتجر', `/my/paper/order/${o1}/pdf`, { cookie: CK('in') }); await q("update businesses set site_slug = 'ribbon' where id = 5")
  for (const b of [L, N]) { await reset(); let s = 0; for (let i = 0; i < 121; i++) { s = (await get(b, `/my/paper/order/999999/sheet`, { cookie: CK('in') })).status; if (i === 119 && s !== 404) said.push(`✗ العدّاد ${b} الطلب 120 = ${s}`) } if (s !== 429) { fail++; said.push(`✗ العدّاد ${b} الطلب 121 = ${s}`) } else pass++ }
  console.log('الحالات', JSON.stringify(TEXT))
} finally {
  await q('delete from document_links where id > $1', [base0.l]); await q("delete from cache where key like '%ribbon-portal-paper%'"); for (const [t, id] of made.reverse()) await q(`delete from ${t} where id = $1`, [id]); await q('update businesses set site_slug = $1 where id = 5', [slug])
}
console.log(said.join('\n')); console.log(`C15-PORTAL ${fail ? 'FAIL' : 'PASS'} pass=${pass} fail=${fail} · منها ${tail} يزيد فيها mPDF صفحةً لرمز QR وحده`); await db.end(); process.exit(fail ? 1 : 0)
