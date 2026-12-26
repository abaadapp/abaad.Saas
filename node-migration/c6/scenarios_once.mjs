// C6 — أولويّةُ المالك: رابطُ Paymob المدفوعُ يُسجَّل مرّةً واحدة بالضبط — مكرَّرًا، ومعًا، وبعد أن سُوّيت الفاتورةُ من بابٍ آخر، وفي اليوم المقفل ثمّ بعد فتحه. والجسمُ الفارغ فشلٌ صريح
//   node c6/writes.mjs paymob/مرّة,paymob/جسمٌ
import { line, template, wa } from './whatsapp.mjs'
export default function once(id, add, { post, notice }) {
  const pl = id.link ?? {}, { invoice, customer } = id
  // ── مرّةً واحدة بالضبط: التحصيلُ والتخصيصُ وسطرُ المعاملات والقيدُ لرابطٍ مدفوع، بالبيسة. `sure` حكمٌ مطلق على قاعدتَي النظامين
  const money = (k) => `select l.status, (l.amount * 1000)::int as link, (select count(*)::int from customer_payments p where p.external_reference in ('7001', '7002') and p.notes like '%' || l.reference) as payments, (select coalesce(sum(p.amount * 1000), 0)::int from customer_payments p where p.notes like '%' || l.reference) as collected,
      (select count(*)::int from journal_entries e join customer_payments p on p.id = e.sourceable_id and e.sourceable_type like '%CustomerPayment' where p.notes like '%' || l.reference) as entries, (select (coalesce(sum(j.debit), 0) * 1000)::int || '/' || (coalesce(sum(j.credit), 0) * 1000)::int from journal_lines j join journal_entries e on e.id = j.journal_entry_id join customer_payments p on p.id = e.sourceable_id and e.sourceable_type like '%CustomerPayment' where p.notes like '%' || l.reference) as posted,
      (select count(*)::int from transactions t join customer_payments p on p.number = t.reference and p.business_id = t.business_id where p.notes like '%' || l.reference) as rows, (l.customer_payment_id is not null) as linked from customer_payment_links l where l.id = ${pl[k]?.id ?? 0}`
  // سطرُ المعاملات لما خُصّص لفاتورة وحده: ما بقي رصيدًا للعميل يُقيَّد ولا يُعدّ دخلًا (‎CollectionRows‎)
  const exactly = (k, rows = k === 'free' ? 0 : 1) => [{ status: 'paid', link: pl[k]?.cents, payments: 1, collected: pl[k]?.cents, entries: 1, posted: `${pl[k]?.cents}/${pl[k]?.cents}`, rows, linked: true }], none = (k) => [{ status: 'pending', link: pl[k]?.cents, payments: 0, collected: 0, entries: 0, posted: '0/0', rows: 0, linked: false }]
  const paid = (name, k, steps, more = {}) => add(`paymob/مرّة: ${name}`, null, steps, { probe: money(k), sure: exactly(k), ...more })
  const bare = (step) => ({ ...step, headers: { 'User-Agent': 'Paymob', 'Accept': '*/*', 'Referer': undefined } }), closed = "insert into settings (business_id, key, value) values (1, 'books_closed_through', '2099-01-31')", opened = { sql: "delete from settings where key = 'books_closed_through'" }
  const hand = (k, amount) => ({ ...post('/admin/customer-payments', { request_key: '00000000-0000-4000-8000-00000000000' + k.length, customer_id: customer.hotel, customer_invoice_id: invoice[k], amount, method: 'نقدي', occurred_at: id.today }), as: 'admin_a' })
  for (const k of ['part', 'free']) {
    paid(`${k} يصل مرّتين متتابعتين`, k, [notice(pl[k]), notice(pl[k])])
    paid(`${k} يصل خمسًا متتابعة`, k, Array.from({ length: 5 }, () => notice(pl[k])))
    paid(`${k} مرّتين في اللحظة نفسها`, k, { parallel: [notice(pl[k]), notice(pl[k])] })
    paid(`${k} ستًّا في اللحظة نفسها ثمّ سابعة`, k, [{ parallel: Array.from({ length: 6 }, () => notice(pl[k])) }, notice(pl[k])])
    paid(`${k} والدفاترُ مقفلة ثمّ تُفتح فيُعاد`, k, [notice(pl[k]), notice(pl[k]), opened, notice(pl[k]), notice(pl[k])], { before: closed, expect: [422, 422, 200, 200] })
    paid(`${k} مقفلةٌ بلا Accept كما يرسل Paymob`, k, [bare(notice(pl[k])), opened, bare(notice(pl[k])), bare(notice(pl[k]))], { before: closed })
    add(`paymob/مرّة: ${k} والدفاترُ مقفلة لا يُكتب شيء`, null, [notice(pl[k])], { before: closed, probe: money(k), sure: none(k), expect: 422 })
  }
  paid('بعد أن سُدّدت الفاتورةُ نقدًا', 'part', [hand('today', 210), notice(pl.part), notice(pl.part)], { as: 'admin_a', sure: exactly('part', 0) })
  paid('بعد أن سُدّد بعضُها نقدًا', 'part', [hand('today', 150.125), notice(pl.part), notice(pl.part)], { as: 'admin_a' })
  paid('والنقدُ معه في اللحظة نفسها', 'part', [{ parallel: [notice(pl.part), hand('today', 100)] }, notice(pl.part)], { as: 'admin_a', race: true })
  paid('بعد أن أُلغي الرابط', 'part', [{ sql: `update customer_payment_links set status = 'cancelled' where id = ${pl.part?.id}` }, notice(pl.part), notice(pl.part)])
  paid('بعد أن انتهى الرابط', 'part', [{ sql: `update customer_payment_links set status = 'expired', expires_at = '2026-12-01' where id = ${pl.part?.id}` }, notice(pl.part), notice(pl.part)])
  paid('ورابطٌ آخر للفاتورة سبقه', 'part', [notice(pl.late, { id: 7050 }), notice(pl.part), notice(pl.part)], { before: `update customer_payment_links set status = 'pending', expires_at = '2027-06-01 10:00' where id = ${pl.late?.id}`, sure: exactly('part', 0) })
  // الملغى يبقى صفُّه موسومًا «ملغاة» خارج المجموع (‎Transaction::scopeNotCancelled‎)، وقيدُه معكوس
  paid('ثمّ أُلغي التحصيلُ بيد وأُعيد الإشعار', 'part', [notice(pl.part), { ...post('/admin/customer-payments/{payment}/cancel', { reason: 'خطأ' }), as: 'admin_a', last: true }, notice(pl.part)], { as: 'admin_a', sure: [{ ...exactly('part')[0], entries: 2, posted: `${2 * pl.part?.cents}/${2 * pl.part?.cents}` }] })
  // ── الردُّ ليس تحصيلًا، سبق دفعتَه أو وصل وحده (ج٦-١٣): بكلّ ترتيبٍ نهايةٌ واحدة
  const back = (k, more = {}) => notice(pl[k], { id: 7100, has_parent_transaction: true, ...more }), piece = (k, cents, no = 7100) => back(k, { id: no, amount_cents: cents }), marked = (k) => notice(pl[k], { is_refunded: true }), voided = (k, no = 7001) => notice(pl[k], { id: no, is_voided: true })
  const points = [`insert into settings (business_id, key, value) values (1, 'loyalty_enabled', '1')`, `update plans set capabilities = '["loyalty"]'`]
  for (const k of ['part', 'free']) {
    const cents = pl[k]?.cents
    for (const [name, steps] of [['وحده', [back(k)]], ['مكرّرًا', [back(k), back(k), back(k)]], ['جزئيًّا بجزأين', [piece(k, 1005), piece(k, cents - 1005, 7101), piece(k, 1005)]], ['مكرّرًا في اللحظة نفسها', [{ parallel: [back(k), back(k), back(k)] }]]])
      add(`paymob/ردّ: ${k} ${name} لا يُحصَّل`, null, steps, { probe: money(k), sure: none(k) })
    add(`paymob/ردّ: ${k} لم يتمّ`, null, [back(k, { success: false }), back(k, { pending: true }), back(k, { amount_cents: 0 }), back(k, { currency: 'USD' }), back(k, { id: '' })], { probe: money(k), sure: none(k) })
    for (const [name, steps] of [['ثمّ الدفعة', [back(k), notice(pl[k])]], ['بعد الدفعة ووسمها مرّتين', [notice(pl[k]), marked(k), back(k), marked(k)]], ['حول الدفعة مكرّرًا', [back(k), back(k), notice(pl[k]), back(k), notice(pl[k])]], ['بجزأين حول الدفعة', [piece(k, 1005), notice(pl[k]), piece(k, cents - 1005, 7101), piece(k, 1005)]],
      ['الأصلُ مستردًّا ثمّ الدفعة', [marked(k), notice(pl[k])]], ['الأصلُ ملغًى ثمّ الدفعة', [voided(k), notice(pl[k])]], ['الأصلُ فالردُّ فالدفعة', [marked(k), back(k), notice(pl[k])]], ['محاولةٌ أخرى أُلغيت قبلها', [voided(k, 6999), notice(pl[k])]], ['محاولةٌ أخرى أُلغيت بعدها', [notice(pl[k]), voided(k, 6999)]]])
      paid(`${k} والردُّ ${name}`, k, steps, k === 'part' ? { before: points } : {})
    paid(`${k} والردُّ في اللحظة نفسها`, k, { parallel: [notice(pl[k]), back(k)] }, { race: true })
    // ‎notSettled‎: ‎mark‎ يثبّت معاملتَه ثمّ تُكتب ‎note‎ خارجها، في النظامين؛ فإن دخلت الدفعةُ بينهما بقيت العبارةُ على رابطٍ مدفوع (ولا تُعرض: ‎PaymentLinks::row‎)
    const late = { sql: `update customer_payment_links set error = 'استُرجعت الدفعة', updated_at = now() at time zone 'Asia/Muscat' where id = ${pl[k]?.id}` }
    paid(`${k} والوسمُ في اللحظة نفسها`, k, { parallel: [notice(pl[k]), marked(k)] }, { race: true, turns: [[marked(k), notice(pl[k]), late]] }) // والثلاثةُ معًا في paymob_twice.mjs: نصُّ السجلّ يتبع السابقَ منها
  }
  add('paymob/ردّ: رابطٌ ملغًى ومنتهٍ لا يُحصَّلان', null, [{ sql: `update customer_payment_links set status = 'cancelled' where id = ${pl.part?.id}` }, back('part'), { sql: `update customer_payment_links set status = 'expired' where id = ${pl.free?.id}` }, back('free')])
  add('paymob/برقم الطلب بلا مرجع', null, notice(pl.part, { order: { id: Number(pl.part?.order ?? 0), merchant_order_id: null } }))
  add('paymob/ردّ: رابطٌ تجريبيّ', null, [notice(pl.test, { id: 7100, has_parent_transaction: true, is_live: false }), notice(pl.test, { is_live: false })])
  paid('والردُّ سبقه ثمّ أُلغي التحصيلُ وأُعيد كلُّ شيء', 'part', [back('part'), notice(pl.part), { ...post('/admin/customer-payments/{payment}/cancel', { reason: 'استرجاع' }), as: 'admin_a', last: true }, notice(pl.part), back('part'), marked('part')], { as: 'admin_a', sure: [{ ...exactly('part')[0], entries: 2, posted: `${2 * pl.part?.cents}/${2 * pl.part?.cents}` }] })
  // ── والمتجرُ مفعَّلٌ له واتساب (حالُ الإنتاج): «سُدّدت فاتورتك» صفٌّ واحد ومهمّةٌ واحدة في معاملة التحصيل نفسِها، ولا إرسال
  const ready = [...wa, line, template('invoice_paid')]
  const told = (k) => `${money(k).replace(/ from customer_payment_links l where/, `, (select coalesce(string_agg(m.status || coalesce(':' || m.error_code, ''), ','), '') from whatsapp_messages m where m.dedupe_key = 'link:1:' || l.id || ':invoice_paid') as told, (select count(*)::int from jobs j where j.queue = 'whatsapp' and j.payload like '%SendWhatsAppMessage%') as jobs from customer_payment_links l where`)}`
  const say = (name, before, said, jobs, steps = [notice(pl.part), notice(pl.part)], more = {}) => add(`paymob/واتساب: ${name}`, null, steps, { before, probe: told('part'), sure: [{ ...exactly('part')[0], told: said, jobs }], ...more })
  say('بلا وصلة', wa, 'skipped:no_connection', 0)
  say('بلا قالب', [...wa, line], 'skipped:no_template', 0)
  say('قالبٌ لم يُعتمد', [...wa, line, template('invoice_paid', "'PENDING'")], 'skipped:no_template', 0)
  say('جاهز — مرّتين', ready, 'queued', 1)
  say('جاهز — ستًّا في اللحظة نفسها', ready, 'queued', 1, { parallel: Array.from({ length: 6 }, () => notice(pl.part)) })
  say('جاهز واليومُ مقفل ثمّ فُتح', [...ready, closed], 'queued', 1, [notice(pl.part), opened, notice(pl.part), notice(pl.part)], { expect: [422, 200, 200] })
  add('paymob/واتساب: جاهز واليومُ مقفل', null, [notice(pl.part)], { before: [...ready, closed], probe: told('part'), sure: [{ ...none('part')[0], told: '', jobs: 0 }], expect: 422 })
  say('عميلٌ بالإنجليزيّة', [...ready, `update customers set language = 'en' where id = ${customer.hotel}`], 'queued', 1)
  say('عميلٌ بلا هاتف', [...ready, `update customers set phone = null, contact_phone = null where id = ${customer.hotel}`], 'skipped:no_recipient', 0)
  say('الحدثُ مطفأٌ عند التاجر', [...ready, "insert into settings (business_id, key, value) values (1, 'wa_on_invoice_paid', '0')"], '', 0)
  say('المتجرُ مطفأ', [...ready, 'update businesses set whatsapp_enabled = false where id = 1'], '', 0)
  say('المنصّةُ مطفأة', [...ready, "update settings set value = '0' where business_id is null and key = 'whatsapp_enabled'"], '', 0)
  add('paymob/واتساب: رابطٌ بلا فاتورة لا رسالةَ له', null, [notice(pl.free), notice(pl.free)], { before: ready, probe: told('free'), sure: [{ ...exactly('free')[0], told: '', jobs: 0 }] })
  // والمدفوعةُ كلُّها تظهر على لوحة التجهيز: رسالةُ حالها «تأكيد الطلب» بعد «سُدّدت»
  const board = ['update businesses set customer_invoice_preparation_enabled = true where id = 1', `insert into customer_invoice_preparations (business_id, customer_invoice_id, branch_id, fulfillment_type, scheduled_for, created_at) values (1, ${invoice.today}, ${id.b1}, 'استلام', '2026-12-20', '2026-12-01')`]
  for (const [name, more] of [['بلا قالبَيهما', [...wa, line]], ['جاهز', [...ready, template('order_confirmed')]], ['بلا وصلة', wa]]) {
    add(`paymob/واتساب: لوحةُ التجهيز ${name}`, null, [notice(pl.late), notice(pl.late)], { before: [...board, ...more, `update customer_payment_links set status = 'pending', expires_at = '2027-06-01 10:00' where id = ${pl.late?.id}`], probe: told('late') })
    add(`pay/واتساب: لوحةُ التجهيز بالنقد ${name}`, 'admin_a', hand('today', 210), { before: [...board, ...more] })
  }
  // ── وفاتورةُ طلب واتساب الآليّ: يُختم الطلبُ «مدفوعًا» مرّةً ويُجاب زبونُه مرّةً (‎WhatsAppOrders::prepared‎ من C16) بعد تثبيت المال — إلى بديلٍ محلّيّ
  const chat = (inbound = "date_trunc('hour', now())") => `insert into whatsapp_chats (id, business_id, phone_number_id, source_mode, customer_phone, last_inbound_at) values (77, 1, '800009', 'abaad_shared', '96891000001', ${inbound})`, order = (state = 'awaiting_payment', lang = 'ar') => `insert into whatsapp_order_sessions (business_id, chat_id, customer_phone, customer_invoice_id, customer_id, state, open_key, language, details) values (1, 77, '96891000001', ${invoice.today}, ${customer.hotel}, '${state}', 77, '${lang}', '{"name":"سالم","fulfil":"pickup","date":"2026-12-30","slot":"morning"}')`
  const alive = `update customer_payment_links set status = 'pending', expires_at = '2027-06-01 10:00' where id = ${pl.late?.id}`, sold = [...board, alive]
  const closing = `${money('late').replace(/ from customer_payment_links l where/, ", (select state || ':' || coalesce(context->'sends'->'paid'->>'state', '-') || ':' || coalesce(context->'sends'->'paid'->>'via', '-') || ':' || coalesce(context->'sends'->'paid'->>'n', '-') from whatsapp_order_sessions) as session from customer_payment_links l where")}`
  const guided = (name, before, session, steps = [notice(pl.late), notice(pl.late)], more = {}) => add(`paymob/طلبٌ آليّ: ${name}`, null, steps, { before: [...sold, ...before], probe: closing, sure: [{ ...exactly('late')[0], session }], ...more })
  guided('يُجاب في محادثته', [...ready, chat(), order()], 'paid:done:chat:1')
  guided('بالإنجليزيّة', [...ready, chat(), order('awaiting_payment', 'en')], 'paid:done:chat:1')
  guided('ستّةُ إشعاراتٍ معًا', [...ready, chat(), order()], 'paid:done:chat:1', { parallel: Array.from({ length: 6 }, () => notice(pl.late)) })
  guided('واليومُ مقفل ثمّ فُتح', [...ready, chat(), order(), closed], 'paid:done:chat:1', [notice(pl.late), opened, notice(pl.late), notice(pl.late)], { expect: [422, 200, 200] })
  guided('رفضته Meta', [...ready, chat(), order()], 'paid:failed:chat:1', undefined, { stub: 'nograph' })
  guided('أُغلقت النافذةُ فالقالب', [...ready, template('wa_order_paid'), chat("'2026-12-01'"), order()], 'paid:done:log:1')
  guided('أُغلقت النافذةُ ولا قالب', [...ready, chat("'2026-12-01'"), order()], 'paid:failed:log:1')
  guided('بلا وصلة', [...wa, chat(), order()], 'paid:failed:log:1')
  guided('عند الموظّف', [...ready, chat(), order('needs_human')], 'paid:done:chat:1')
  guided('أُلغي قبل الدفع', [...ready, chat(), order('cancelled')], 'cancelled:-:-:-')
  add('pay/طلبٌ آليّ: سُدّد نقدًا', 'admin_a', hand('today', 210), { before: [...board, ...ready, chat(), order()] })
  // جسمٌ فارغٌ أو لا يُقرأ: فشلٌ صريح (400) ولا كتابة — وLaravel يجيبه 200 بلا أثر (فرقٌ معلَن بأمر المنسّق)
  for (const [name, raw, type] of [['فارغ', ''], ['معطوب', '{"type":"TRANSACTION","obj":{'], ['فارغٌ بلا نوع JSON', '', 'text/plain']]) add(`paymob/جسمٌ ${name}`, null, { as: null, csrf: false, path: '/webhooks/paymob?hmac=x', raw, type }, { node: 400 })
  add('paymob/جسمُ نموذجٍ لا JSON', null, { as: null, csrf: false, path: '/webhooks/paymob?hmac=x', raw: 'type=TRANSACTION&obj[id]=1', type: 'application/x-www-form-urlencoded', headers: { Accept: '*/*' } })
}
