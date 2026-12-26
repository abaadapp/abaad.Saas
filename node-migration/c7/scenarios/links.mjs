// C7 — إنشاءُ رابط الدفع وإلغاؤه من شاشة «روابط الدفع» أمام Paymob وهميٍّ محلّيّ (c6/stub.mjs): الردُّ والجلسةُ والقاعدةُ وما طُلب من البوّابة.
// مفاتيحُ البوّابة وهميّةٌ مشفّرةٌ بمفتاح نسخة الاختبار (cast ‎encrypted‎ في PaymentGateway)
import { createCipheriv, createHmac } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
const key = Buffer.from(/^APP_KEY=base64:(.*)$/m.exec(readFileSync(resolve(import.meta.dirname, '../../laravel-ref/.env'), 'utf8'))[1].trim(), 'base64')
function sealed(v) {
  const iv = Buffer.alloc(16, 7).toString('base64'), c = createCipheriv('aes-256-cbc', key, Buffer.alloc(16, 7)), value = c.update(v, 'utf8', 'base64') + c.final('base64')
  return Buffer.from(JSON.stringify({ iv, value, mac: createHmac('sha256', key).update(iv + value).digest('hex'), tag: '' })).toString('base64')
}
const lit = (v) => (v === null ? 'null' : typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : String(v)), at = { created_at: '2026-12-01 10:00:00', updated_at: '2026-12-01 10:00:00' }
const ins = (table, more, ...rows) => rows.map((r) => { const o = { ...more, ...r }; return `insert into ${table} (${Object.keys(o).join(', ')}) values (${Object.values(o).map(lit).join(', ')})` })
const gateway = (o = {}, business_id = 1) => [`delete from payment_gateways where business_id = ${business_id}`, ...ins('payment_gateways', { business_id, provider: 'paymob', public_key: 'pk_fake', secret_key: sealed('sk_fake'), hmac_secret: sealed('hmac_fake'), api_key: sealed('ak_fake'), card_integration_id: '11', omannet_integration_id: '12', mode: 'live', active: true, ...at }, o)]
const invoice = { business_id: 1, customer_id: 1, status: 'صادرة', issued_at: '2026-12-01', due_at: '2027-01-31', subtotal: 30.005, total: 30.005, currency: 'OMR', ...at }
const link = { business_id: 1, customer_id: 1, amount: 30.005, currency: 'OMR', status: 'pending', is_live: true, provider_link_id: 'L1', short_url: 'https://pay.test/o', expires_at: '2099-01-01 10:00:00', ...at }
const world = [
  ...gateway(), ...ins('customer_invoices', invoice, { id: 951, number: 'K-951' }, { id: 952, number: 'K-952', status: 'مسودة' }, { id: 953, number: 'K-953', customer_id: 2 }, { id: 954, number: 'K-954' }, { id: 955, number: 'K-955' }, { id: 956, number: 'K-956' }, { id: 957, number: 'K-957' }, { id: 958, number: 'K-958', business_id: 2, customer_id: 6 }),
  ...ins('customer_payments', { business_id: 1, customer_id: 1, method: 'نقدي', occurred_at: '2026-12-02', ...at }, { id: 954, number: 'K-P954', amount: 30.005 }, { id: 955, number: 'K-P955', amount: 10.001 }), ...ins('customer_payment_allocations', at, { customer_payment_id: 954, customer_invoice_id: 954, amount: 30.005 }, { customer_payment_id: 955, customer_invoice_id: 955, amount: 10.001 }),
  ...ins('customer_payment_links', link, { id: 981, reference: 'K-open', customer_invoice_id: 956 }, { id: 982, reference: 'K-free', customer_invoice_id: null, amount: 1234.5, provider_link_id: 'L2' }, { id: 983, reference: 'K-paid', status: 'paid' }, { id: 984, reference: 'K-cancelled', status: 'cancelled' }, { id: 985, reference: 'K-expired', status: 'expired' },
    { id: 986, reference: 'K-failed', status: 'failed', provider_link_id: null, customer_invoice_id: 957, meta: '{"uncertain":true}' }, { id: 987, reference: 'K-blank', provider_link_id: null }, { id: 988, reference: 'K-other', business_id: 2, customer_id: 6 }, { id: 989, reference: 'K-late', expires_at: '2020-01-01 10:00:00', customer_invoice_id: 951 }),
]
const P = '/admin/finance/payment-links', step = (path, body, o = {}) => ({ method: 'POST', path, body, referer: P, ...o })
const make = (body, o) => step(P, body, o), cancel = (id, o) => step(`${P}/${id}/cancel`, {}, o)
// مرجعُ الرابط عشوائيّ عند الطرفين؛ وصيغتُه يفحصها البديلُ فيما يُرسَل
const S = (name, gate, ...steps) => ({ name: 'links/' + name, actor: 'admin_a', gate, prep: world, steps, normalise: { ignoreColumns: { customer_payment_links: ['reference'] }, reason: 'مرجعٌ عشوائيّ' } })
const as = (actor, s) => ({ ...s, actor, name: `${s.name}@${actor}` }), more = (s, ...prep) => ({ ...s, prep: [...s.prep, ...prep] })
const free = { customer_id: 1, amount: '12.345' }, bill = { customer_id: 1, customer_invoice_id: 951 }
const broken = (check) => ['alter table customer_payment_links drop constraint if exists c7_broken', `alter table customer_payment_links add constraint c7_broken check (${check}) not valid`]
export default [
  // ── الإنشاء
  S('إنشاء/لعميل', 'ok', make({ ...free, description: '  باقة عيد  ', days: 3 })), S('إنشاء/مدّةُ-الشاشة-الافتراضيّة', 'ok', make(free)), S('إنشاء/أقصى-المدّة', 'ok', make({ ...free, days: '30' })), S('إنشاء/يومٌ-واحد', 'ok', make({ ...free, days: 1 })),
  S('إنشاء/بالبيسة', 'ok', make({ ...free, amount: '0.001' }), make({ ...free, amount: '9999999' }), make({ ...free, amount: '1.0005' }), make({ ...free, amount: '0.0004' })),
  S('إنشاء/لفاتورة', 'ok', make({ ...bill, days: 2 })), S('إنشاء/جزءُ-فاتورة', 'ok', make({ ...bill, amount: '10.001', description: 'دفعةٌ أولى' })), S('إنشاء/باقي-فاتورةٍ-دُفع-بعضُها', 'ok', make({ ...bill, customer_invoice_id: 955 })), S('إنشاء/أكبرُ-من-الباقي', 'ok', make({ ...bill, customer_invoice_id: 955, amount: '20.005' })),
  S('إنشاء/مرّتين-لفاتورة', 'ok', make(bill), make(bill), make({ ...bill, amount: '5' })), S('إنشاء/القائمُ-يُعاد', 'ok', make({ ...bill, customer_invoice_id: 956 })), S('إنشاء/القائمُ-بمبلغٍ-آخر', 'ok', make({ ...bill, customer_invoice_id: 956, amount: 7 })),
  S('إنشاء/متزامنان-لفاتورة', 'ok', { parallel: [make(bill), make(bill), make(bill)] }),
  S('إنشاء/نتيجةٌ-لم-تُعرف', 'ok', make({ ...bill, customer_invoice_id: 957 }), make({ ...bill, customer_invoice_id: 957, replace_uncertain: true })),
  S('إنشاء/مسودّةٌ-ومسدَّدة', 'ok', make({ ...bill, customer_invoice_id: 952 }), make({ ...bill, customer_invoice_id: 954 })), S('إنشاء/فاتورةُ-عميلٍ-آخر', 'ok', make({ ...bill, customer_invoice_id: 953 })),
  S('إنشاء/بلا-مبلغٍ-ولا-فاتورة', 'ok', make({ customer_id: 1 })), S('إنشاء/سيّئ', 'ok', make({}), make({ customer_id: 'x', customer_invoice_id: 'y', amount: '0', description: 'م'.repeat(251), days: 31 }), make({ ...free, days: 0 }), make({ ...free, amount: '-1' }), make({ ...free, amount: '10000000' })),
  S('إنشاء/عميلُ-متجرٍ-آخر', 'ok', make({ ...free, customer_id: 6 })), S('إنشاء/فاتورةُ-متجرٍ-آخر', 'ok', make({ ...bill, customer_invoice_id: 958 })), S('إنشاء/عميلٌ-محذوف', 'ok', make({ ...free, customer_id: 4 })), S('إنشاء/لا-أحد', 'ok', make({ ...free, customer_id: 999999 }), make({ ...bill, customer_invoice_id: 999999 })),
  ...['badkey', 'notoken', 'cut', 'bare', 'nourl', 'noid', 'text', 'down', 'missing', 'detail', 'fields', 'silent', 'denied'].map((m) => S(`إنشاء/ردُّ-البوّابة-${m}`, m, make(free))), S('إنشاء/انقطع-ثمّ-أُعيد', 'cut', make(bill), make(bill, { gate: 'ok' })),
  ...[['بلا-صفّ', [`delete from payment_gateways where business_id = 1`]], ['موقوفة', gateway({ active: false })], ['بلا-مفتاح', gateway({ api_key: null })], ['بلا-بطاقة', gateway({ card_integration_id: null })], ['تجريبيّة', gateway({ mode: 'test', apple_pay_integration_id: '13' })], ['حيّةٌ-بآبل', gateway({ apple_pay_integration_id: '13' })]].map(([n, p]) => more(S(`إنشاء/بوّابةٌ-${n}`, 'ok', make(free)), ...p)),
  more(S('إنشاء/بالإنجليزيّة', 'ok', make(bill), make({ ...bill, amount: 3 }), make({ customer_id: 1 })), `update users set locale = 'en' where email = 'admin_a@poc.test'`),
  // خطأُ القاعدة يُقال «أعد المحاولة» بلغة صاحبه لا بنصّه (ج٧-٢). القيدُ لا يمسّ إلّا وصفَه، فبقاؤُه في قاعدة الاختبار لا أثر له
  ...[['بالعربيّة', []], ['بالإنجليزيّة', [`update users set locale = 'en' where email = 'admin_a@poc.test'`]]].flatMap(([n, p]) => [
    more(S(`إنشاء/عطبُ-القاعدة-${n}`, 'ok', make({ ...free, description: 'c7-broken' })), ...broken(`description is distinct from 'c7-broken'`), ...p),
    more(S(`إلغاء/عطبُ-القاعدة-${n}`, 'ok', cancel(981)), ...broken(`not (description is not distinct from 'c7-stuck' and status = 'cancelled')`), `update customer_payment_links set description = 'c7-stuck' where id = 981`, ...p),
  ]),
  // إشعارُ استردادٍ على رابطٍ لم يُدفع (abaadapp/abaad.saas#492): يبقى معلَّقًا وعليه علامةُ المراجعة، والشاشةُ والإنشاءُ والإلغاءُ تقرؤه كما هو
  ...[['مستردّ', '{"provider_refunds":{"77":30005}}'], ['مستردٌّ-قبل-دفعه', '{"refunded_before_payment":{"77":"refund"}}'], ['بالاثنين', '{"provider_refunds":{"77":10000},"refunded_before_payment":{"78":"void"}}']].map(([n, meta]) =>
    more(S(`غيرُ-مدفوعٍ-${n}`, 'ok', { method: 'GET', path: P }, { method: 'GET', path: '/admin/finance/receivables' }, make({ ...bill, customer_invoice_id: 956 }), cancel(981), { method: 'GET', path: P }), `update customer_payment_links set meta = '${meta}', error = 'إشعارُ استرداد' where id = 981`)),
  // ── الإلغاء
  S('إلغاء/لفاتورة', 'ok', cancel(981), cancel(981)), S('إلغاء/حرٌّ-بآلاف', 'ok', cancel(982)), S('إلغاء/ثمّ-رابطٌ-بمبلغٍ-آخر', 'ok', make({ ...bill, customer_invoice_id: 956, amount: 7 }), cancel(981), make({ ...bill, customer_invoice_id: 956, amount: 7 })),
  S('إلغاء/ليس-بانتظار-الدفع', 'ok', ...[983, 984, 985, 986].map((i) => cancel(i))), S('إلغاء/بلا-رقمٍ-عند-البوّابة', 'ok', cancel(987)), S('إلغاء/متجرُ-آخرَ-ولا-أحد', 'ok', cancel(988), cancel(999999), cancel('x')),
  ...['no', 'word', 'one', 'list', 'empty', 'nil', 'badkey', 'notoken', 'cut', 'text', 'down', 'missing', 'detail', 'silent', 'denied'].map((m) => S(`إلغاء/ردُّ-البوّابة-${m}`, m, cancel(981))),
  S('إلغاء/دُفع-أثناء-السؤال', 'ok', { ...cancel(981), hold: [`update customer_payment_links set status = 'paid', paid_at = '2026-12-20 10:00:00' where id = 981`] }), S('إلغاء/متزامنان', 'ok', { parallel: [cancel(981), cancel(981)] }),
  ...[['بلا-صفّ', [`delete from payment_gateways where business_id = 1`]], ['بلا-مفتاح', gateway({ api_key: null })], ['موقوفة', gateway({ active: false })]].map(([n, p]) => more(S(`إلغاء/بوّابةٌ-${n}`, 'ok', cancel(981)), ...p)),
  // ── من يحقّ له، ومتجرٌ آخر
  ...['accountant_a', 'manager_a', 'cashier_a', 'sales_a', 'admin_b'].flatMap((a) => [as(a, S('إنشاء/لعميل', 'ok', make(free))), as(a, S('إلغاء/لفاتورة', 'ok', cancel(981)))]),
  ...[['paymentLink.create', 'يُنشئ-ولا-يُلغي'], ['customerPayment.create', 'يُلغي-ولا-يُنشئ']].map(([p, n]) => as('accountant_a', more(S(`صلاحيّة/${n}`, 'ok', make(free), cancel(981)), `update users set role = 'cashier', permissions = '["finance","${p}"]', permissions_known = '2027-01' where email = 'accountant_a@poc.test'`))),
]
