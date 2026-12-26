// C16 — التزامن: حيث يقفل Laravel صفًّا أو مفتاحًا. الطلباتُ معًا على ستّة عمّال PHP ثمّ على Node؛ تُقارَن الحالاتُ مرتّبةً والصفوفُ مجموعةً بلا معرّفاتها.
import { inbound, text, env, val } from './scenarios_hooks.mjs'
import { graph, set } from './scenarios_panel.mjs'
import { deliver, PAY } from './scenarios_orders.mjs'
const X = '/admin/whatsapp-inbox', W = '/admin/integrations/whatsapp', NEW = '96891119999'
const times = (n, f) => ({ parallel: Array.from({ length: n }, (_, i) => f(i)) })
const race = (name, steps, x = {}) => ({ name: `race ${name}`, as: null, anyOrder: true, ...x, steps: [steps].flat() })
// ignore: أيُّ المتسابقين يصل أخيرًا، وأيُّ ردٍّ يأخذ أيَّ رقمٍ من البديل — ليس حكمًا في أيٍّ من النظامين
export default (id) => {
  const same = inbound('api', text(NEW, 'مرحبا')), act = (p) => ({ as: 'admin_e', path: `${X}/${id.ch_guided}/order/${p}`, body: {}, from: X })
  const auto = { name: 'أتمتة', match: 'contains', keywords: ['هلا'], excluded: [], reply_ar: 'أهلًا', reply_en: 'Hi', buttons: [], cooldown_minutes: 30, status: 'published' }
  const full = (n) => `insert into channel_automations (business_id, channel, name, trigger, match, keywords, status, cooldown_minutes) select 1, 'whatsapp', 'n'||g, 'keyword', 'contains', '["x"]', 'draft', 60 from generate_series(1, ${n} - (select count(*) from channel_automations where business_id = 1 and channel = 'whatsapp')::int) g`
  const st = (wamid, status) => ({ hook: env('plat', val('plat', { statuses: [{ id: wamid, status, timestamp: '1766000000', recipient_id: '96891110001' }] })) })
  const ig = { hook: { object: 'instagram', entry: [{ id: '17841400000000001', time: 1766000000, changes: [{ field: 'comments', value: { id: '17800900', from: { id: '556', username: 'cust' }, text: 'كم؟', media: { id: '17900000000000001' } } }] }] }, path: '/webhooks/instagram' }
  const pilot = set('whatsapp_merchant_link_pilot', '1,2,3,5'), bare = (b) => [`delete from whatsapp_sender_adoptions where business_id = ${b}`, `delete from whatsapp_connections where business_id = ${b}`], code = 'AQD-short-lived-code-0123456789'
  // ‎WhatsAppOnboarding::save‎ يفحص ثمّ يُنشئ بلا قفل: الخاسرُ إمّا يُحدّث الصفَّ أو يردّه فهرسُ الرقم الفريد (500) — في النظامين
  const linked = (r) => ({ codes: r.replies.flat().every((x) => [302, 500].includes(x.status)) && r.replies.flat().some((x) => x.status === 302), connections: r.rows.whatsapp_connections?.inserted.length, adoptions: r.rows.whatsapp_sender_adoptions?.inserted.filter((x) => !x.released_at).length > 0 })
  return [
    race('الإشعارُ نفسُه أربعًا', times(4, () => ({ hook: same })), { must: 'whatsapp_chat_messages' }),
    race('رسالتان من جديدٍ معًا: محادثةٌ وترحيبٌ واحد', times(3, () => ({ hook: inbound('api', text(NEW, 'مرحبا')) })), { invariant: (r) => ({ codes: r.replies.flat().map((x) => x.status), chats: r.rows.whatsapp_chats?.inserted.length, texts: r.rows.whatsapp_chat_messages?.inserted.length, replied: r.rows.whatsapp_inbound_messages?.inserted.filter((x) => x.replied_at).length, sent: r.calls.length }) }),
    race('زبائنُ مختلفون معًا', times(4, (i) => ({ hook: inbound('api', text('9689111888' + i, 'x')) })), { must: 'whatsapp_chats' }),
    race('الحالةُ نفسُها معًا على المشترك', times(3, () => st('wamid.C16.p.two4', 'delivered'))),
    race('تعليقُ إنستقرام نفسُه معًا', times(3, () => ig), { invariant: (r) => ({ codes: r.replies.flat().map((x) => x.status), events: r.rows.instagram_events?.inserted.length, jobs: r.rows.jobs?.inserted.length }) }),
    race('كلمةُ الأتمتة ثلاثًا معًا: ردٌّ واحد', times(3, () => ({ hook: inbound('api', text(NEW, 'سعر')) })), { invariant: (r) => ({ runs: r.rows.channel_automation_runs?.inserted.map((x) => x.status).sort(), sent: r.calls.length }) }),
    // الحدُّ (50) يُفحص بلا قفلٍ في Laravel، فقد يُتجاوز في سباق — في النظامين
    race('أتمتةٌ عند الحدّ', times(3, () => ({ as: 'admin_a', path: `${W}/automations`, body: auto, from: `${W}/automations` })), { before: full(49), invariant: (r) => ({ codes: r.replies.flat().map((x) => x.status), some: r.rows.channel_automations?.inserted.length >= 1 }) }),
    race('فحصُ الدفع معًا', times(2, () => ({ as: 'admin_c', path: `${W}/billing/request`, body: {}, from: W })), { before: "update whatsapp_billings set state = 'unverified', evidence = null", stub: graph({ waba: '600000000000003', phone: '610000000000003', funding: null }) }),
    race('رمزُ الربط معًا', times(2, () => ({ as: 'admin_a', path: `${W}/embedded-signup/callback`, body: { code }, from: W })), { before: [...pilot, ...bare(1)], stub: graph(), invariant: linked }),
    race('رابطُ العميل معًا', [{ as: 'visitor', path: `/connect/whatsapp/${('live' + 't'.repeat(40)).slice(0, 40)}`, method: 'GET', xhr: false }, times(2, () => ({ as: 'visitor', path: '/connect/whatsapp', body: { code, shop_confirmed: true }, from: '/connect/whatsapp' }))], { before: [...pilot, ...bare(3)], stub: graph(), must: 'whatsapp_connections' }),
    race('أوّلُ كلمةٍ مرّتين: طلبٌ مفتوحٌ واحد', times(3, () => ({ say: 'طلب' })), { must: 'whatsapp_order_sessions', ignore: ['wamid'] }),
    race('التأكيدُ من زرّين معًا: فاتورةٌ واحدة', [...deliver, times(2, () => ({ press: 0 })), { job: true }, { job: true }], { other: PAY, must: 'customer_invoices' }),
    race('موظّفان يستلمان معًا', [{ say: 'طلب' }, times(3, () => act('take-over'))], { must: 'whatsapp_order_sessions' }),
    race('إنهاءٌ واستلامٌ معًا ثمّ كلامٌ جديد', [{ say: 'طلب' }, times(2, () => act('close')), { say: 'طلب' }], { must: 'whatsapp_order_sessions' }),
  ]
}
