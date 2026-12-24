// C16 — إشعاراتُ Meta الواردة: المصافحةُ والتوقيعُ والرسائلُ والحالاتُ وحقولُ الحساب والتعايش والقوالب، وأبوابُ إنستقرام.
import { SECRET_APP, sign } from './runner.mjs'
export const NOW = () => Math.floor(Date.now() / 1000)
const T = (min = 0) => String(NOW() - min * 60)
export const PID = { plat: '710000000000001', sales: '710000000000002', api: '610000000000001', coex: '610000000000011', own: '610000000000002', locked: '610000000000003', guided: '610000000000005' }
export const WABA = { plat: '700000000000000', api: '600000000000001', coex: '600000000000011', own: '600000000000002', locked: '600000000000003', guided: '600000000000005' }
export const OWN = '/webhooks/whatsapp/m/c16ownKey' + 'Ab3'.repeat(10)
export const env = (line, value, field = 'messages', waba = WABA[line]) => ({ object: 'whatsapp_business_account', entry: [{ id: waba, changes: [{ field, value }] }] })
export const val = (line, x = {}) => ({ messaging_product: 'whatsapp', metadata: { display_phone_number: '968', phone_number_id: PID[line] ?? line }, ...x })
let w = 0
export const text = (from, body, x = {}) => ({ from, id: `wamid.C16.new.${++w}`, timestamp: T(1), type: 'text', text: { body }, ...x })
export const inbound = (line, m, x = {}) => env(line, val(line, { contacts: [{ profile: { name: 'مريم 🌷' }, wa_id: [m].flat()[0]?.from }], messages: [m].flat(), ...x }))
const st = (id, status, x = {}) => ({ id, status, timestamp: '1766000000', recipient_id: '96891110001', ...x })
const statuses = (line, s) => env(line, val(line, { statuses: [s].flat() }))
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
const file = (id, mime, x = {}) => [{ url: `/${id}`, method: 'GET', json: { url: `http://127.0.0.1:${process.env.T11_STUB_PORT ?? 8981}/dl/${id}`, mime_type: mime } }, { url: `/dl/${id}`, bytes: PNG, type: mime, ...x }].reverse()
const crmOn = "insert into settings (business_id, key, value) values (null, 'crm_whatsapp_shared', '1')"
const salesOn = "update whatsapp_connections set status = 'active' where phone_number_id = '710000000000002'"
export const set = (k, v, b = 'null') => [`delete from settings where key = '${k}' and business_id is not distinct from ${b}`, `insert into settings (business_id, key, value) values (${b}, '${k}', '${v}')`]
const IG = '/webhooks/instagram', IG1 = '17841400000000001'
const signed = (o, secret = SECRET_APP) => { const p = Buffer.from(JSON.stringify(o)).toString('base64url'); const s = Buffer.from(sign(p, secret).slice(7), 'hex').toString('base64url'); return `${s}.${p}` }
const igHook = (entry) => ({ object: 'instagram', entry: [entry].flat() })
const h = (name, hook, x = {}) => { const { must, stub, before, expect, probe, ...step } = x; return { name, as: null, must, stub, before, expect, probe, steps: [hook].flat().map((k) => ({ hook: k, ...step })) } }

