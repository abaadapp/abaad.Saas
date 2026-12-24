// C6 — الصفحاتُ العامّة على مستوى الكعكة بمشغّل C10 (c10/runner.mjs): زائرٌ بلا جلسة يفتح ويوقّع ويقيّم على Laravel ثمّ Node من لقطةٍ واحدة؛ الردُّ وكلُّ كعكةٍ بعد فكّها وصفُّ الجلسة وكلُّ جدولٍ والكاش.
//   node c6/public.mjs [جزء من الاسم | --mutants]
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { OUT, POC } from './lib.mjs'
import { mutate } from './node.mjs'
import { L, N, q, state, world } from './world.mjs'
// اسما ملفّي التوقيع والورقة عشوائيّان، وبايتاتُ PDF محرّكان: يُسمّيان في مشغّل C10 كما يُسمّي سائر العشوائيّ
const source = readFileSync(resolve(POC, 'c10/runner.mjs'), 'utf8'), anchor = "    .replace(/\\$2[aby]\\$"
if (!source.includes(anchor)) throw new Error('تبدّل c10/runner.mjs')
const file = resolve(OUT, 'visitor.mjs')
// ومفتاحُ العدّاد: Laravel «|العنوان» لمسارٍ بلا نطاق، وبابُ C10 «المضيف|العنوان» (PROGRESS-C6 §7) — عدّادٌ لكلّ نظام، والحدُّ نفسُه
const mine = createHash('sha1').update('127.0.0.1|127.0.0.1').digest('hex'), theirs = createHash('sha1').update('|127.0.0.1').digest('hex')
writeFileSync(file, source.replace(anchor, "    .replace(/\\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d(?!:)/g, (m) => (Math.abs(Date.parse(m.replace(' ', 'T') + ':00+04:00') - Date.now()) < 180000 ? '«الدقيقة»' : m))\n" + `    .replace(/${mine}|${theirs}/g, '«عدّاد»')\n` + "    .replace(/(signature|signed)-[A-Za-z0-9]{16,24}/g, '$1-«ملف»')\n" + anchor).replace(/(from |import\()'(\.\.?\/)/g, (_, a, b) => `${a}'${b === './' ? '../../c10/' : '../../'}`))
const { run } = await import(file)
const want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', { deflateSync, crc32 } = await import('node:zlib')
/** PNG صحيحٌ بأبعادٍ مطلوبة */
function png(width, height) {
  const chunk = (type, data) => { const head = Buffer.from(type), size = Buffer.alloc(4), sum = Buffer.alloc(4); size.writeUInt32BE(data.length); sum.writeUInt32BE(crc32(Buffer.concat([head, data]))); return Buffer.concat([size, head, data, sum]) }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr.set([8, 2, 0, 0, 0], 8)
  const rows = Buffer.alloc((width * 3 + 1) * height); for (let i = 0; i < rows.length; i += 7) if (i % (width * 3 + 1)) rows[i] = i % 251
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]).toString('base64')
}
const SIGN = png(200, 80)
const scenarios = (id) => {
  const S = [], add = (name, steps, more = {}) => S.push({ name, steps: [steps].flat(), ...more }), json = { 'Accept': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }
  const open = (path, more) => ({ path, ...more }), post = (path, form, more) => ({ method: 'POST', path, form, referer: path, ...more })
  const Q = 'Q'.repeat(48), E = 'E'.repeat(48), first = id.invoices[0].token
  // ── ورقتان برمزيهما ──
  add('q/عربيّ وإنجليزيّ وزيارتان', [open(`/q/${Q}`), open(`/q/${E}`), open(`/q/${Q}`)])
  add('q/رمزٌ لا يُعرف ومنتهٍ وملغى', [open(`/q/${'z'.repeat(48)}`), { sql: "update signup_request_documents set token_expires_at = now() - interval '1 day'" }, open(`/q/${Q}`), { sql: "update signup_request_documents set token_expires_at = now() + interval '1 day', token_revoked_at = now()" }, open(`/q/${Q}`)])
  add('q/رمزٌ قصير', open('/q/abc'))
  for (const [n, x] of id.invoices.entries()) add(`pi/فاتورة ${n}`, open(`/pi/${x.token}`))
  add('pi/ملغاةٌ ومنتهية', [{ sql: 'update invoices set share_revoked_at = now()' }, open(`/pi/${first}`), { sql: "update invoices set share_revoked_at = null, share_expires_at = now() - interval '1 day'" }, open(`/pi/${first}`), open(`/pi/${'9'.repeat(48)}`)])
  add('pi/JSON وجلسةُ لغة', [open(`/pi/${first}`, { headers: json }), open(`/pi/${'9'.repeat(48)}`, { headers: json })])
  add('حدُّ المعدّل', [...Array.from({ length: 4 }, () => open(`/q/${Q}`)), { sql: "update cache set value = 'i:60;' where key like '%signup-quote%' and key not like '%:timer'" }, open(`/q/${Q}`), open(`/pi/${first}`)])
  // ── الورقةُ برمزها ‎/i‎: كلُّ فاتورةٍ بحالها ولغةِ ورقتها، وكلُّ طلب ──
  const P = (k, x) => k + String(x).padStart(21, '0'), linked = { sql: `insert into document_links (business_id, linkable_type, linkable_id, token, created_at, updated_at) select business_id, 'App\\Models\\CustomerInvoice', id, 'I' || lpad(id::text, 21, '0'), now(), now() from customer_invoices union all select business_id, 'App\\Models\\Order', id, 'O' || lpad(id::text, 21, '0'), now(), now() from orders order by 2, 3` }
  const paper = (sql, pick) => [{ sql: 'delete from document_links' }, linked, ...sql.map((x) => ({ sql: x })), ...pick.map((t) => open(`/i/${t}`))], lang = (v) => [`delete from settings where business_id = 1 and key = 'invoice_language'`, `insert into settings (business_id, key, value) values (1, 'invoice_language', '${v}')`]
  const all = id.customerInvoices.map((x) => P('I', x)), sold = Object.values(id.orders).map((o) => P('O', o.id))
  for (let i = 0; i < all.length; i += 6) add(`i/فواتير ${i / 6 + 1}`, paper([], all.slice(i, i + 6)))
  for (const l of ['en', 'both', 'ar']) add(`i/ورقةٌ بلغة ${l}`, paper(lang(l), [...all.slice(0, 3), sold[0]]))
  add('i/الطلبات', paper([], sold))
  add('i/طلبٌ بكلّ تفاصيله', paper([`update orders set discount = 1.115, tax = 0.476, delivery_fee = 2, notes = 'ملاحظة <b>&', payment_method = 'نقدي' where number like 'C6-R-%'`], sold))
  add('i/ورقةٌ حُذف طلبُها', paper([`delete from order_items where order_id = ${id.orders.done.id}`, `delete from orders where id = ${id.orders.done.id}`], [sold[0], sold[1], P('I', 999999)]))
  add('i/اشتراكٌ منتهٍ وعملةٌ أخرى وبلا ضريبة', paper([`update businesses set status = 'منتهي', ends_at = '2026-01-01' where id = 1`, `update currencies set symbol = 'AED', code = 'AED' where business_id = 1`, 'update customer_invoices set tax_total = 0 where business_id = 1'], [...all.slice(0, 2), ...sold.slice(0, 2)]))
  add('i/رمزٌ لا يُعرف وقصيرٌ وJSON', [...paper([], []), open(`/i/${'z'.repeat(22)}`), open(`/i/${all[0]}`, { headers: json }), open(`/i/${'z'.repeat(22)}`, { headers: json })])
  // ── التوقيع ──
  // أسماءُ حقول القالب كما ينشرها نموذجُه؛ والموقَّعُ منها ما اكتملت حقولُه
  const answers = (form) => Object.fromEntries((form?.sections ?? []).flatMap((x) => x.parts).filter((f) => f.by === 'client').flatMap((f) => (f.kind === 'table' ? f.rows.slice(0, 2).flatMap((_, r) => f.types.map((_, c) => [`answers[${f.k}][${r}][${c}]`, c ? 'نصّ & <x>' : '1'])) : [[`answers[${f.k}]`, f.kind === 'yesno' ? 'yes' : f.type === 'tel' ? '+968 9123 4567' : 'قيمة & <x>']])))
  const client = { 'client[name]': 'سالم الهنائي', 'client[biz]': 'زهور الريان', 'client[phone]': '91234567', 'client[email]': 'a@b.om', 'client[cr]': '123', 'client[addr]': 'صحار', 'client[address]': 'صحار', 'client[org]': 'الريان', 'client[person]': 'سالم', 'client[store]': 'زهور', 'client[wa]': '91234567' }
  for (const [slug, d] of Object.entries(id.forms)) {
    const page = `/sign/${d.token}`, body = { ...client, ...answers(d.form), agree: '1', signature: SIGN, signer_role: 'المالك' }
    add(`sign/${slug} يُفتح مرّتين`, [open(page), open(page)])
    add(`sign/${slug} ناقصٌ ثمّ يوقَّع ثمّ يُفتح`, [open(page), post(page, { ...client, 'agree': '1', 'signature': SIGN, 'client[name]': '', 'answers[org]': '' }), open(page), post(page, body), open(page), post(page, body), { cookies: { abaad_signed_copy: null } }, open(page)])
  }
  for (const lang of ['ar', 'en']) {
    const page = `/sign/${id[lang].token}`, body = { 'client[name]': 'سالم الهنائي', 'signer_role': 'المالك', 'agree': '1', 'signature': SIGN }
    add(`sign/موحَّدة ${lang} تُفتح`, [open(page), open(page)])
    add(`sign/موحَّدة ${lang} بـJSON`, [open(page), post(page, body, { headers: json }), open(page), post(page, body, { headers: json })])
    add(`sign/موحَّدة ${lang} بنموذجٍ عاديّ`, [open(page), post(page, body), open(page), post(page, body), open(page)])
    add(`sign/موحَّدة ${lang} ناقصة`, [open(page), post(page, {}), open(page), post(page, { ...body, signer_role: '   ' }), post(page, { ...body, 'client[name]': '' }), open(page), post(page, { ...body, agree: '0', signer_role: 'x'.repeat(121) }, { headers: json }), post(page, {}, { headers: json })])
  }
  const page = `/sign/${id.ar.token}`, whole = { 'client[name]': 'سالم', 'signer_role': 'المالك', 'agree': 'on', 'signature': SIGN }
  add('sign/يوقَّع هنا ويصدّقه Laravel', [open(page), post(page, whole), open(page, { on: 'laravel' }), { sql: "delete from cache where key like '%sign-%'" }])
  // حدُّ التوقيع عشرةٌ في الدقيقة: كلُّ أربعةٍ في سيناريو كي لا يجيب عنها 429
  for (const [n, some] of [['نصٌّ وصيغة', ['نصّ', 'data:image/png;base64,AAAA', 'data:image/jpeg;base64,' + SIGN.slice(22), 'data:image/png;base64,***']], ['أبعادٌ وبتر', [png(10, 10), png(4100, 20), png(200, 10), SIGN.slice(0, 22 + 80)]]])
    add(`sign/توقيعٌ لا يصحّ: ${n}`, [open(page), ...some.flatMap((signature) => [post(page, { ...whole, signature }), post(page, { ...whole, signature }, { headers: json })])])
  add('sign/منتهيةٌ وملغاة', [{ sql: `update platform_documents set expires_at = now() - interval '1 day' where id = ${id.ar.id}` }, open(page), post(page, whole), { sql: `update platform_documents set expires_at = null, status = 'ملغى', cancelled_at = now() where id = ${id.ar.id}` }, open(page), post(page, whole, { headers: json })])
  add('sign/بلا رمز CSRF ورمزٌ لا يُعرف', [post(page, whole, { csrf: false }), open(`/sign/${'x'.repeat(32)}`), open(page), post(`/sign/${'x'.repeat(32)}`, whole)])
  add('sign/توقيعان معًا', [open(page), { parallel: [post(page, whole, { headers: json }), post(page, whole, { headers: json })] }], { invariant: async ({ q: ask, replies }) => { const s = replies.slice(1).map((r) => r.status).sort().join(), [{ n }] = await ask(`select count(*) n from activity_logs where subject_id = ${id.ar.id} and description like 'وقّع العميل%'`); return s === '200,409' && Number(n) === 1 ? null : `${s} ${n}` } })
  // ── بابُ الرأي ──
  const R = (k) => `/r/${id.orders[k].token}`, [one, two] = id.orders.done.items
  add('r/طلبٌ بصنفين: رأيٌ لكلّ صنف', [open(R('done')), post(R('done'), { rating: 5, comment: 'جميل & <b>', order_item_id: one }), open(R('done')), post(R('done'), { rating: 1, order_item_id: one }), post(R('done'), { rating: 2, comment: '', order_item_id: two }), open(R('done')), open(R('done'))])
  add('r/ينتهي بالكتابة', [open(R('done')), post(R('done'), { rating: 5, order_item_id: one })])
  add('r/رأيٌ في الطلب كلِّه', [open(R('bare')), post(R('bare'), { rating: 4, comment: 'شكرًا' }), open(R('bare')), post(R('bare'), { rating: 3 }), open(R('bare'))])
  add('r/خاطئة', [open(R('done')), post(R('done'), { rating: 9, comment: 'x'.repeat(2001), order_item_id: one }), open(R('done')), post(R('done'), {}), open(R('done')), post(R('done'), { rating: 'x', order_item_id: 'y' }, { headers: json }), post(R('done'), { rating: 3, order_item_id: 999999 }), post(R('bare'), { rating: 0 }), open(R('bare'))])
  add('r/لم يصل ورمزٌ لا يُعرف', [open(R('open')), post(R('open'), { rating: 5 }), open(`/r/${'z'.repeat(22)}`), open('/r/short')])
  add('r/رأيان معًا للصنف نفسه', [open(R('done')), { parallel: [post(R('done'), { rating: 5, order_item_id: one }), post(R('done'), { rating: 5, order_item_id: one })] }])
  add('r/حدُّ الكتابة', [open(R('bare')), post(R('bare'), { rating: 5 }), { sql: "update cache set value = 'i:10;' where value ~ '^i:[0-9]{1,2};$'" }, post(R('bare'), { rating: 5 }), post(R('bare'), { rating: 5 }, { headers: json })])
  return S
}
const F = 'public.ts', MUTANTS = [
  [F, 'for (const c of cookies) set(w, c)', '', 'JSON'], [F, "'httponly', 'samesite=lax'", "'samesite=lax'", 'عاديّ'], [F, '`path=${path}`', "'path=/'", 'عاديّ'], [F, '{ [PlatformDocument.COPY_COOKIE]: copy }', '{}', 'عاديّ'],
  [F, "view.with('errors', errors)", "view.with('errors', new ErrorBag({}))", 'خاطئة'], [F, 'for (const [k, v] of Object.entries(flashed)) w.session.flash(k, v)', '', 'JSON'], [F, 'const kept = { ...flashed,', 'const kept = {', 'عاديّ'], [F, '...out.flash, ', '', 'r/ينتهي'],
  [F, "...(out.input && {", '...(false && {', 'ناقصٌ'], [F, '...(messages && {', '...(false && {', 'ناقصة'], [F, 'flashed = request.flashed ?? {}', '', 'عاديّ'], [F, "...headers, 'content-type': type", "'content-type': type", 'الترويسات'],
  [F, 'new PublicDocumentController().show(token)', "new PublicDocumentController().show(token.replace(/^O/, 'I'))", 'i/الطلبات'],
  ['render/request.ts', "Buffer.from(agent, 'latin1').toString('utf8')", 'agent', 'عاديّ'], ['render/request.ts', 'return this.real.expectsJson()', 'return false', 'JSON'],
  ['render/runtime.ts', "if (!(at instanceof R.PArr) || !at.has(part)) return fallback\n      at = at.get(part)", "if (!(at instanceof R.PArr) || !at.has(part)) return fallback\n      at = at.get(part) ?? fallback", 'ناقصٌ'], ['render/runtime.ts', 'width < 50 || height < 20 ||', '', 'توقيعٌ لا'], ['render/runtime.ts', '|| width > 4000 || height > 2000', '', 'توقيعٌ لا'], ['render/runtime.ts', 'png.length < 100 ||', '', 'توقيعٌ لا'],
  ['render/runtime.ts', "if (Object.hasOwn(p, 'fqcn') && p.fqcn === name) return true", '', 'JSON'], ['render/runtime.ts', "Object.hasOwn(this.messages, R.s(field))", 'false', 'خاطئة'], ['render/contention.ts', "e?.code === '23505'", 'false', 'r/رأيان,r/طلبٌ'], ['render/runtime.ts', 'autocomplete="off">`', '>`', 'تُفتح'],
]
/** كلُّ ترويسةٍ كما وصلت، عدا ما يضيفه خادمُ PHP التطويريّ وإطارُ Adonis (‎x-request-id‎) والنقلُ نفسُه والكعكات (تُقارَن في السيناريوهات) */
const SKIP = new Set(['date', 'server', 'host', 'connection', 'keep-alive', 'transfer-encoding', 'content-length', 'x-powered-by', 'x-request-id', 'set-cookie', 'etag', 'vary'])
const pagesOf = (id) => [['q', `/q/${'Q'.repeat(48)}`], ['q مجهول', `/q/${'z'.repeat(48)}`], ['pi', `/pi/${id.invoices[0].token}`], ['sign', `/sign/${id.forms['store-setup'].token}`], ['sign موحَّدة', `/sign/${id.ar.token}`], ['sign مجهول', `/sign/${'z'.repeat(32)}`], ['r', `/r/${id.orders.done.token}`]]
async function headers(path) {
  const [l, m] = await Promise.all([L, N].map(async (b) => { await q("delete from cache where key like '%:timer' or value ~ '^i:'"); const r = await fetch(b + path); await r.arrayBuffer(); return Object.fromEntries([...r.headers].filter(([k]) => !SKIP.has(k) && !k.startsWith('x-ratelimit')).map(([k, v]) => [k, v.toLowerCase()])) }))
  return [...new Set([...Object.keys(l), ...Object.keys(m)])].filter((k) => l[k] !== m[k]).map((k) => `${k}: L=${l[k]} N=${m[k]}`)
}
const SEAL = { 'x-frame-options': 'SAMEORIGIN', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' }
let bad = 0, n = 0
await world([], async () => {
  const p = spawnSync('php', [resolve(POC, 'c6/seed_public.php')], { encoding: 'utf8', maxBuffer: 1 << 27 })
  if (p.status !== 0) throw new Error('c6/seed_public.php: ' + (p.stderr + p.stdout).slice(-2500))
  await state.dropBaseline(); await state.createBaseline()
  const ids = JSON.parse(p.stdout.trim().split('\n').at(-1))
  ids.customerInvoices = (await q('select id from customer_invoices order by id')).map((r) => Number(r.id))
  const all = scenarios(ids)
  if (process.argv.includes('--mutants')) return void (bad = await mutate(MUTANTS, async (scope) => { for (const def of all.filter((d) => scope.split(',').some((w) => d.name.includes(w)))) if ((await run(def)).diffs.length) return def.name; if (scope === 'الترويسات') for (const [name, path] of pagesOf(ids)) if ((await headers(path)).length) return 'ترويسات ' + name; return false }))
  for (const def of all.filter((d) => d.name.includes(want))) {
    const r = await run(def); n++
    // ترويساتُ الأمان على كلّ ردٍّ بلا استثناء (قرارُ المالك 2026-12-24، ج٤-٩): ما يغفله Laravel في 419 و429 يجب أن يحمله Node
    r.diffs = r.diffs.filter((d) => !(SEAL[d.path?.replace('header.', '')] && d.laravel === '«absent»' && d.node === SEAL[d.path.replace('header.', '')]))
    r.n?.replies.flat().forEach((x) => { for (const [k, v] of Object.entries(SEAL)) if (x.headers && x.headers[k] !== v) r.diffs.push({ path: `${x.status} بلا ترويسة الأمان ${k}`, laravel: v, node: x.headers[k] }) })
    if (r.diffs.length) bad++
    console.log(`${r.diffs.length ? 'FAIL' : 'PASS'}  ${def.name} [${r.status}]`)
    if (process.argv.includes('--html')) for (const d of r.diffs.filter((x) => x.path === 'body-html')) { const [a, b] = [r.l, r.n].map((x) => x.replies[d.step].text.replace(/127\.0\.0\.1:\d+/g, 'H').replace(/[A-Za-z0-9]{40}/g, 'T')); let i = 0; while (a[i] === b[i]) i++; console.log('   html', JSON.stringify([a.slice(i - 80, i + 160), b.slice(i - 80, i + 160)])) }
    for (const d of r.diffs.slice(0, 4)) console.log(`   ✗ ${d.step !== undefined ? `#${d.step} ` : ''}${d.path}\n      L ${String(d.laravel).slice(0, 500)}\n      N ${String(d.node).slice(0, 500)}`)
  }
  if (!want || 'الترويسات'.includes(want)) for (const [name, path] of pagesOf(ids)) {
    const d = await headers(path)
    n++; if (d.length) bad++
    console.log(`${d.length ? 'FAIL' : 'PASS'}  الترويسات ${name}${d.map((x) => '\n   ✗ ' + x).join('')}`)
  }
})
if (!process.argv.includes('--mutants')) console.log(`${bad ? 'FAIL' : 'PASS'}  [c6] الصفحاتُ العامّة — ${n} سيناريو، ${bad} مختلف`)
process.exit(bad ? 1 : 0)
