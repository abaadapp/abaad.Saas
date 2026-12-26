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
export const { run } = await import(file)
const want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', { deflateSync, crc32 } = await import('node:zlib')
/** PNG صحيحٌ بأبعادٍ مطلوبة */
function png(width, height) {
  const chunk = (type, data) => { const head = Buffer.from(type), size = Buffer.alloc(4), sum = Buffer.alloc(4); size.writeUInt32BE(data.length); sum.writeUInt32BE(crc32(Buffer.concat([head, data]))); return Buffer.concat([size, head, data, sum]) }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr.set([8, 2, 0, 0, 0], 8)
  const rows = Buffer.alloc((width * 3 + 1) * height); for (let i = 0; i < rows.length; i += 7) if (i % (width * 3 + 1)) rows[i] = i % 251
  return 'data:image/png;base64,' + Buffer.concat([Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]).toString('base64')
}
const SIGN = png(200, 80)
export const scenarios = (id) => {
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
  add('r/رأيٌ في الطلب ثمّ زيارةٌ لاحقة', [open(R('bare')), post(R('bare'), { rating: 4 }), open(R('bare')), open(R('bare')), open(R('bare'))])
  add('r/خاطئة', [open(R('done')), post(R('done'), { rating: 9, comment: 'x'.repeat(2001), order_item_id: one }), open(R('done')), post(R('done'), {}), open(R('done')), post(R('done'), { rating: 'x', order_item_id: 'y' }, { headers: json }), post(R('done'), { rating: 3, order_item_id: 999999 }), post(R('bare'), { rating: 0 }), open(R('bare'))])
  add('r/لم يصل ورمزٌ لا يُعرف', [open(R('open')), post(R('open'), { rating: 5 }), open(`/r/${'z'.repeat(22)}`), open('/r/short')])
  add('r/رأيان معًا للصنف نفسه', [open(R('done')), { parallel: [post(R('done'), { rating: 5, order_item_id: one }), post(R('done'), { rating: 5, order_item_id: one })] }])
  add('r/حدُّ الكتابة', [open(R('bare')), post(R('bare'), { rating: 5 }), { sql: "update cache set value = 'i:10;' where value ~ '^i:[0-9]{1,2};$'" }, post(R('bare'), { rating: 5 }), post(R('bare'), { rating: 5 }, { headers: json })])
  // ── ما كشفته الطفرات: ورقةُ طلبٍ ببنودٍ مخصَّصة وإضافاتٍ وكرتٍ، وفاتورتُه الآجلة ──
  const done = id.orders.done.id, fresh = [`delete from customer_invoice_orders where order_id = ${id.orders.done.id}`, 'delete from order_item_addons'], [i1, i2] = id.orders.done.items, sale = (name, sql, ...langs) => add(`i/بنودُ الطلب: ${name}`, langs.length ? langs.flatMap((l) => paper([...lang(l), ...fresh, ...sql], [P('O', done)])) : paper([...fresh, ...sql], [P('O', done)])), custom = (item, v) => `update order_items set product_id = null, custom_details = '${JSON.stringify(v)}' where id = ${item}`
  const addon = (item, name, qty, unit, total, en = 'null') => `insert into order_item_addons (order_item_id, name, name_en, unit_price, quantity, total) values (${item}, '${name}', ${en}, ${unit}, ${qty}, ${total})`
  sale('مخصَّصٌ قديمٌ وجديد', [custom(i1, { flower_value: 5, colors: ['أحمر', ' ', 'أبيض'], packaging_label: 'صندوق', florist_notes: 'للمنسّق وحده' }), custom(i2, { v: 2, template: { name: 'باقة', name_en: 'Bouquet' }, base_label: { label: 'أساس', label_en: 'Base' }, base_value: 4, fields: [{ label: 'اللون', label_en: 'Colour', internal: false, values: [{ label: 'أحمر', label_en: 'Red' }, { label: ' ' }] }, { label: 'سرّ', internal: true, values: [{ label: 'لا يُطبع' }] }, { label: 'فارغ', values: [] }, { label: 'بلا قيم' }] })], 'ar', 'en')
  sale('مخصَّصٌ بلا شيء', [custom(i1, {}), custom(i2, { v: 2 })])
  sale('مخصَّصٌ بنصٍّ وقائمةٍ فارغة', [custom(i1, { colors: 'أحمر', packaging_label: ['كرتون'], florist_notes: '' }), custom(i2, { colors: [], packaging_label: null })])
  sale('إضافاتٌ مسعّرةٌ ومضمَّنة', [`update order_items set addons_total = 3 where id = ${i1}`, addon(i1, 'تغليف', 2, 1, 2, "'Wrap'"), addon(i1, 'كرت', 1, 1, 1), `update order_items set addons_total = 5 where id = ${i2}`, addon(i2, 'بالون', 1, 1, 1)], 'ar', 'en')
  sale('إضافاتٌ بلا ثمن', [addon(i1, 'تغليف', 3, 0, 0), addon(i2, 'كرت', 1, 2, 2)])
  const card = (channel, message, a, b = '') => [`update orders set channel = '${channel}', card_message = E'${message}' where id = ${done}`, `update order_items set note = E'${a}' where id = ${i1}`, `update order_items set note = E'${b}' where id = ${i2}`]
  for (const [n, sql] of [['صنفُه كرتٌ مُعلَّم', [`update products set is_gift_card = true where id = (select product_id from order_items where id = ${i1})`, ...card('website', '', 'رسالةُ الكرت')]], ['رسالةٌ كاملة', card('website', 'كل عام', 'كل عام', 'كل')], ['أوّلُ رسالتين وآخرُهما', card('website', 'أ\\n\\nب', 'أ', 'ب')], ['أوسطُ ثلاث', card('website', 'أ\\n\\nج\\n\\nب', 'ج', 'ج ب')], ['من الصندوق', card('pos', 'كل عام', 'كل عام')], ['بلا رسالة', card('website', '', 'كل عام')]])
    sale(`كرتٌ ${n}`, [...sql, 'update products set tracks_stock = false']), n === 'رسالةٌ كاملة' && sale('كرتٌ لصنفٍ يُعدّ في المخزون', [...sql, 'update products set tracks_stock = true'])
  sale('وملاحظةُ المنتج مفتوحة', ['update businesses set order_notes_and_edits_enabled = true', `update orders set notes = 'ملاحظةُ الطلب' where id = ${done}`, `update order_items set note = 'ملاحظةُ البند' where id = ${i1}`], 'ar', 'en'); sale('وملاحظةُ المنتج مفتوحةٌ بلا نصّ', ['update businesses set order_notes_and_edits_enabled = true', 'update orders set notes = null'])
  for (const [n, v] of [['مسمّاة', "'birthday'"], ['من المتجر', "'تخرّج'"], ['فارغة', "' '"]]) sale(`ومناسبتُه ${n}`, [`update orders set occasion_type = ${v}, card_message = 'كل عام', is_gift = true where id = ${done}`], 'ar', 'en')
  const billed = (terms, due, more = []) => [`update orders set customer_id = (select min(id) from customers where business_id = 1), notes = 'سطر' where id = ${done}`, `insert into customer_invoice_orders (customer_invoice_id, order_id) select min(id), ${done} from customer_invoices where business_id = 1 and status = 'صادرة'`, `update customer_invoices set payment_terms_days = ${terms}, due_at = ${due} where business_id = 1`, ...more]
  sale('وفاتورتُه الآجلة', billed(30, "'2027-01-20'"), 'ar', 'en'); sale('وفاتورتُه مستحقّةٌ فورًا', billed(0, 'issued_at')); sale('وفاتورتُه بلا شروط', billed('null', 'null')); sale('وعميلُه بلا هاتف', billed(30, 'null', ['update customers set phone = null'])); sale('وفاتورتُه ملغاة', billed(30, 'null', ["update customer_invoices set status = 'ملغاة'"]))
  // ── ورقةُ المنصّة: تصميمُها المجمَّد، أو الحيُّ حين لا تصميمَ في اللقطة ──
  const papered = id.invoices.at(-1), PI = open(`/pi/${papered.token}`), paidUp = `update invoices set status = 'مدفوعة' where id = ${papered.id}`, put = (path, v) => `update invoices set paper = jsonb_set(paper::jsonb, '{${path}}', '${JSON.stringify(v).replaceAll("'", "''")}') where id = ${papered.id}`, cut = `update invoices set paper = paper::jsonb #- '{paper,design}' where id = ${papered.id}`
  const platform = (more) => [`delete from settings where business_id is null and key in (${Object.keys(more).map((k) => `'${k}'`)})`, ...Object.entries(more).map(([k, v]) => `insert into settings (business_id, key, value) values (null, '${k}', '${v}')`)]
  const pi = (name, ...sql) => add(`pi/ورقة: ${name}`, [paidUp, ...sql.flat()].map((x) => ({ sql: x })).concat(PI))
  writeFileSync(resolve(POC, 'laravel-ref/storage/app/public/c6-logo.gif'), Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64')) // القرصُ واحدٌ للنظامين
  const DATA = 'data:image/png;base64,AAAA', live = (more) => [cut, ...platform(more)]
  pi('كما جُمِّدت'); pi('غيرُ مدفوعة', `update invoices set status = 'غير مدفوعة' where id = ${papered.id}`); pi('بلا مقابل', `update invoices set amount = 0 where id = ${papered.id}`, put('quote,total', 0)); pi('بالإنجليزيّة', put('language', 'en')); pi('بلا لغة', `update invoices set paper = paper::jsonb - 'language' where id = ${papered.id}`)
  pi('لقطةٌ أقدمُ من الورق', put('paper,version', 1))
  pi('خصمٌ وضريبةٌ ورسومُ تأسيس', put('quote,discount', { type: 'amount', value: 1, amount: 1 }), put('quote,tax', { rate: 5, amount: 0.445, applicable: true }), put('quote,renewal_breakdown', { cycle: 'monthly', plan: 25, one_time: 3, addons: [{ name: 'خدمة', quantity: 2, amount: 4 }, { name: 'أخرى', quantity: 1, amount: 2 }], custom: [{ name: 'مخصّص', quantity: 3, amount: 1 }, { name: 'مفرد', quantity: 1, amount: 1 }], total: 33 }), put('paper,design,vat_rate', 5), put('paper,design,seller,vat_number', 'OM9'))
  pi('سطران وتفاصيلُ العميل', put('quote,lines', [{ type: 'plan', name: 'باقة-طويلةُ-الاسم_جدًّا', quantity: 1, unit: 5, total: 5 }, { type: 'addon', name: 'اسمٌبلافراغٍيطولأكثرمنستةعشرحرفًا', quantity: 2, unit: 2.45, total: 4.9 }, { type: 'discount', name: 'خصم', quantity: 1, unit: 0, total: 0 }]), put('customer,vat_number', 'V1'), put('customer,cr', 'C1'), put('customer,address', 'شارع'), put('revision', 3), put('custom', true), put('notes', 'اتّفقنا'), put('quote,features', [{ label: 'ميزة' }, { label: '' }]), put('quote,limits', [{ label: 'مستخدمون', value: 3, unlimited: false }, { label: 'فروع', value: null, unlimited: true }]))
  pi('رسومُ استخدامٍ وبنك', put('quote,usage', [{ name: 'رسائل', rate: 0.01, per: 'رسالة' }, { name: 'بلا وحدة', rate: 1, per: null }]), put('paper,design,bank', { bank: 'بنك', name: 'حساب', number: '123', iban: 'OM1' }), put('paper,design,payment_instructions', 'حوّل'), put('paper,design,footer', 'شكرًا'), put('paper,design,design,header', 'رأس'))
  pi('بنكٌ ناقصٌ وعملةٌ أخرى', put('quote,currency', 'USD'), put('paper,design,bank', { iban: 'OM1' })); pi('بنكٌ مخفيّ', put('paper,design,bank', { bank: 'بنك' }), put('paper,design,design,show_bank', false), put('paper,design,design,show_notes', false), put('notes', 'x'))
  pi('أسماءُ البائع', put('paper,design,design,display_name', 'اسمٌ مختار')); pi('بلا اسمٍ تجاريّ', put('paper,design,seller,trade_name', '')); pi('بلا اسمٍ إلّا التطبيق', put('paper,design,seller,trade_name', ''), put('paper,design,seller,legal_name', '')); pi('شعارٌ مجمَّدٌ ومخفيّ', put('paper,design,logo', DATA)); pi('شعارٌ مخفيّ', put('paper,design,logo', DATA), put('paper,design,design,show_logo', false))
  pi('تصميمٌ حيّ', cut); pi('تصميمٌ حيٌّ مضبوط', live({ platform_invoice_language: 'en', platform_invoice_display_name: 'أبعاد', platform_invoice_primary: '#ff0000', platform_invoice_accent: '#00ff00', platform_invoice_footer: 'ذيل', platform_invoice_payment_instructions: 'ادفع', platform_invoice_show_logo: '0', platform_invoice_show_bank: '1', platform_invoice_show_vat_no: '0', platform_invoice_font_scale: 'كبير', billing_bank_name: 'بنك', billing_bank_iban: 'OM5', billing_logo: DATA, app_name: 'اسمُ المنصّة' }))
  pi('تصميمٌ حيٌّ من إعدادات الوثائق', live({ signup_quote_language: 'en', signup_quote_footer: 'ذيلُ الوثائق', invoice_payment_methods: 'نقدًا', platform_vat_rate: '5', billing_vat_number: 'OM7', platform_invoice_show_vat_no: '0', platform_invoice_show_logo: '', billing_logo: DATA, platform_invoice_font_scale: 'لا يُعرف' })); pi('شعارٌ بملفٍّ على القرص', live({ billing_logo: 'c6-logo.gif' })); pi('شعارٌ بملفٍّ غائب', live({ billing_logo: 'x/none.png' })); pi('إعداداتٌ فارغة', live({ app_name: ' ', billing_logo: ' ', platform_vat_rate: '' }))
  add('pi/رابطٌ أُلغي بلا رمز', [paidUp, `update invoices set share_token_enc = null, share_revoked_at = now() where id = ${papered.id}`].map((x) => ({ sql: x })).concat(PI, { sql: `update invoices set share_revoked_at = null where id = ${papered.id}` }, PI))
  // ولقطةُ الوثيقة المبدئيّة قبل حقل اللغة، وبلا تصميم
  const quoted = (path, v) => `update signup_request_documents set snapshot = ${v === undefined ? `snapshot::jsonb #- '{${path}}'` : `jsonb_set(snapshot::jsonb, '{${path}}', '${JSON.stringify(v)}')`}`
  for (const [n, limits] of [['عربيّة', [{ label: 'مستخدمون', value: 3, unlimited: false }]], ['لاتينيّة', [{ label: 'Users', value: 3, unlimited: false }, { label: 'Branches', value: null, unlimited: true }]], ['بلا حدود', []]]) add(`q/لغةُ لقطةٍ قديمة: ${n}`, [{ sql: quoted('language') }, { sql: quoted('quote,limits', limits) }, open(`/q/${Q}`), open(`/pi/${first}`)])
  add('q/بلا تصميمٍ مجمَّد', [{ sql: quoted('paper,design') }, open(`/q/${Q}`), open(`/q/${E}`), open(`/pi/${first}`)])
  // ── ملحقٌ برمزه: كما صدر، وتبدّل طلبُه أو فاتورتُه ──
  const AD = 'A'.repeat(32), addendum = (name, ...sql) => add(`sign/ملحق: ${name}`, [{ sql: `update platform_documents set token_hash = '${createHash('sha256').update(AD).digest('hex')}' where kind = 'addendum'` }, ...sql.map((x) => ({ sql: x })), open(`/sign/${AD}`), open(`/sign/${AD}`), post(`/sign/${AD}`, { 'client[name]': 'سالم', 'signer_role': 'المالك', 'agree': '1', 'signature': SIGN }), open(`/sign/${AD}`)]), ownInvoice = (select) => `update platform_documents set order_ids = '[]', source_hash = ${select} where kind = 'addendum'`
  addendum('كما صدر'); addendum('أُلغيت فاتورتُه', `update invoices set status = 'ملغاة' where id = ${papered.id}`); addendum('أُلغي طلبُه', "update addon_orders set status = 'cancelled'"); addendum('تغيّر سعرُ طلبه', 'update addon_orders set amount = amount + 1'); addendum('بلا بصمة', "update platform_documents set source_hash = null where kind = 'addendum'", 'update addon_orders set amount = amount + 1'); addendum('لتغيير باقةٍ وبصمتُه غيرُها', ownInvoice("repeat('0', 64)")); addendum('لتغيير باقةٍ بلا بصمة', ownInvoice('null')); addendum('بلا فاتورةٍ ولا طلبات', ownInvoice("repeat('0', 64)"), "update platform_documents set invoice_id = null where kind = 'addendum'")
  const signedPage = `/sign/${id.shop.token}`, hashed = (v) => ({ sql: `update platform_documents set content_hash = ${v} where id = ${id.shop.id}` })
  add('sign/موقَّعةٌ تُفتح وقد عُبث بها', [open(signedPage), hashed("repeat('0', 64)"), open(signedPage), hashed('null'), open(signedPage)])
  add('sign/موقَّعةٌ عُبث بها بعد أن قُرئت', [open(page), post(page, whole), open(page), { sql: `update platform_documents set content_hash = repeat('0', 64) where id = ${id.ar.id}` }, open(page), { sql: `update platform_documents set content_hash = null where id = ${id.ar.id}` }, open(page), { sql: `update platform_documents set signature_path = 'documents/0/x.png' where id = ${id.ar.id}` }, open(page)])
  add('sign/يوقَّع ومرجعُه صفحةٌ أخرى', [open(page), post(page, whole, { referer: `/q/${Q}` }), open(page), post(page, whole, { referer: `/q/${Q}` })])
  add('sign/سقطت وثيقتُها قبل التوقيع', [{ sql: 'update signup_request_documents set is_current = false' }, open(page), open(page), post(page, whole)])
  // ── نماذجُ المستندات بأشكالٍ: بحقولٍ وحدها، وبلا حقول، وبلا مبلغ، وخاناتٍ مؤشَّرةٍ وجداولَ تصلح ولا تصلح ──
  const shaped = (slug, name, change, more = []) => {
    const d = id.forms[slug], form = structuredClone(d.form); form.sections = form.sections.map((x) => ({ ...x, parts: change(x.parts) }))
    const page = `/sign/${d.token}`, on = { sql: `update platform_documents set form = '${JSON.stringify(form).replaceAll("'", "''")}' where id = ${d.id}` }, body = { ...client, ...answers(form), agree: '1', signature: SIGN }
    add(`sign/نموذج: ${name}`, [on, open(page), ...(more.length ? more : [{}]).flatMap((x) => [post(page, { ...body, ...x }), open(page)])])
  }
  const kinds = (...k) => (parts) => parts.filter((x) => !['field', 'checks', 'table', 'yesno', 'amount'].includes(x.kind) || k.includes(x.kind))
  shaped('store-setup', 'حقولٌ وحدها', kinds('field')); shaped('store-setup', 'جدولٌ وحده', kinds('table')); shaped('store-setup', 'بلا مدخل', kinds()); shaped('store-setup', 'مبلغٌ وحده', kinds('amount')); shaped('payment-integration', 'خاناتٌ وحدها', kinds('checks', 'amount'))
  const long = 'س'.repeat(900), first2 = (k) => id.forms['payment-integration'].form.sections.flatMap((x) => x.parts).find((x) => x.kind === k)?.k
  shaped('payment-integration', 'نصٌّ طويلٌ وفقرة', (parts) => parts.map((x) => (x.k === 'url' ? { ...x, type: 'textarea' } : x)), [{ 'answers[url]': long, 'answers[store]': long }])
  for (const [n, v] of [['مؤشَّرة', { [`answers[${first2('checks')}][0]`]: '1', [`answers[${first2('checks')}][1]`]: '0', [`answers[${first2('checks')}][2]`]: '99', [`answers[${first2('checks')}][3]`]: 'x', [`answers[${first2('checks')}][4]`]: '1' }], ['نصّ', { [`answers[${first2('checks')}]`]: '1' }]]) shaped('payment-integration', `خاناتٌ ${n}`, (x) => x.map((y) => ({ ...y })), [v])
  const tab = id.forms['store-setup'].form.sections.flatMap((x) => x.parts).find((x) => x.kind === 'table')
  if (tab) shaped('store-setup', 'خلايا الجدول', (parts) => parts.map((x) => (x.kind === 'table' ? { ...x, picks: ['نعم', 'لا'], types: ['check', 'pick', 'text'] } : x)), [{ [`answers[${tab.k}][0][0]`]: 'on', [`answers[${tab.k}][0][1]`]: 'نعم', [`answers[${tab.k}][0][2]`]: ' نصّ ', [`answers[${tab.k}][1][0]`]: 'x', [`answers[${tab.k}][1][1]`]: 'ربّما', [`answers[${tab.k}][2]`]: 'نصّ' }])
  // التوقيعُ بحشوه وبلا حشو وبحشوٍ ناقص
  const pads = [200, 201, 202, 203, 204].map((w) => png(w, 80)).filter((x) => x.endsWith('='))
  add('sign/توقيعٌ وحشوُه', [open(page), post(page, { ...whole, signature: pads[0].slice(0, -1) + (pads[0].endsWith('==') ? '' : '==') }), post(page, { ...whole, signature: pads[0].replace(/=+$/, '') }), open(page)])
  add('sign/توقيعٌ بحشوه', [open(page), post(page, { ...whole, signature: pads[0] }), open(page)])
  // بصمةُ ما وُقّع هنا يصدّقها Laravel: كلُّ ما في الورقة، وصورةُ التوقيع، والنموذجُ، والنوع (الصفحةُ لا تعرض صدقَها، فيُسأل عنه مباشرةً)
  const proven = (name, d, body, more = []) => add(`sign/بصمةٌ يصدّقها Laravel: ${name}`, [...more.map((x) => ({ sql: x })), open(`/sign/${d.token}`), post(`/sign/${d.token}`, body)], { invariant: async () => { const p = spawnSync('php', [resolve(POC, 'c6/intact.php'), String(d.id)], { encoding: 'utf8', env: { ...process.env, NODE_OPTIONS: '' } }), out = p.stdout.trim().split('\n').at(-1); return out === 'signed intact' ? null : out || p.stderr.slice(0, 200) } })
  proven('موحَّدة', id.ar, whole); proven('موحَّدةٌ بمبلغ', id.en, whole, [`update platform_documents set amount = 12.5 where id = ${id.en.id}`])
  for (const slug of ['store-setup', 'payment-integration']) proven(`نموذجُ ${slug}`, id.forms[slug], { ...client, ...answers(id.forms[slug].form), agree: '1', signature: SIGN })
  proven('نموذجٌ بلا مبلغ', id.forms['store-setup'], { ...client, ...answers(id.forms['store-setup'].form), agree: '1', signature: SIGN }, [`update platform_documents set amount = null where id = ${id.forms['store-setup'].id}`])
  // عناوينُ أعمدةٍ فارغةٌ ومكتوبة، وبندُ شروطٍ بلا عنوان، وباقةٌ مع مبلغها، ومبلغٌ بلا باقة
  for (const slug of Object.keys(id.forms)) if (id.forms[slug].form?.sections.some((x) => x.parts.some((y) => y.kind === 'cols'))) shaped(slug, `أعمدةٌ بلا عنوانٍ (${slug})`, (parts) => parts.map((x) => (x.kind === 'cols' ? { ...x, cols: x.cols.map((c, i) => ({ ...c, head: i % 2 ? 'عنوان' : '' })) } : x)))
  for (const [n, plan, amount] of [['ومبلغ', true, 7.5], ['بلا مبلغ', true, null], ['غائبةٌ ومبلغ', false, 7.5], ['غائبةٌ بلا مبلغ', false, null]])
    add(`sign/باقةٌ ${n}`, [{ sql: `update platform_documents set form = null, amount = ${amount}, amount_label = 'رسوم', plan = ${plan ? `'{"name":"باقة","cycle_label":"سنويّة","limits":"٣ مستخدمين","price":"10.000","unit":"سنة"}'` : 'null'}, term_starts_on = ${plan && amount ? "'2027-01-01'" : 'null'}, term_ends_on = ${plan && amount ? "'2027-12-31'" : 'null'} where id = ${id.forms['store-setup'].id}` }, open(`/sign/${id.forms['store-setup'].token}`)])
  for (const [n, v] of [['مكتوبة', "'رسومٌ أخرى'"], ['غائبة', 'null']]) add(`sign/باقةٌ وتسميةُ مبلغها ${n}`, [{ sql: `update platform_documents set amount = 7.5, amount_label = ${v} where id = ${id.forms['store-setup'].id}` }, open(`/sign/${id.forms['store-setup'].token}`)])
  add('sign/بنودُ مستندٍ قديمٍ بلا عنوان', [{ sql: `update platform_documents set form = null, terms = '[{"h":"بعنوان","b":"نصّ"},{"h":"","b":"بلا عنوان"}]' where id = ${id.forms['store-setup'].id}` }, open(`/sign/${id.forms['store-setup'].token}`)])
  add('sign/بندُ شروطٍ بلا عنوان', [{ sql: `update platform_documents set composed = (composed::jsonb || '[{"key":"terms:x","type":"terms","code":"x","title":"شروطٌ مضافة","items":[{"h":"","b":"بلا عنوان"},{"h":"بعنوان","b":"نصّ"}]},{"key":"text:x","type":"text","title":"نصٌّ مضاف","body":"فقرة","text":"فقرة"},{"key":"none:x","type":"لا يُعرف","title":"قسمٌ بلا نوع"}]')::json where id = ${id.ar.id}` }, open(page)])
  add('sign/ناقصةٌ وما بقي في جلستها', [open(page), post(page, { ...whole, signer_role: '' })]); add('sign/نموذجٌ ناقصٌ وما بقي في جلسته', [open(`/sign/${id.forms['store-setup'].token}`), post(`/sign/${id.forms['store-setup'].token}`, { ...client, agree: '1', signature: SIGN, 'answers[org]': '' })])
  for (const [n, v] of [['رابط', "'https://x.test/a.png'"], ['ملفّ', "'products/none.webp'"], ['مصغَّرة', "'products/a.w320.webp'"], ['فراغ', "''"], ['غائبة', 'null']]) add(`r/صورةُ الصنف: ${n}`, [{ sql: `update products set image = ${v} where business_id = 1` }, open(R('done'))])
  add('r/خاطئةٌ في الطلب كلِّه', [open(R('bare')), post(R('bare'), { rating: 0 }), open(R('bare')), post(R('bare'), { rating: 5, comment: 'x'.repeat(2001) }), open(R('bare')), post(R('bare'), { rating: 9 })])
  return S
}
const F = 'public.ts', MUTANTS = [
  [F, 'for (const c of cookies) set(w, c)', '', 'JSON'], [F, "'httponly', 'samesite=lax'", "'samesite=lax'", 'عاديّ'], [F, '`path=${path}`', "'path=/'", 'عاديّ'], [F, '{ [PlatformDocument.COPY_COOKIE]: copy }', '{}', 'عاديّ'],
  [F, "view.with('errors', errors)", "view.with('errors', new ErrorBag({}))", 'خاطئة'], [F, 'for (const [k, v] of Object.entries(flashed)) w.session.flash(k, v)', '', 'JSON'], [F, 'const kept = { ...flashed,', 'const kept = {', 'عاديّ'], [F, '...out.flash, ', '', 'r/ينتهي'],
  [F, "...(out.input && {", '...(false && {', 'ناقصٌ'], [F, '...(messages && {', '...(false && {', 'ناقصة'], [F, 'flashed = request.flashed ?? {}', '', 'عاديّ'], [F, "...headers, 'content-type': type", "'content-type': type", 'الترويسات'],
  [F, 'new PublicDocumentController().show(token)', "new PublicDocumentController().show(token.replace(/^O/, 'I'))", 'i/الطلبات'],
  ['render/request.ts', "Buffer.from(agent, 'latin1').toString('utf8')", 'agent', 'عاديّ'], ['render/request.ts', 'return this.real.expectsJson()', 'return false', 'JSON'],
  ['render/runtime.ts', "if (!(at instanceof R.PArr) || !at.has(part)) return fallback\n      at = at.get(part)", "if (!(at instanceof R.PArr) || !at.has(part)) return fallback\n      at = at.get(part) ?? fallback", 'ناقصٌ'], ['render/runtime.ts', 'width < 50 || height < 20 ||', '', 'توقيعٌ لا'], ['render/runtime.ts', '|| width > 4000 || height > 2000', '', 'توقيعٌ لا'], ['render/runtime.ts', 'png.length < 100 ||', '', 'توقيعٌ لا'],
  ['render/runtime.ts', "Object.hasOwn(this.messages, R.s(field))", 'false', 'خاطئة'], ['render/contention.ts', "e?.code === '23505'", 'false', 'r/رأيان,r/طلبٌ'], ['render/runtime.ts', 'autocomplete="off">`', '>`', 'تُفتح'],
]
/** كلُّ ترويسةٍ كما وصلت، عدا ما يضيفه خادمُ PHP التطويريّ وإطارُ Adonis (‎x-request-id‎) والنقلُ نفسُه والكعكات (تُقارَن في السيناريوهات) */
const SKIP = new Set(['date', 'server', 'host', 'connection', 'keep-alive', 'transfer-encoding', 'content-length', 'x-powered-by', 'x-request-id', 'set-cookie', 'etag', 'vary'])
const pagesOf = (id) => [['q', `/q/${'Q'.repeat(48)}`], ['q مجهول', `/q/${'z'.repeat(48)}`], ['pi', `/pi/${id.invoices[0].token}`], ['sign', `/sign/${id.forms['store-setup'].token}`], ['sign موحَّدة', `/sign/${id.ar.token}`], ['sign مجهول', `/sign/${'z'.repeat(32)}`], ['r', `/r/${id.orders.done.token}`]]
async function headers(path) {
  const [l, m] = await Promise.all([L, N].map(async (b) => { await q("delete from cache where key like '%:timer' or value ~ '^i:'"); const r = await fetch(b + path); await r.arrayBuffer(); return Object.fromEntries([...r.headers].filter(([k]) => !SKIP.has(k) && !k.startsWith('x-ratelimit')).map(([k, v]) => [k, v.toLowerCase()])) }))
  return [...new Set([...Object.keys(l), ...Object.keys(m)])].filter((k) => l[k] !== m[k]).map((k) => `${k}: L=${l[k]} N=${m[k]}`)
}
const SEAL = { 'x-frame-options': 'SAMEORIGIN', 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' }
if (import.meta.main) {
let bad = 0, n = 0
await world([], async () => {
  const p = spawnSync('php', [resolve(POC, 'c6/seed_public.php')], { encoding: 'utf8', maxBuffer: 1 << 27 })
  if (p.status !== 0) throw new Error('c6/seed_public.php: ' + (p.stderr + p.stdout).slice(-2500))
  await state.dropBaseline(); await state.createBaseline()
  const ids = JSON.parse(p.stdout.trim().split('\n').at(-1))
  ids.customerInvoices = (await q('select id from customer_invoices order by id')).map((r) => Number(r.id))
  const all = scenarios(ids)
  if (process.argv.includes('--mutants')) return void (bad = await mutate(MUTANTS, async (scope) => { for (const def of all.filter((d) => scope.split(',').some((w) => d.name.includes(w)))) if ((await run(def)).diffs.length) return def.name; if (scope === 'الترويسات') for (const [name, path] of pagesOf(ids)) if ((await headers(path)).length) return 'ترويسات ' + name; return false }))
  for (const def of all.filter((d) => want.split(',').some((w) => d.name.includes(w)))) {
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
}
