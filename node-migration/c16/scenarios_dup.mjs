// C16 — لا رسالةَ مرّتين ولا قيدَ مرّتين: عاملان معًا، ومهمّةٌ تكرّر صفُّها، وعاملٌ مات في منتصفها، وحدثٌ وصل مرّتين. لكلٍّ عددُه المكتوب (want) على Laravel وعلى Node معًا، فلا يكفي أن يتّفقا.
import { inbound, text } from './scenarios_hooks.mjs'
import { set } from './scenarios_panel.mjs'
import { deliver, job, PAY, press, sql } from './scenarios_orders.mjs'
const X = '/admin/whatsapp-inbox'
const n = (r, t) => r.rows[t]?.inserted.length ?? 0, hits = (r, u) => r.calls.filter((c) => c.method === 'POST' && c.url.endsWith(u)).length
const times = (k, x) => ({ parallel: Array(k).fill(x) })
export default (id) => {
  const tpl = (b, ev) => `insert into whatsapp_template_mappings (scope_type, business_id, event_type, template_name, language_code, enabled, meta_status, approved_languages, body_by_language, created_at, updated_at) values ('${b ? 'business' : 'platform'}', ${b ?? 'null'}, '${ev}', 't_${ev}', 'ar', true, 'APPROVED', '["ar","en"]', '{"ar":"متجر {{1}} رقم {{2}}"}', now(), now()) on conflict do nothing`
  const row = (cls, v) => sql(`insert into jobs (queue, attempts, reserved_at, available_at, created_at, payload) select 'whatsapp', 0, null, 0, 0, replace('${id.jobs[cls].replaceAll("'", "''")}', 'i:424242', 'i:' || (${v}))`)
  const paid = (k = 'm_queued', x = '') => sql(`update whatsapp_messages set status = 'queued', provider_message_id = null, sent_at = null, order_id = null, customer_invoice_id = ${k === 'm_queued' ? id.inv1 : id.inv4}, event_type = 'invoice_paid', metadata = '{"amount":4.5}'${x} where id = ${id[k]}`), send = (k = 'm_queued') => row('SendWhatsAppMessage', id[k])
  const d = (name, steps, count, want, x = {}) => ({ name: `dup ${name}`, as: null, anyOrder: true, ...x, steps, invariant: count, want })
  // رسالةُ الدفع: ورقةٌ تُرفع ثمّ قالبٌ يحملها
  const msg = (r) => ({ files: hits(r, '/media'), sent: hits(r, '/messages'), left: r.rows.jobs?.inserted.length ?? 0, dead: n(r, 'failed_jobs') }), one = { files: 1, sent: 1, left: 0, dead: 0 }
  const issue = row('IssueWhatsAppOrderPayment', 'select max(id) from whatsapp_order_sessions'), pay = { other: PAY }
  const money = (r) => ({ invoices: n(r, 'customer_invoices'), entries: n(r, 'journal_entries'), lines: n(r, 'journal_lines'), links: n(r, 'customer_payment_links'), paymob: r.calls.filter((c) => /payment-links/.test(c.url)).length }), once = { invoices: 1, entries: 1, lines: 2, links: 1, paymob: 1 }
  const call = (fn, ...args) => ({ call: { fn, args } }), told = (r) => ({ rows: n(r, 'whatsapp_messages'), jobs: n(r, 'jobs') }), told1 = { rows: 1, jobs: 1 }
  const on = [tpl(1, 'invoice_paid'), tpl(1, 'order_ready'), tpl(5, 'order_ready'), ...set('wa_on_ready', '1', 1), ...set('wa_on_ready', '1', 5), ...set('wa_on_invoice_paid', '1', 1)]
  const boom = ["create or replace function public.c16_boom() returns trigger language plpgsql as $$ begin if new.status = 'sent' then raise exception 'boom'; end if; return new; end $$", 'drop trigger if exists c16_boom on whatsapp_messages', 'create trigger c16_boom before update on whatsapp_messages for each row execute function public.c16_boom()'], calm = sql('drop trigger if exists c16_boom on whatsapp_messages')
  const month = (used, limit) => [`update businesses set whatsapp_monthly_limit = ${limit} where id = 4`, `insert into whatsapp_usage_periods (business_id, period_year, period_month, used, created_at, updated_at) values (4, extract(year from now())::int, extract(month from now())::int, ${used}, now(), now()) on conflict do nothing`]
  const act = (p) => ({ as: 'admin_e', path: `${X}/${id.ch_guided}/order/${p}`, body: {}, from: X }), prepared = call('WhatsAppOrders::prepared', { sql: 'select max(id) v from customer_invoices' })
  return [
    // ── الرسائل
    d('عاملان معًا على مهمّةٍ واحدة', [paid(), send(), times(2, job)], msg, one), d('أربعةُ عمّالٍ على مهمّةٍ واحدة', [paid(), send(), times(4, job)], msg, one),
    d('المهمّةُ في صفّين تباعًا', [paid(), send(), send(), job, job], msg, one),
    d('عاملٌ مات بعد أن أُرسلت: تُلتقط ولا تُرسل', [sql(`update whatsapp_messages set status = 'sent', event_type = 'invoice_paid', customer_invoice_id = ${id.inv1} where id = ${id.m_queued}`), send(), sql('update jobs set reserved_at = 1, attempts = 1'), job], msg, { ...one, files: 0, sent: 0 }),
    d('عاملٌ مات قبل أن تُرسل: تُرسل مرّة', [paid(), send(), sql('update jobs set reserved_at = 1, attempts = 1'), job, job], msg, one),
    d('عاملٌ يحملها الآن: لا يأخذها آخر', [paid(), send(), sql('update jobs set reserved_at = extract(epoch from now())::int, attempts = 1'), times(2, job)], msg, { ...one, files: 0, sent: 0, left: 1 }),
    // يطابق Laravel ويُذكر في docs/LARAVEL-DIFFERENCES: قبلتها Meta وتعذّر حفظُ «أُرسلت» فتُعاد، ويقرؤها الزبونُ ثلاثًا
    d('قاعدةٌ تعطّلت بعد قبول Meta: ثلاثُ رسائل كما في Laravel', [paid(), send(), job, { job: true, ripe: true }, { job: true, ripe: true }, calm], msg, { files: 3, sent: 3, left: 0, dead: 1 }, { before: boom }),
    d('آخرُ رسالةٍ في حصّة الشهر يطلبها عاملان', [paid('mp_two4'), paid('mp_one'), send('mp_two4'), send('mp_one'), times(2, job)], (r) => ({ ...msg(r), used: r.rows.whatsapp_usage_periods?.updated.map((x) => Number(x.after.used)) ?? null }), { files: 1, sent: 1, left: 0, dead: 0, used: [10] }, { before: [tpl(null, 'invoice_paid'), ...month(9, 10)] }),
    d('حُجزت حصّتُها ومات العامل: لا تُحجز ثانية', [paid('mp_two4', ", quota_consumed = true, quota_source = 'monthly'"), send('mp_two4'), job], (r) => ({ ...msg(r), used: n(r, 'whatsapp_usage_periods') + (r.rows.whatsapp_usage_periods?.updated.length ?? 0) }), { ...one, used: 0 }, { before: [tpl(null, 'invoice_paid'), ...month(9, 10)] }),
    // ── الأحداث: صفٌّ واحد ومهمّةٌ واحدة مهما تكرّر الحدث
    ...[['دفعُ الرابط', call('WhatsAppAutomation::handlePaidLink', { model: 'CustomerPaymentLink', id: id.pay1 })], ['حالةُ الطلب', call('WhatsAppAutomation::handle', { model: 'Order', id: id.ord1 }, 'order_ready')], ['حالةُ التجهيز', call('WhatsAppAutomation::handlePreparation', 5, id.prep5, 'قيد التجهيز', 'جاهز')], ['دفعُ الفاتورة', call('WhatsAppAutomation::handleInvoice', { model: 'CustomerInvoice', id: id.inv1 }, 'invoice_paid')]].flatMap(([k, c]) => [d(`${k}: الحدثُ ثلاثًا معًا`, [times(3, c)], told, told1, { before: on }), d(`${k}: الحدثُ ثلاثًا تباعًا`, [c, c, c], told, told1, { before: on })]),
    // ── الأتمتة: الإشعارُ نفسُه من Meta مرّةً بعد مرّة
    d('كلمةُ الأتمتة والإشعارُ نفسُه خمسًا', (() => { const same = { hook: inbound('api', text('96893330009', 'دوام')) }; return [times(3, same), same, same] })(), (r) => ({ runs: n(r, 'channel_automation_runs'), sent: hits(r, '/messages'), kept: r.rows.whatsapp_chat_messages?.inserted.filter((x) => x.direction === 'in').length }), { runs: 1, sent: 1, kept: 1 }),
    // ── المال: فاتورةٌ وقيدٌ ورابطٌ واحد
    d('إصدارُ الفاتورة: عاملان على صفّين معًا', [...deliver, press(0), issue, times(2, job)], money, once, pay), d('إصدارُ الفاتورة: صفّان تباعًا', [...deliver, press(0), issue, issue, job, job, job], money, once, pay),
    d('إصدارُ الفاتورة: عاملٌ مات بعد القيد', [...deliver, press(0), job, issue, sql('update jobs set reserved_at = 1, attempts = 0'), job], money, once, pay),
    d('إصدارُ الفاتورة ثمّ إعادةُ الرابط مرّتين معًا', [...deliver, press(0), job, times(2, act('resend-link'))], money, once, pay), d('إعادةُ الرابط تسابق المهمّة', [...deliver, press(0), { parallel: [job, act('resend-link'), act('resend-link')] }], money, once, pay),
    d('تأكيدُ الدفع ثلاثًا معًا: رسالةٌ واحدة', [...deliver, press(0), job, times(3, prepared)], (r) => ({ ...money(r), thanks: r.calls.filter((c) => /messages$/.test(c.url) && /استلمنا|دفع/.test(JSON.stringify(c.body)) && !/paymob|pay1|رابط/.test(JSON.stringify(c.body))).length }), { ...once, thanks: 1 }, pay),
  ]
}