export default (id) => {
  const C1 = '96891110001', C2 = '96891110002', NEW = '96891119999'
  const get = (name, path, expect) => ({ name, as: null, expect, steps: [{ hook: true, method: 'GET', path }] })
  return [
    // ── المصافحة بمفاتيحَ مصفوفة (Laravel: ‎(string) $array‎ يُرمى ⇒ 500)
    ...['/webhooks/whatsapp', OWN, IG].flatMap((p) => { const good = p === OWN ? 'synthetic-b-verify-token' : p === IG ? id.ig_verify : 't11-synthetic-verify-token'; return [
      get(`verify ${p.slice(0, 22)} صحيحة`, `${p}?hub.mode=subscribe&hub.verify_token=${good}&hub.challenge=77`, 200),
      get(`verify ${p.slice(0, 22)} رمزٌ مصفوفة`, `${p}?hub.mode=subscribe&hub.verify_token[]=x&hub.challenge=77`, 500),
      get(`verify ${p.slice(0, 22)} تحدٍّ مصفوفة`, `${p}?hub.mode=subscribe&hub.verify_token=${good}&hub.challenge[]=1`, 500),
      get(`verify ${p.slice(0, 22)} وضعٌ مصفوفة`, `${p}?hub.mode[]=subscribe&hub.verify_token=${good}&hub.challenge=1`, 403),
      get(`verify ${p.slice(0, 22)} رمزٌ مصفوفة ووضعٌ خاطئ`, `${p}?hub.mode=x&hub.verify_token[]=x`, 403)] }),
    // ── رسالةٌ على رقم المتجر: الصندوق ثمّ الردُّ الآليّ
    h('in نصٌّ من عميلٍ معروف', inbound('api', text(C1, 'السلام عليكم')), { must: 'whatsapp_chat_messages' }),
    h('in نصٌّ من جديدٍ ⇒ ترحيبٌ يخرج', inbound('api', text(NEW, 'Hello there')), { must: 'whatsapp_inbound_messages' }),
    h('in عميلٌ إنجليزيّ', inbound('api', text(C2, 'hi')), { must: 'whatsapp_inbound_messages' }),
    h('in رقمٌ على عميلين لا يُنسب', inbound('api', text('96891110003', 'x')), { must: 'whatsapp_chats' }),
    h('in المكرّرُ مرّتين', [inbound('api', text(NEW, 'مرّة', { id: 'wamid.dup' })), inbound('api', text(NEW, 'مرّة', { id: 'wamid.dup' }))], { must: 'whatsapp_chat_messages' }),
    h('in رسالتان من الرقم نفسه: مهلةُ الترحيب', [inbound('api', text(NEW, 'أ')), inbound('api', text(NEW, 'ب'))], { must: 'whatsapp_inbound_messages' }),
    h('in عدّةُ رسائلَ في إشعارٍ واحد', inbound('api', [text(NEW, 'أ'), text(C1, 'ب'), text(NEW, 'ج')]), { must: 'whatsapp_chat_messages' }),
    h('in رسالةٌ بلا معرّف', inbound('api', { from: NEW, type: 'text', text: { body: 'x' } }), { must: 'whatsapp_connections' }),
    h('in رقمُ مُرسِلٍ لا يُقرأ', inbound('api', text('12', 'x')), { must: 'whatsapp_connections' }),
    h('in بلا مُرسِل', inbound('api', { id: 'wamid.nofrom', type: 'text', text: { body: 'x' } }), { must: 'whatsapp_connections' }),
    h('in قديمةٌ خارج النافذة', inbound('api', text(NEW, 'قديمة', { timestamp: T(60 * 30) })), { must: 'whatsapp_inbound_messages' }),
    h('in وقتُها في المستقبل', inbound('api', text(NEW, 'غدًا', { timestamp: String(NOW() + 7200) })), { must: 'whatsapp_chat_messages' }),
    h('in بلا وقت', inbound('api', text(NEW, 'الآن', { timestamp: undefined })), { must: 'whatsapp_chat_messages' }),
    h('in أقدمُ من آخر واردٍ في المحادثة', inbound('api', text(C1, 'متأخّرة', { timestamp: T(60 * 5) })), { must: 'whatsapp_chats' }),
    h('in نصٌّ طويلٌ جدًّا ومعاينتُه', inbound('api', text(NEW, 'كلمة  🌷\n'.repeat(900))), { must: 'whatsapp_chat_messages' }),
    h('in أرقامٌ هنديّة ومسافات', inbound('api', text(NEW, '  طلب ١٢٣  ')), { must: 'whatsapp_chat_messages' }),
    h('in نصٌّ فارغ', inbound('api', text(NEW, '   ')), { must: 'whatsapp_chat_messages' }),
    h('in نصٌّ بصيغةٍ مشوَّهة (نصٌّ بدل كائن)', inbound('api', { ...text(NEW, 'x'), text: 'abc' }), {}),
    h('in نصٌّ جسمُه مصفوفة ⇒ 500', inbound('api', { ...text(NEW, 'x'), text: { body: ['a'] } }), {}),
    h('in زرٌّ من قالب', inbound('api', { ...text(NEW, ''), type: 'button', text: undefined, button: { text: 'نعم', payload: 'P' } }), { must: 'whatsapp_chat_messages' }),
    h('in ردُّ زرٍّ تفاعليّ', inbound('api', { ...text(NEW, ''), type: 'interactive', text: undefined, interactive: { type: 'button_reply', button_reply: { id: 'a', title: 'اختيار' } } }), { must: 'whatsapp_chat_messages' }),
    h('in ردُّ قائمة', inbound('api', { ...text(NEW, ''), type: 'interactive', text: undefined, interactive: { type: 'list_reply', list_reply: { id: 'a', title: 'صفّ' } } }), { must: 'whatsapp_chat_messages' }),
    ...['reaction', 'system', 'unsupported', 'order', 'location', 'contacts', 'zzz', ''].map((type) => h(`in نوعُ «${type}» بلا محتوى`, inbound('api', { from: NEW, id: `wamid.t.${type || 'none'}`, timestamp: T(1), type }), { must: 'whatsapp_chat_messages' })),
    h('in موقع', inbound('api', { ...text(NEW, ''), type: 'location', location: { latitude: 23.588, longitude: 58.3829, name: 'المتجر', address: 'مسقط' } }), { must: 'whatsapp_chat_messages' }),
    h('in موقعٌ بإحداثيّاتٍ خارج الأرض', inbound('api', { ...text(NEW, ''), type: 'location', location: { latitude: 123, longitude: 58 } }), { must: 'whatsapp_chat_messages' }),
    h('in جهاتُ اتّصال', inbound('api', { ...text(NEW, ''), type: 'contacts', contacts: [{ name: { formatted_name: 'أحمد' }, phones: [{ phone: '+968 9' }] }, { name: {} }, { phones: [{ phone: '1' }] }] }), { must: 'whatsapp_chat_messages' }),
    // ملفّات
    h('in صورةٌ تُنزَّل وتُحفظ', inbound('api', { ...text(NEW, ''), type: 'image', image: { id: '5501', mime_type: 'image/png', caption: 'هذه' } }), { stub: file('5501', 'image/png'), must: 'whatsapp_chat_attachments' }),
    h('in وثيقةٌ باسمها', inbound('api', { ...text(NEW, ''), type: 'document', document: { id: '5502', mime_type: 'application/pdf', filename: 'طلب.pdf' } }), { stub: file('5502', 'application/pdf'), must: 'whatsapp_chat_attachments' }),
    h('in رسالةٌ صوتيّة', inbound('api', { ...text(NEW, ''), type: 'audio', audio: { id: '5503', mime_type: 'audio/ogg; codecs=opus', voice: true } }), { stub: file('5503', 'audio/ogg'), must: 'whatsapp_chat_attachments' }),
    h('in مقطعٌ وملصق', inbound('api', [{ ...text(NEW, ''), type: 'video', video: { id: '5504', mime_type: 'video/mp4' } }, { ...text(NEW, ''), type: 'sticker', sticker: { id: '5505', mime_type: 'image/webp' } }]), { stub: [...file('5504', 'video/mp4'), ...file('5505', 'image/webp')], must: 'whatsapp_chat_attachments' }),
    h('in ملصقٌ أكبر من الحدّ', inbound('api', { ...text(NEW, ''), type: 'sticker', sticker: { id: '5506', mime_type: 'image/webp' } }), { stub: file('5506', 'image/webp', { bytes: undefined, text: 'x'.repeat(513 * 1024) }), must: 'whatsapp_chat_messages' }),
    h('in نوعُ ملفٍّ لا نحفظه', inbound('api', { ...text(NEW, ''), type: 'document', document: { id: '5507', mime_type: 'application/zip', filename: 'a.zip' } }), { must: 'whatsapp_chat_messages' }),
    h('in ميتا لا تعطي الرابط', inbound('api', { ...text(NEW, ''), type: 'image', image: { id: '5508', mime_type: 'image/png' } }), { stub: [{ url: '/5508', status: 401, json: { error: { message: 'Session expired', code: 190 } } }], must: 'whatsapp_chat_messages' }),
    h('in التنزيلُ يردّ 404', inbound('api', { ...text(NEW, ''), type: 'image', image: { id: '5509', mime_type: 'image/png' } }), { stub: file('5509', 'image/png', { status: 404 }), must: 'whatsapp_chat_messages' }),
    h('in الملفُّ فارغ', inbound('api', { ...text(NEW, ''), type: 'image', image: { id: '5510', mime_type: 'image/png' } }), { stub: file('5510', 'image/png', { bytes: undefined, text: '' }), must: 'whatsapp_chat_messages' }),
    h('in الشبكةُ تنقطع عند السؤال', inbound('api', { ...text(NEW, ''), type: 'image', image: { id: '5511', mime_type: 'image/png' } }), { stub: [{ url: '/5511', down: true }], must: 'whatsapp_chat_messages' }),
    // الردُّ الآليّ وأحواله
    h('auto مطفأ', inbound('api', text(NEW, 'مرحبًا')), { before: set('whatsapp_autoreply_enabled', '0', 1), must: 'whatsapp_inbound_messages' }),
    h('auto نصُّ المتجر وفرعُه', inbound('api', text(NEW, 'مرحبًا')), { before: [...set('whatsapp_autoreply_ar', 'أهلًا', 1), ...set('whatsapp_autoreply_en', 'Hey', 1), `insert into settings (business_id,key,value) select 1,'whatsapp_autoreply_branch_id',min(id) from branches where business_id=1`], must: 'whatsapp_inbound_messages' }),
    h('auto ميتا تردّ الرسالة', inbound('api', text(NEW, 'مرحبًا')), { stub: [{ url: '/messages', status: 400, json: { error: { code: 131030, message: 'Recipient not in allowed list' } } }], must: 'whatsapp_inbound_messages' }),
    h('auto ميتا بلا معرّف رسالة', inbound('api', text(NEW, 'مرحبًا')), { stub: [{ url: '/messages', json: { messages: [] } }], must: 'whatsapp_inbound_messages' }),
    h('auto الشبكةُ منقطعة', inbound('api', text(NEW, 'مرحبًا')), { stub: [{ url: '/messages', down: true }], must: 'whatsapp_inbound_messages' }),
    h('auto واتساب موقوفٌ في المنصّة', inbound('api', text(NEW, 'مرحبًا')), { before: set('whatsapp_enabled', '0'), must: 'whatsapp_inbound_messages' }),
    h('auto المتجرُ بلا رقمٍ خاصّ', inbound('api', text(NEW, 'مرحبًا')), { before: 'update businesses set whatsapp_own_allowed = false where id = 1', must: 'whatsapp_inbound_messages' }),
    h('auto الوصلةُ مفصولة', inbound('api', text(NEW, 'مرحبًا')), { before: `update whatsapp_connections set status = 'inactive' where id = ${id.c_api}`, must: 'whatsapp_inbound_messages' }),
    h('auto صندوقُ المتجر مغلق', inbound('api', text(NEW, 'مرحبًا')), { before: 'update businesses set whatsapp_enabled = false where id = 1', must: 'whatsapp_inbound_messages' }),
    h('auto على رقم تطبيق الأعمال', inbound('coex', text(NEW, 'مرحبًا')), { must: 'whatsapp_inbound_messages' }),
    // أتمتةُ الكلمات
    h('kw ساعاتُ العمل بأزرار', inbound('api', text(C1, 'وش ساعات العمل؟')), { must: 'channel_automation_runs' }),
    h('kw بمتغيّراتها وبلا محادثةٍ سابقة', inbound('api', text(NEW, 'الدوام')), { must: 'channel_automation_runs' }),
    h('kw بالإنجليزيّة', inbound('api', text(C2, 'دوام')), { must: 'channel_automation_runs' }),
    h('kw رابطٌ وسعر', inbound('api', text(NEW, 'بكم الباقة')), { must: 'channel_automation_runs' }),
    h('kw مطابقةٌ تامّة بقائمة', inbound('api', text(NEW, 'wifi')), { must: 'channel_automation_runs' }),
    h('kw مستثناة', inbound('api', text(NEW, 'لا wifi')), { must: 'whatsapp_inbound_messages' }),
    h('kw مسودّةٌ لا تعمل', inbound('api', text(NEW, 'مسودة')), { must: 'whatsapp_inbound_messages' }),
    h('kw بملفٍّ مرفق', inbound('api', text(NEW, 'القائمة')), { must: 'channel_automation_runs' }),
    h('kw ملفٌّ يفشل رفعُه', inbound('api', text(NEW, 'القائمة')), { stub: [{ url: '/media', status: 500, json: { error: { code: 131053, message: 'Media upload error' } } }], must: 'channel_automation_runs' }),
    h('kw مهلتُها', [inbound('api', text(NEW, 'دوام')), inbound('api', text(NEW, 'دوام'))], { must: 'channel_automation_runs' }),
    h('kw موظّفٌ ردّ للتوّ', inbound('api', text(C1, 'دوام')), { before: `insert into whatsapp_chat_messages (business_id, chat_id, direction, body, status, sender_user_id, created_at, updated_at) values (1, ${id.ch_open}, 'out', 'x', 'sent', ${id.admin_a}, now() at time zone 'Asia/Muscat' - interval '5 minutes', now())`, must: 'channel_automation_runs' }),
    h('kw ردٌّ من الهاتف', inbound('api', text(C1, 'دوام')), { before: `insert into whatsapp_chat_messages (business_id, chat_id, direction, body, status, sender_name, sent_at, created_at, updated_at) values (1, ${id.ch_open}, 'out', 'x', 'sent', 'تطبيق واتساب للأعمال', now() at time zone 'Asia/Muscat' - interval '5 minutes', now() - interval '1 day', now())`, must: 'channel_automation_runs' }),
    h('kw الميزةُ مقفلة', inbound('api', text(NEW, 'دوام')), { before: set('channel_automations', 'off'), must: 'whatsapp_inbound_messages' }),
    h('kw لمتاجر التجربة', inbound('api', text(NEW, 'دوام')), { before: [...set('channel_automations', 'pilot'), ...set('channel_automations_pilot', '7, 1')], must: 'channel_automation_runs' }),
    h('kw ميتا ترفض', inbound('api', text(NEW, 'دوام')), { stub: [{ url: '/messages', status: 400, json: { error: { code: 131026, message: 'x' } } }], must: 'channel_automation_runs' }),
    // إيقافُ العروض
    h('opt إيقاف ممّن وصلته حملة', inbound('api', text(C1, 'إيقاف')), { must: 'whatsapp_optouts' }),
    h('opt STOP بزرّ القالب', inbound('api', { ...text(C1, ''), type: 'button', text: undefined, button: { text: 'Stop messages', payload: 'x' } }), { must: 'whatsapp_optouts' }),
    h('opt اشتراك بعد إيقاف', inbound('api', text(C2, 'اشتراك')), { must: 'whatsapp_optouts' }),
    h('opt START ممّن أوقفه من واتساب', inbound('api', text('96891110031', 'START')), { must: 'whatsapp_inbound_messages' }),
    h('opt إيقاف ممّن لم تصله حملة', inbound('api', text(NEW, 'stop')), { must: 'whatsapp_inbound_messages' }),
    h('opt إيقاف والإرسالُ ممنوع', inbound('api', text(C1, 'إيقاف')), { before: set('whatsapp_enabled', '0'), must: 'whatsapp_optouts' }),
    h('opt تفضيلاتُ واتساب', env('api', val('api', { user_preferences: [{ wa_id: C1, category: 'marketing_messages', value: 'stop' }, { wa_id: '96891110031', category: 'marketing_messages', value: 'resume' }, { wa_id: C2, category: 'x', value: 'stop' }, { wa_id: '1', category: 'marketing_messages', value: 'stop' }] }), 'user_preferences'), { must: 'whatsapp_optouts' }),
    // ── تطبيقُ التاجر على عنوانه
    h('own نصّ', inbound('own', text(C1, 'سلام')), { path: OWN, secret: 'synthetic-b-app-secret', must: 'whatsapp_chat_messages' }),
    h('own سرُّ المنصّة لا يصلح', inbound('own', text(C1, 'سلام')), { path: OWN, expect: 403 }),
    h('own رقمٌ غريب', inbound('api', text(C1, 'سلام')), { path: OWN, secret: 'synthetic-b-app-secret', expect: 200 }),
    h('own على العنوان العامّ يُتجاهل', inbound('own', text(C1, 'سلام')), { expect: 200 }),
    h('own لم تُراجَع فوترتُه', inbound('own', text(C1, 'سلام')), { path: OWN, secret: 'synthetic-b-app-secret', before: `update whatsapp_connections set billing_state = 'unproven' where id = ${id.c_own}`, must: 'whatsapp_inbound_messages' }),
    h('own دليلُه لحسابٍ آخر', inbound('own', text(C1, 'سلام')), { path: OWN, secret: 'synthetic-b-app-secret', before: `update whatsapp_connections set billing_evidence = '{"waba_id":"1"}' where id = ${id.c_own}`, must: 'whatsapp_inbound_messages' }),
    h('own حالاتُ رسالته', statuses('own', st('wamid.C16.own', 'read')), { path: OWN, secret: 'synthetic-b-app-secret', must: 'whatsapp_messages' }),
    h('own حالُ قالب', env('own', { event: 'APPROVED', message_template_name: 'abaad_offer_2', message_template_language: 'ar' }, 'message_template_status_update'), { path: OWN, secret: 'synthetic-b-app-secret', must: 'whatsapp_campaign_templates' }),
    h('own حالُ قالبٍ لحسابٍ آخر', env('own', { event: 'APPROVED', message_template_name: 'abaad_offer_1' }, 'message_template_status_update', WABA.api), { path: OWN, secret: 'synthetic-b-app-secret', expect: 200 }),
    // ── المتجرُ المقفولُ بالفوترة وتجربتُه
    h('lock مثبَتةٌ يخرج منها الترحيب', inbound('locked', text(NEW, 'سلام')), { must: 'whatsapp_inbound_messages' }),
    h('lock غيرُ مثبتة', inbound('locked', text(NEW, 'سلام')), { before: "update whatsapp_billings set state = 'unverified'", must: 'whatsapp_inbound_messages' }),
    h('lock تجربةٌ مفتوحة لرقمِ اختبار', inbound('locked', text(NEW, 'سلام')), { before: ["update whatsapp_billings set state = 'unverified'", `insert into whatsapp_billing_trials (business_id, waba_id, phone_number_id, state, open_slot, message_limit, messages_used, opened_at, expires_at, opened_by_name, allowed_phones) values (3, '${WABA.locked}', '${PID.locked}', 'open', 1, 5, 4, now(), now() + interval '9 hours', 'x', '["${NEW}"]')`], must: 'whatsapp_billing_trials' }),
    h('lock تجربةٌ لرقمٍ ليس منها', inbound('locked', text(NEW, 'سلام')), { before: `insert into whatsapp_billing_trials (business_id, waba_id, phone_number_id, state, open_slot, message_limit, messages_used, opened_at, expires_at, opened_by_name, allowed_phones) values (3, '${WABA.locked}', '${PID.locked}', 'open', 1, 5, 4, now(), now() + interval '9 hours', 'x', '["1"]')`, must: 'whatsapp_inbound_messages' }),
    h('lock الدفعُ مرفوضٌ من الردّ', inbound('locked', text(NEW, 'سلام')), { stub: [{ url: '/messages', status: 400, json: { error: { code: 131042, message: 'Payment issue' } } }], must: 'whatsapp_billing_events' }),
    h('lock التفويضُ سُحب', inbound('locked', text(NEW, 'سلام')), { stub: [{ url: '/messages', status: 401, json: { error: { code: 190, message: 'Token' } } }], must: 'whatsapp_sender_adoptions' }),
    h('lock متجرٌ تجريبيّ', inbound('locked', text(NEW, 'سلام')), { before: 'update businesses set is_demo = true where id = 3', must: 'whatsapp_inbound_messages' }),
    // ── رقمُ المنصّة: الدعمُ والزبونُ والمبيعات
    h('plat ردُّ زبونٍ لمتجرٍ واحد', inbound('plat', text('96892220001', 'وصل')), { must: 'whatsapp_chat_messages' }),
    h('plat زبونٌ راسله متجران', inbound('plat', text('96892220002', 'وصل')), { expect: 200 }),
    h('plat متجران ومقتبِسٌ إشعارَ أحدهما', inbound('plat', text('96892220002', 'وصل', { context: { id: 'wamid.C16.p.two4' } })), { must: 'whatsapp_chat_messages' }),
    h('plat آخرُ إشعارٍ قبل 20 يومًا', inbound('plat', text('96892220003', 'وصل')), { expect: 200 }),
    h('plat آخرُ إشعارٍ قبل 100 يوم', inbound('plat', text('96892220004', 'وصل')), { expect: 200 }),
    h('plat المشتركُ ممنوعٌ على المتجر', inbound('plat', text('96892220001', 'وصل')), { before: 'update businesses set whatsapp_shared_allowed = false where id = 4', expect: 200 }),
    h('plat تاجرٌ يفتح محادثةَ دعم', inbound('plat', text('96895550001', 'عندي سؤال\nسطرٌ ثانٍ')), { must: 'support_messages' }),
    h('plat تاجرٌ يكمل محادثةً حُلّت', inbound('plat', text('96895550003', 'رجعت المشكلة')), { must: 'support_messages' }),
    h('plat رقمٌ على تاجرين', inbound('plat', text('96895550009', 'من أنا')), { expect: 200 }),
    h('plat صورةُ تاجر', inbound('plat', { ...text('96895550001', ''), type: 'image', image: { id: '5520', mime_type: 'image/png' } }), { stub: file('5520', 'image/png'), must: 'support_attachments' }),
    h('plat صورةُ تاجرٍ لم تُنزَّل', inbound('plat', { ...text('96895550001', ''), type: 'image', image: { id: '5521', mime_type: 'image/png' } }), { stub: [{ url: '/5521', status: 400, json: { error: { message: 'gone' } } }], must: 'support_messages' }),
    h('plat صوتُ تاجرٍ لا يُعرض', inbound('plat', { ...text('96895550001', ''), type: 'audio', audio: { id: '1', mime_type: 'audio/ogg' } }), { must: 'support_messages' }),
    h('plat الدعمُ مغلقٌ على الرقم', inbound('plat', text('96895550001', 'x')), { before: `update whatsapp_connections set supports_inbox = false where id = ${id.c_plat}`, expect: 200 }),
    h('plat غريبٌ والمشاركةُ مطفأة', inbound('plat', text('96893339999', 'أريد أبعاد')), { expect: 200 }),
    h('plat غريبٌ والمشاركةُ مفتوحة ⇒ عميلٌ محتمل', inbound('plat', text('96893339999', 'أريد أبعاد')), { before: crmOn, must: 'crm_leads' }),
    h('plat المشاركةُ ومهتمٌّ خسرناه', inbound('plat', text('96893330001', 'رجعت')), { before: crmOn, must: 'crm_stage_events' }),
    h('plat المشاركةُ وزبونُ متجر', inbound('plat', text('96892220001', 'وصل')), { before: crmOn, must: 'whatsapp_chat_messages' }),
    h('plat المشاركةُ وصورةُ غريب', inbound('plat', { ...text('96893339999', ''), type: 'image', profile: { name: 'سعيد' }, image: { id: '5522', mime_type: 'image/png' } }), { before: crmOn, stub: file('5522', 'image/png'), must: 'crm_attachments' }),
    h('sales رقمُ المبيعات', inbound('sales', text('96893339998', 'السعر؟')), { before: salesOn, must: 'crm_messages' }),
    h('sales المكرّر', [inbound('sales', text('96893339998', 'x', { id: 'wamid.s1' })), inbound('sales', text('96893339998', 'x', { id: 'wamid.s1' }))], { before: salesOn, must: 'crm_messages' }),
    h('sales مفصول', inbound('sales', text('96893339998', 'x')), { must: 'whatsapp_connections' }),
    // ── الحالات
    ...['sent', 'delivered', 'read', 'failed', 'deleted', ''].flatMap((s) => ['queued', 'sent', 'delivered', 'read', 'failed'].map((m) => h(`st ${m} ← «${s}»`, statuses('api', st(`wamid.C16.${m}`, s, s === 'failed' ? { errors: [{ code: 131026, title: 'Undeliverable' }] } : {})), { must: 'whatsapp_connections' }))),
    ...['sent', 'delivered', 'read', 'failed'].flatMap((s) => [['out', 'صندوق'], ['camp0', 'حملة'], ['camp1', 'حملةٌ وصلت']].map(([m, n]) => h(`st ${n} ← ${s}`, statuses('api', st(`wamid.C16.${m}`, s, s === 'failed' ? { errors: [{ code: 131050, message: 'User opted out' }] } : {})), { must: 'whatsapp_connections' }))),
    ...['sent', 'delivered', 'read', 'failed', 'x'].flatMap((s) => [['quote', 'وثيقةُ طلب', 'signup_request_sends'], ['pinv', 'فاتورةُ المنصّة', 'platform_invoice_sends'], ['p.one', 'إشعارُ المشترك', 'whatsapp_messages']].map(([m, n]) => h(`st ${n} ← ${s}`, statuses('plat', st(`wamid.C16.${m}`, s, s === 'failed' ? { errors: [{ code: 1, title: 'x' }] } : {})), { must: 'whatsapp_connections' }))),
    h('st رسالةُ مبيعاتٍ على رقمها', [statuses('sales', st('wamid.C16.crm', 'delivered')), statuses('sales', st('wamid.C16.crm', 'sent')), statuses('sales', st('wamid.C16.crm', 'failed', { errors: [{ message: 'لا' }] })), statuses('sales', st('wamid.C16.crm', 'failed'))], { before: salesOn, must: 'crm_messages' }),
    h('st رسالةُ مبيعاتٍ على رقم الإشعارات بالمشاركة', statuses('plat', st('wamid.C16.crm', 'read')), { before: crmOn, must: 'crm_messages' }),
    h('st رسالةُ مبيعاتٍ على رقم الإشعارات بلا مشاركة', statuses('plat', st('wamid.C16.crm', 'read')), { must: 'whatsapp_connections' }),
    h('st رسالةُ متجرٍ آخر على هذه الوصلة', statuses('api', [st('wamid.C16.own', 'read'), st('wamid.C16.lock', 'read'), st('wamid.C16.p.one', 'read')]), { must: 'whatsapp_connections' }),
    h('st خارج الترتيب ومعادة', [statuses('api', st('wamid.C16.sent', 'read', { timestamp: '1766000100' })), statuses('api', st('wamid.C16.sent', 'delivered', { timestamp: '1766000050' })), statuses('api', st('wamid.C16.sent', 'read', { timestamp: '1766000999' }))], { must: 'whatsapp_messages' }),
    h('st السعرُ يُحفظ ويُكمَّل', [statuses('api', st('wamid.C16.sent', 'sent', { pricing: { billable: true, pricing_model: 'PMP', type: 'regular', category: 'utility' } })), statuses('api', st('wamid.C16.sent', 'delivered', { pricing: { billable: false, category: 'marketing', subtype: 'x' } })), statuses('api', st('wamid.C16.sent', 'read'))], { must: 'whatsapp_message_prices' }),
    h('st سعرُ حملةٍ وصندوقٍ ومجهول', statuses('api', ['camp0', 'out', 'nobody'].map((m) => st(`wamid.C16.${m}`, 'delivered', { pricing: { billable: true, category: 'marketing' } }))), { must: 'whatsapp_message_prices' }),
    h('st سعرٌ مشوَّه', statuses('api', [st('wamid.C16.sent', 'sent', { pricing: 'x' }), st('wamid.C16.read', 'sent', { pricing: { billable: 'yes', category: 'a b' } }), st('wamid.C16.out', 'sent', { pricing: { billable: 1, category: 'ok' }, timestamp: 'abc' })]), { must: 'whatsapp_message_prices' }),
    ...['131042', '190', '368', '131000'].map((code) => h(`st فشلٌ بـ${code} على المقفول`, statuses('locked', st('wamid.C16.lock', 'failed', { errors: [{ code: Number(code), title: 'x' }] })), { must: 'whatsapp_messages' })),
    h('st فشلُ دفعٍ مرّتين لا يكرّر السطر', [1, 2].map(() => statuses('locked', st('wamid.C16.lock', 'failed', { errors: [{ code: 131042 }] }))), { must: 'whatsapp_billing_events' }),
    h('st أخطاءٌ بصيغةٍ غريبة', statuses('api', [st('wamid.C16.sent', 'failed', { errors: 'x' }), st('wamid.C16.queued', 'failed', { errors: [] }), st('wamid.C16.out', 'failed', { errors: [{ title: null, message: 'رسالة' }] })]), { must: 'whatsapp_connections' }),
    h('st معرّفٌ مصفوفة', statuses('api', st(['a'], 'sent')), {}),
    h('st حالةُ وثيقةٍ لم يُعرف معرّفُها بعد', [statuses('plat', st('wamid.later', 'sent')), statuses('plat', st('wamid.later', 'read'))], { before: id.has_signup ? "update signup_request_sends set status = 'queued', provider_message_id = null, created_at = now() at time zone 'Asia/Muscat'" : [], must: 'whatsapp_connections' }),
    // ── حقولُ الحساب
    ...['PARTNER_REMOVED', 'ACCOUNT_OFFBOARDED', 'ACCOUNT_RECONNECTED', 'ACCOUNT_DELETED', ''].map((event) => h(`acct ${event || 'بلا حدث'}`, env('coex', { event, waba_info: { waba_id: WABA.coex }, disconnection_info: { reason: 'PRIMARY_INACTIVITY', initiated_by: 'SMB' } }, 'account_update'), { must: ['PARTNER_REMOVED', 'ACCOUNT_OFFBOARDED', 'ACCOUNT_RECONNECTED'].includes(event) ? 'whatsapp_connections' : undefined })),
    h('acct بلا waba_info: من entry.id', env('coex', { event: 'PARTNER_REMOVED' }, 'account_update'), { must: 'whatsapp_connections' }),
    h('acct المالكُ تبدّل', env('locked', { event: 'ACCOUNT_UPDATE', waba_info: { waba_id: WABA.locked, owner_business_id: '901' } }, 'account_update'), { must: 'whatsapp_billing_events' }),
    h('acct المالكُ نفسُه', env('locked', { event: 'ACCOUNT_UPDATE', waba_info: { waba_id: WABA.locked, owner_business_id: '900' } }, 'account_update'), { must: 'whatsapp_sender_adoptions' }),
    h('acct شريكٌ أُضيف', env('locked', { event: 'PARTNER_ADDED', waba_info: { waba_id: WABA.locked, owner_business_id: '900', solution_partner_business_ids: ['555000111', '777'] } }, 'account_update'), { must: 'whatsapp_billing_events' }),
    h('acct شريكٌ هو أبعاد', env('locked', { event: 'PARTNER_ADDED', waba_info: { waba_id: WABA.locked, solution_partner_business_ids: ['555000111'] } }, 'account_update'), { must: 'whatsapp_sender_adoptions' }),
    h('acct حسابٌ لا نعرفه', env('coex', { event: 'PARTNER_REMOVED', waba_info: { waba_id: '1' } }, 'account_update'), { expect: 200 }),
    ...['APPROVED', 'REJECTED', 'PAUSED', 'FLAGGED', 'REINSTATED', 'PENDING_DELETION', ''].map((event) => h(`tpl ${event || 'فارغ'}`, env('api', { event, message_template_name: 'abaad_offer_1', message_template_language: 'ar', reason: event === 'REJECTED' ? 'ABUSIVE_CONTENT' : 'NONE', message_template_category: 'UTILITY' }, 'message_template_status_update'), { must: 'whatsapp_campaign_templates' })),
    h('tpl اللغتان معًا', env('api', { event: 'APPROVED', message_template_name: 'abaad_offer_1' }, 'message_template_status_update'), { must: 'whatsapp_campaign_templates' }),
    h('tpl en-US بشرطة', env('api', { event: 'APPROVED', message_template_name: 'abaad_offer_1', message_template_language: 'en-US' }, 'message_template_status_update'), { must: 'whatsapp_campaign_templates' }),
    // ── التعايش مع تطبيق الأعمال
    h('co ما أرسله التاجرُ من هاتفه', env('coex', val('coex', { message_echoes: [{ from: '96860000011', to: '96891110021', id: 'wamid.e1', timestamp: T(3), type: 'text', text: { body: 'من هاتفي' } }, { to: '96891110021', id: 'wamid.e1' }, { to: '1', id: 'x' }, { to: NEW, id: 'wamid.e2', type: 'image', image: { id: '5530', mime_type: 'image/png' } }] }), 'smb_message_echoes'), { stub: file('5530', 'image/png'), must: 'whatsapp_chat_messages' }),
    h('co ثمّ لا يردّ الآليّ', [env('coex', val('coex', { message_echoes: [{ to: NEW, id: 'wamid.e3', timestamp: T(1), type: 'text', text: { body: 'x' } }] }), 'smb_message_echoes'), inbound('coex', text(NEW, 'شكرًا'))], { must: 'whatsapp_inbound_messages' }),
    h('co صدًى على رقم API لا يُكتب', env('api', val('api', { message_echoes: [{ to: NEW, id: 'wamid.e4', type: 'text', text: { body: 'x' } }] }), 'smb_message_echoes'), { must: 'whatsapp_connections' }),
    h('co التاريخُ بدفعاته', [env('coex', { ...val('coex'), metadata: { display_phone_number: '96860000011', phone_number_id: PID.coex }, history: [{ metadata: { phase: 0, chunk_order: 1, progress: 55 }, threads: [{ id: '96891110021', messages: [{ from: '96891110021', id: 'wamid.h.1', timestamp: '1765000000', type: 'text', text: { body: 'قديمة' }, history_context: { status: 'READ' } }, { from: '96860000011', id: 'wamid.h.2', timestamp: '1765000100', type: 'text', text: { body: 'ردّ' }, history_context: { status: 'delivered' } }, { from: '96860000011', id: 'wamid.h.3', timestamp: '1765000200', type: 'media_placeholder', history_context: { status: 'error' } }] }, { context: { wa_id: NEW }, messages: [{ from: NEW, id: 'wamid.h.4', timestamp: '1765000300', type: 'text', text: { body: 'y' } }] }, { id: '1', messages: [{}] }] }] }, 'history'), env('coex', val('coex', { history: [{ metadata: { phase: 2, progress: 30 } }], messages: [{ id: 'wamid.h.3', type: 'image', image: { id: '5531', mime_type: 'image/png' } }, { id: 'wamid.none', type: 'image', image: { id: '5531' } }] }), 'history')], { stub: file('5531', 'image/png'), must: 'whatsapp_chat_attachments' }),
    h('co رفضَ مشاركةَ التاريخ', env('coex', val('coex', { history: [{ errors: [{ code: 2593109, message: 'declined' }] }, { metadata: { progress: '150' } }] }), 'history'), { must: 'whatsapp_connections' }),
    h('co جهاتُ الاتّصال', [env('coex', val('coex', { state_sync: [{ type: 'contact', action: 'add', contact: { user_id: 'u1', phone_number: '96891110055', full_name: 'خالد', first_name: 'خ' } }, { type: 'contact', action: 'add', contact: { user_id: 'u2', phone_number: 'x' } }, { type: 'x' }] }), 'smb_app_state_sync'), env('coex', val('coex', { state_sync: [{ type: 'contact', action: 'remove', contact: { user_id: 'u1' } }, { type: 'contact', action: 'add', contact: { user_id: 'u2', full_name: 'ن' } }] }), 'smb_app_state_sync')], { must: 'whatsapp_contacts' }),
    h('co حقلٌ لا نعرفه', env('coex', val('coex'), 'zzz'), { must: 'whatsapp_connections' }),
    // ── الغلافُ
    h('raw رقمٌ لا وصلةَ له مرّتين', [inbound('999', text(NEW, 'x'), {}), inbound('999', text(NEW, 'x'))], {}),
    h('raw بلا metadata', env('api', { messages: [text(NEW, 'x')] }), {}),
    h('raw entry نصّ', { object: 'x', entry: 'abc' }, {}),
    h('raw changes كائنٌ لا قائمة', { entry: { a: { id: WABA.api, changes: { x: { field: 'messages', value: val('api', { statuses: [st('wamid.C16.sent', 'read')] }) } } } } }, { must: 'whatsapp_messages' }),
    h('raw value نصّ', { entry: [{ id: '1', changes: [{ value: 'x' }] }] }, {}),
    h('raw field مصفوفة ⇒ 500', { entry: [{ id: '1', changes: [{ field: ['a'], value: {} }] }] }, {}),
    h('raw entry عدد', { entry: 5 }, {}),
    h('raw جسمُ نموذج', true, { raw: `entry[0][id]=${WABA.api}&entry[0][changes][0][field]=messages&entry[0][changes][0][value][metadata][phone_number_id]=${PID.api}&entry[0][changes][0][value][statuses][0][id]=wamid.C16.sent&entry[0][changes][0][value][statuses][0][status]=read`, type: 'application/x-www-form-urlencoded', must: 'whatsapp_messages' }),
    h('raw entry من سلسلة الاستعلام', true, { raw: '{}', path: `/webhooks/whatsapp?entry[0][changes][0][value][metadata][phone_number_id]=${PID.api}`, must: 'whatsapp_connections' }),
    h('raw JSON معطوب موقَّع', true, { raw: '{"entry":[', expect: 200 }),
    h('raw توقيعٌ خاطئ', inbound('api', text(NEW, 'x')), { sig: 'sha256=00', expect: 403 }),
    h('raw بلا توقيع لعميل JSON', inbound('api', text(NEW, 'x')), { sig: null, headers: { Accept: 'application/json' }, expect: 403 }),
    // ── إنستقرام
    h('ig تعليق', igHook({ id: IG1, time: 1766000000, changes: [{ field: 'comments', value: { id: '178001', from: { id: '555', username: 'c' }, text: 'السعر؟', media: { id: '17900000000000001', media_product_type: 'FEED' } } }] }), { path: IG, must: 'instagram_events' }),
    h('ig تعليقٌ بصيغة field/value', igHook({ id: IG1, time: 1, field: 'comments', value: { comment_id: '178002', from: { id: '555' } } }), { path: IG, must: 'instagram_events' }),
    h('ig رسالةٌ وصدًى وزرّ', igHook({ id: IG1, time: 1766000000, messaging: [{ sender: { id: '555' }, recipient: { id: IG1 }, timestamp: 1, message: { mid: 'm1', text: 'سعر / "x"' } }, { sender: { id: IG1 }, recipient: { id: '555' }, message: { mid: 'm2', is_echo: true, text: 'ok' } }, { sender: { id: '555' }, postback: { mid: 'm3', title: 'T', payload: 'P' } }, { sender: { id: '555' }, read: { mid: 'm1' } }] }), { path: IG, must: 'instagram_events' }),
    h('ig مكرّر', [1, 2].map(() => igHook({ id: IG1, messaging: [{ sender: { id: '555' }, message: { mid: 'm9', text: 'x' } }] })), { path: IG, must: 'instagram_events' }),
    h('ig بلا معرّفٍ: بصمةُ الحمولة', igHook({ id: IG1, changes: [{ field: 'mentions', value: { a: 1.5, b: 'نصّ/', c: [] } }, { value: 'x' }] }), { path: IG, must: 'instagram_events' }),
    h('ig زرٌّ بمعرّفَين مقلوبين', igHook({ id: '555', messaging: [{ sender: { id: '555' }, recipient: { id: IG1 }, postback: { mid: 'm4', title: 'x' } }] }), { path: IG, must: 'instagram_events' }),
    h('ig حسابٌ يحتاج إعادةَ ربط', igHook({ id: '17841400000000002', changes: [{ field: 'comments', value: { id: '1' } }] }), { path: IG, expect: 200 }),
    h('ig الأتمتةُ مقفلةٌ فيُختم معالَجًا', igHook({ id: IG1, messaging: [{ sender: { id: '555' }, message: { mid: 'm5', text: 'x' } }] }), { path: IG, before: set('channel_automations', 'off'), must: 'instagram_events' }),
    h('ig الربطُ مطفأٌ في المنصّة', igHook({ id: IG1, messaging: [{ sender: { id: '555' }, message: { mid: 'm6', text: 'x' } }] }), { path: IG, before: set('instagram_link', 'off'), expect: 200 }),
    h('ig كائنٌ آخر', { object: 'page', entry: [{ id: IG1 }] }, { path: IG, expect: 200 }),
    h('ig مشوَّهٌ يُبتلع', igHook({ id: IG1, changes: [{ field: ['x'], value: {} }] }), { path: IG, expect: 200 }),
    h('ig توقيعٌ خاطئ', igHook({ id: IG1 }), { path: IG, sig: 'sha256=1', expect: 403 }),
    ...[['deauthorize', 'instagram_connections'], ['deletion', 'instagram_data_deletions']].flatMap(([p, table]) => [
      h(`ig ${p} حسابٌ مربوط`, true, { raw: 'signed_request=' + signed({ algorithm: 'HMAC-SHA256', user_id: '99000000000000001', issued_at: 1 }), type: 'application/x-www-form-urlencoded', path: `${IG}/${p}`, must: table }),
      h(`ig ${p} بمعرّف الحساب`, true, { raw: 'signed_request=' + signed({ algorithm: 'hmac-sha256', user_id: IG1 }), type: 'application/x-www-form-urlencoded', path: `${IG}/${p}`, must: table }),
      ...['99000000000000001', IG1].map((u, i) => h(`ig ${p} multipart ${i}`, true, { raw: `--zz\r\nContent-Disposition: form-data; name="signed_request"\r\n\r\n${signed({ algorithm: 'HMAC-SHA256', user_id: u, issued_at: 1 })}\r\n--zz--\r\n`, type: 'multipart/form-data; boundary=zz', path: `${IG}/${p}`, must: table })),
      h(`ig ${p} JSON`, { signed_request: signed({ algorithm: 'HMAC-SHA256', user_id: '1' }) }, { path: `${IG}/${p}`, expect: 200 }),
      h(`ig ${p} بلا معرّف`, { signed_request: signed({ algorithm: 'HMAC-SHA256' }) }, { path: `${IG}/${p}`, expect: 200 }),
      h(`ig ${p} خوارزميّةٌ أخرى`, { signed_request: signed({ algorithm: 'none', user_id: IG1 }) }, { path: `${IG}/${p}`, expect: 400 }),
      h(`ig ${p} سرٌّ آخر`, { signed_request: signed({ algorithm: 'HMAC-SHA256', user_id: IG1 }, 'other') }, { path: `${IG}/${p}`, expect: 400 }),
      ...['x', '', 'a.b.c', '.', 'a.b', '!!.x'].map((v) => h(`ig ${p} «${v}»`, { signed_request: v }, { path: `${IG}/${p}`, expect: 400 })),
      h(`ig ${p} مصفوفة ⇒ 500`, { signed_request: ['a'] }, { path: `${IG}/${p}`, expect: 500 }),
      { name: `ig ${p} الحدّ 30 في الدقيقة`, as: null, steps: Array.from({ length: 32 }, () => ({ hook: { signed_request: 'x' }, path: `${IG}/${p}` })) }]),
    get('ig حالُ الحذف', '/instagram/deletion/ABCDEF123456', 200), get('ig حالُ حذفٍ لا نعرفه', '/instagram/deletion/ZZZZZZ999999', 404), get('ig رمزٌ بصيغةٍ أخرى', '/instagram/deletion/abc', 404),
  ]
}
