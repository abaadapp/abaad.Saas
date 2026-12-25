// تذكيرُ السداد: رسالةٌ تُصفّ مرّةً لكلّ فاتورةٍ وحدث، ولا تخرج (لا عاملَ هنا). شيفرةُ C16: تُقارَن حيث توجد
import { createCipheriv, createHmac } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
const C16 = existsSync(new URL('../../server/app/t11/gen/generated/classes/WhatsAppAutomation.ts', import.meta.url))
const KEY = Buffer.from(/^APP_KEY=base64:(.*)$/m.exec(readFileSync(new URL('../../laravel-ref/.env', import.meta.url), 'utf8'))[1], 'base64')
const ENC = (() => { const iv = Buffer.alloc(16, 7), c = createCipheriv('aes-256-cbc', KEY, iv), value = Buffer.concat([c.update('synthetic'), c.final()]).toString('base64'), i = iv.toString('base64'); return Buffer.from(JSON.stringify({ iv: i, value, mac: createHmac('sha256', KEY).update(i + value).digest('hex'), tag: '' })).toString('base64') })()
const RM = 'invoices:remind', EV = ['invoice_due_soon', 'invoice_overdue']
let seq = 0
const inv = async (h, due_at, o = {}, bid = 2) => { const c = await h.customer(bid); await h.q('update customers set phone = $1 where id = $2', ['9000' + String(1000 + ++seq), c.id]); return h.ins('customer_invoices', { business_id: bid, customer_id: c.id, number: 'RM-' + seq, status: 'صادرة', total: '10.000', issued_by_at: '2026-05-01 09:00:00', due_at, ...o }) }
/** متجرٌ حقيقيٌّ فعّل المفتاحين، وخطُّ المنصّة وقوالبُه */
const ready = async (h, bid = 2, on = '1') => {
  seq = 0; await h.q("update businesses set whatsapp_enabled = true, is_demo = false, whatsapp_mode = 'abaad_shared' where id = $1", [bid]); await h.q("delete from settings where business_id is null and key like 'whatsapp%'"); await h.setting(null, 'whatsapp_enabled', '1'); await h.setting(null, 'whatsapp_shared_enabled', '1')
  await h.q('delete from whatsapp_connections'); await h.q('delete from whatsapp_template_mappings'); await h.ins('whatsapp_connections', { owner_type: 'platform', purpose: 'notifications', status: 'active', phone_number_id: 'SYNTH-1', access_token: ENC, waba_id: '9000' })
  for (const e of EV) { await h.ins('whatsapp_template_mappings', { scope_type: 'platform', event_type: e, enabled: true, template_name: 'synthetic_' + e, language_code: 'ar', meta_status: 'APPROVED' }); if (on !== null) await h.setting(bid, 'wa_on_' + e, on) }
}
const sent = (soon, over) => (d) => { const m = d.whatsapp_messages?.inserted ?? [], n = (e) => m.filter((r) => r.event_type === e && r.status === 'queued').length, got = [n(EV[0]), n(EV[1]), (d.jobs?.inserted ?? []).length]; return JSON.stringify(got) === JSON.stringify([soon, over, soon + over]) ? null : `soon, overdue, jobs: ${got} ${m.map((r) => r.status + ':' + r.error_code)}` }
const t = (name, setup, extra = {}) => ({ name: `${RM}/${name}`, now: '2026-06-10 09:00:00', env: { QUEUE_CONNECTION: 'database' }, run: [[RM], [RM]], setup, ...extra })
const days = async (h, bid) => { for (const d of ['2026-05-01', '2026-06-08', '2026-06-09', '2026-06-10', '2026-06-13', '2026-06-14', null]) await inv(h, d, {}, bid) }
export default C16 ? [
  t('nothing-open', async (h) => { await ready(h); await h.q('delete from customer_invoices') }, { writes: false }),
  t('by-the-day-it-is-due-and-once', async (h) => { await ready(h); await days(h) }, { expect: sent(3, 2) }),
  t('in-arabic', async (h) => { await ready(h); await days(h) }, { locale: 'ar', expect: sent(3, 2) }),
  t('at-the-edges-of-the-day', async (h) => { await ready(h); await days(h) }, { run: [{ now: '2026-06-10 00:00:00', list: [RM] }, { now: '2026-06-10 23:59:59', list: [RM] }, { now: '2026-06-11 00:00:00', list: [RM] }], expect: sent(4, 3) }),
  t('paid-part-paid-and-cancelled', async (h) => { await ready(h); for (const amount of ['10.000', '4.000']) { const i = await inv(h, '2026-06-01'); const p = await h.ins('customer_payments', { business_id: 2, customer_id: i.customer_id, number: 'P' + amount, amount, method: 'نقدي', occurred_at: '2026-06-02' }); await h.ins('customer_payment_allocations', { customer_payment_id: p.id, customer_invoice_id: i.id, amount }) } await inv(h, '2026-06-01', { status: 'ملغاة' }) }, { expect: sent(0, 1) }),
  t('switched-off-by-the-shop', async (h) => { await ready(h, 2, '0'); await days(h) }, { writes: false }), t('never-chosen-by-the-shop', async (h) => { await ready(h, 2, null); await days(h) }, { writes: false }),
  t('the-shop-with-its-own-list-of-events-has-none-of-these', async (h) => { await ready(h, 5); await days(h, 5) }, { writes: false }),
  t('no-whatsapp-on-the-platform', async (h) => { await ready(h); await h.setting(null, 'whatsapp_enabled', '0'); await h.setting(null, 'whatsapp_shared_enabled', '0'); await h.q('update businesses set whatsapp_enabled = false where id = 2'); await days(h) }, { writes: false }),
  t('a-demo-shop-is-left-out', async (h) => { await ready(h); await h.q('update businesses set is_demo = true where id = 2'); await days(h) }, { writes: false }),
  t('one-shop-only', async (h) => { await ready(h, 3); await ready(h); await days(h, 2); await days(h, 3) }, { run: [[RM, '--business=2']], expect: sent(3, 2) }),
  t('two-shops', async (h) => { await ready(h, 3); await ready(h); await days(h, 2); await days(h, 3) }, { run: [[RM, '--business=0'], [RM, '--business=999999']], expect: sent(6, 4) }),
  t('a-customer-without-a-phone', async (h) => { await ready(h); const i = await inv(h, '2026-06-01'); await h.q('update customers set phone = null where id = $1', [i.customer_id]) }, { writes: undefined }),
] : []
