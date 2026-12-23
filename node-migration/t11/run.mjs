// T11 — مقارنة الإشعارات (webhooks/whatsapp) وصندوق المحادثات بين Laravel المرجعيّ وAdonisJS. كلّ شيء محلّيّ واصطناعيّ، ولا اتّصال خارجيّ.
import { check, both, http, snap, restore, delta, q, L, N, IDS, SECRET, VERIFY, OWN_SECRET, OWN_VERIFY, OWN_KEY, sign, finish, results, groups, pageBoth, jarOf } from './lib.mjs'
import { send as sendJson } from '../t2/lib.mjs'
import { writeFileSync, readFileSync } from 'node:fs'
import { createHmac } from 'node:crypto'
import { resolve } from 'node:path'
import { POC } from './lib.mjs'
const t0 = Date.now()
// أيّ استثناءٍ غير ملتقط (مهلة طلب مثلًا) يصير سطر FAIL مسمّى وتُكتب النتائج — لا انهيارٌ بلا ملخّص. الطفرات (KILLED_BY) تُعاد كما هي.
const crash = (e) => {
  const msg = String(e?.message ?? e)
  if (/KILLED_BY/.test(msg)) { console.error('Error: ' + msg); process.exit(3) }
  groups['X-uncaught'] = { passed: 0, failed: 1 }
  results.push({ group: 'X-uncaught', name: 'استثناءٌ غير ملتقط: ' + msg.slice(0, 300), ok: false, detail: { stack: String(e?.stack ?? '').slice(0, 400) } })
  console.log('  ✗ X-uncaught', msg.slice(0, 300))
  finish(resolve(POC, 'results', process.env.T11_OUT ?? 't11-run.json'), t0); process.exit(1)
}
process.on('uncaughtException', crash); process.on('unhandledRejection', crash)
const ONLY = (process.env.T11_GROUPS ?? '').split(',').filter(Boolean)
const on = (g) => ONLY.length === 0 || ONLY.includes(g)

const get = (path, headers = {}) => (base) => http(base, 'GET', path, { headers })
const post = (path, body, { sig, ctype = 'application/json', headers = {} } = {}) => (base) => http(base, 'POST', path, { body, headers: { 'Content-Type': ctype, ...(sig === undefined ? { 'X-Hub-Signature-256': sign(body) } : sig === null ? {} : { 'X-Hub-Signature-256': sig }), ...headers } })
const payload = (value, field = 'messages') => JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'T11WABAA', changes: [{ field, value }] }] })
const status = (id, st, extra = {}) => ({ id, status: st, timestamp: '1700000000', recipient_id: '96890000001', ...extra })
const val = (pid, statuses = [], messages = [], extra = {}) => ({ messaging_product: 'whatsapp', metadata: { display_phone_number: '968', phone_number_id: pid }, ...(statuses.length ? { statuses } : {}), ...(messages.length ? { messages } : {}), ...extra })

// ───── H: مصافحة التحقّق (العنوان العامّ) ─────
if (on('H')) {
  const P = '/webhooks/whatsapp'
  const cases = [
    ['صحيحة', `?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=1158201444`],
    ['بشرطة سفليّة بدل النقطة', `?hub_mode=subscribe&hub_verify_token=${VERIFY}&hub_challenge=77`],
    ['رمز خاطئ', '?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=1'],
    ['رمز بحرفٍ زائد', `?hub.mode=subscribe&hub.verify_token=${VERIFY}x&hub.challenge=1`],
    ['رمز مبتور', `?hub.mode=subscribe&hub.verify_token=${VERIFY.slice(0, -1)}&hub.challenge=1`],
    ['بلا رمز', '?hub.mode=subscribe&hub.challenge=1'],
    ['رمز فارغ', '?hub.mode=subscribe&hub.verify_token=&hub.challenge=1'],
    ['وضع خاطئ', `?hub.mode=unsubscribe&hub.verify_token=${VERIFY}&hub.challenge=1`],
    ['بلا وضع', `?hub.verify_token=${VERIFY}&hub.challenge=1`],
    ['وضع بحروف كبيرة', `?hub.mode=Subscribe&hub.verify_token=${VERIFY}&hub.challenge=1`],
    ['بلا تحدٍّ', `?hub.mode=subscribe&hub.verify_token=${VERIFY}`],
    ['تحدٍّ فارغ', `?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=`],
    ['تحدٍّ بمسافات (TrimStrings)', `?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=%20%20abc%20%20`],
    ['تحدٍّ عربيّ', `?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=${encodeURIComponent('مرحبا ١٢٣')}`],
    ['تحدٍّ بمحارف خاصّة', `?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=${encodeURIComponent('a&b=c<d>"\'')}`],
    ['تحدٍّ بـ+ ', `?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=a+b`],
    ['مفتاح مكرّر: الأخير يفوز', `?hub.mode=subscribe&hub.verify_token=wrong&hub.verify_token=${VERIFY}&hub.challenge=5`],
    ['مفتاح مكرّر: الأخير خاطئ', `?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.verify_token=wrong&hub.challenge=5`],
    ['الوضع مصفوفة', `?hub.mode[]=subscribe&hub.verify_token=${VERIFY}&hub.challenge=1`],
    ['بلا استعلام', ''],
    ['الرمز بحروف كبيرة', `?hub.mode=subscribe&hub.verify_token=${VERIFY.toUpperCase()}&hub.challenge=1`],
    ['رمز بمسافات حوله (TrimStrings)', `?hub.mode=subscribe&hub.verify_token=%20${VERIFY}%20&hub.challenge=1`],
  ]
  for (const [n, qs] of cases) await both('H-verify', n, get(P + qs), { wantWrites: false })
  // رمزٌ مصفوفة: PHP «Array to string» ⇒ 500 عند Laravel؛ Node يردّ 501 ولا يقلّده
  await both('H-verify', 'hub_verify_token مصفوفة', get(`${P}?hub.mode=subscribe&hub.verify_token[]=x`), { may501: true })
  await both('H-verify', 'hub_challenge مصفوفة والرمز صحيح', get(`${P}?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge[]=x`), { may501: true })
  // POST/PUT على مسار GET: الطريقة نفسها لا تُنقل (يبقى ما ليس مسجَّلًا عند Laravel)
}

// ───── O: مصافحة عنوان الوصلة /m/{key} ─────
if (on('O')) {
  const P = `/webhooks/whatsapp/m/${OWN_KEY}`
  await both('O-verify', 'صحيحة تكتب webhook_verified_at', get(`${P}?hub.mode=subscribe&hub.verify_token=${OWN_VERIFY}&hub.challenge=991`), { wantWrites: true })
  await both('O-verify', 'رمزُ المنصّة لا يصلح لعنوان الوصلة', get(`${P}?hub.mode=subscribe&hub.verify_token=${VERIFY}&hub.challenge=991`), { wantWrites: false })
  await both('O-verify', 'رمز خاطئ', get(`${P}?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=1`), { wantWrites: false })
  await both('O-verify', 'بلا وضع', get(`${P}?hub.verify_token=${OWN_VERIFY}&hub.challenge=1`), { wantWrites: false })
  await both('O-verify', 'مفتاح لا نعرفه (طول صحيح) ⇒ 404 فارغ', get(`/webhooks/whatsapp/m/${'Z'.repeat(40)}?hub.mode=subscribe&hub.verify_token=${OWN_VERIFY}&hub.challenge=1`), { wantWrites: false, expect: 404 })
  await both('O-verify', 'مفتاح بحرفٍ مختلف', get(`/webhooks/whatsapp/m/${OWN_KEY.slice(0, -1)}Z?hub.mode=subscribe&hub.verify_token=${OWN_VERIFY}&hub.challenge=1`), { wantWrites: false, expect: 404 })
  await both('O-verify', 'مفتاح بحالة أحرف مختلفة', get(`/webhooks/whatsapp/m/${OWN_KEY.toLowerCase()}?hub.mode=subscribe&hub.verify_token=${OWN_VERIFY}&hub.challenge=1`), { wantWrites: false })
  // وصلةٌ ليست own_app لا تُفتح بمفتاحها
  await q("update whatsapp_connections set webhook_key = $1 where id = $2", ['T11apiKey' + 'Qq7'.repeat(10), IDS.conn.a_api])
  await both('O-verify', 'وصلة API (ليست own_app) بمفتاحٍ مضبوط ⇒ 404', get(`/webhooks/whatsapp/m/${'T11apiKey' + 'Qq7'.repeat(10)}?hub.mode=subscribe&hub.verify_token=x&hub.challenge=1`), { wantWrites: false, expect: 404 })
  await q("update whatsapp_connections set webhook_key = null where id = $1", [IDS.conn.a_api])
}

// ───── S: التوقيع على POST (الحارس) ─────
if (on('S')) {
  const P = '/webhooks/whatsapp'
  const body = payload(val('T11A0001', [status('wamid.T11.A.sent', 'delivered')]))
  await both('S-sig', 'توقيع صحيح ⇒ 200 وكتابة', post(P, body), { wantWrites: true, expect: 200 })
  await both('S-sig', 'بلا ترويسة ⇒ 403', post(P, body, { sig: null }), { wantWrites: false, expect: 403 })
  await both('S-sig', 'ترويسة فارغة', post(P, body, { sig: '' }), { wantWrites: false, expect: 403 })
  await both('S-sig', 'ترويسة مسافات', post(P, body, { sig: '   ' }), { wantWrites: false, expect: 403 })
  await both('S-sig', 'توقيع جسمٍ آخر', post(P, body, { sig: sign(body + ' ') }), { wantWrites: false, expect: 403 })
  await both('S-sig', 'توقيع بسرٍّ آخر', post(P, body, { sig: sign(body, 'other-secret') }), { wantWrites: false, expect: 403 })
  await both('S-sig', 'بلا بادئة sha256=', post(P, body, { sig: sign(body).slice(7) }), { wantWrites: false, expect: 403 })
  await both('S-sig', 'hex بحروفٍ كبيرة', post(P, body, { sig: 'sha256=' + sign(body).slice(7).toUpperCase() }), { wantWrites: false, expect: 403 })
  await both('S-sig', 'بادئة SHA256= كبيرة', post(P, body, { sig: 'SHA256=' + sign(body).slice(7) }), { wantWrites: false, expect: 403 })
  await both('S-sig', 'توقيع مبتور', post(P, body, { sig: sign(body).slice(0, -1) }), { wantWrites: false, expect: 403 })
  await both('S-sig', 'توقيع بحرفٍ زائد', post(P, body, { sig: sign(body) + '0' }), { wantWrites: false, expect: 403 })
  await both('S-sig', 'توقيع بمسافةٍ في آخره', post(P, body, { sig: sign(body) + ' ' }), { wantWrites: true })
  await both('S-sig', 'جسم فارغ بتوقيعه ⇒ 200 بلا كتابة', post(P, '', { sig: sign('') }), { wantWrites: false, expect: 200 })
  await both('S-sig', 'جسم فارغ بلا توقيع', post(P, '', { sig: null }), { wantWrites: false, expect: 403 })
  // البايتات الخام لا JSON معاد تسلسله: مسافاتٌ وترتيبُ مفاتيح مختلفان ويبقى التوقيع على الأصل
  const spaced = '  {\n  "entry" : [ {"changes":[{"value": {"statuses":[{"status":"read","id":"wamid.T11.A.sent","timestamp":"1700000005"}],"metadata":{"phone_number_id":"T11A0001"}},"field":"messages"}], "id":"T11WABAA"} ],\n "object":"whatsapp_business_account"\n}\n'
  await both('S-sig', 'جسمٌ بمسافاتٍ وترتيب مفاتيح غير قياسيّ بتوقيع بايتاته', post(P, spaced), { wantWrites: true, expect: 200 })
  await both('S-sig', 'التوقيع على JSON معاد تسلسله ⇒ 403', post(P, spaced, { sig: sign(JSON.stringify(JSON.parse(spaced))) }), { wantWrites: false, expect: 403 })
  await both('S-sig', 'JSON معطوب بتوقيعه ⇒ 200 بلا كتابة', post(P, '{"entry": [', { sig: sign('{"entry": [') }), { wantWrites: false, expect: 200 })
  await both('S-sig', 'JSON معطوب بلا توقيع ⇒ 403 (لا 400)', post(P, '{"entry": [', { sig: null }), { wantWrites: false, expect: 403 })
  await both('S-sig', 'text/plain بتوقيعه ⇒ 200 بلا كتابة', post(P, body, { ctype: 'text/plain' }), { wantWrites: false, expect: 200 })
  await both('S-sig', 'JSON مصفوفة جذريّة', post(P, '[1,2]'), { wantWrites: false, expect: 200 })
  await both('S-sig', 'JSON نصٌّ', post(P, '"abc"'), { wantWrites: false, expect: 200 })
  await both('S-sig', 'application/vnd.api+json', post(P, body, { ctype: 'application/vnd.api+json' }), { wantWrites: true, expect: 200 })
  await both('S-sig', 'نموذج x-www-form-urlencoded بتوقيعه (غير منقول)', post(P, 'entry%5B0%5D%5Bid%5D=1', { ctype: 'application/x-www-form-urlencoded' }), { may501: true })
  // سرّ غائب: لا قبول — يُختبر بإعادة إقلاع Node/Laravel بلا سرّ في run.sh (مجموعة E)
}

// ───── T: حالات التسليم ─────
if (on('T')) {
  const P = '/webhooks/whatsapp'
  const A = 'T11A0001'
  const send = (statuses, pid = A) => post(P, payload(val(pid, statuses)))
  for (const st of ['sent', 'delivered', 'read']) await both('T-status', `${st} على رسالةٍ في الانتظار`, send([status('wamid.T11.A.queued', st)]), { wantWrites: true, expect: 200 })
  await both('T-status', 'delivered بعد read: لا رجوع للوراء', send([status('wamid.T11.A.read', 'delivered', { timestamp: '1700009999' })]), { wantWrites: true })
  await both('T-status', 'sent على رسالةٍ وصلت: لا رجوع', send([status('wamid.T11.A.delivered', 'sent')]), { wantWrites: true })
  await both('T-status', 'read على رسالةٍ مرسلة', send([status('wamid.T11.A.sent', 'read')]), { wantWrites: true })
  await both('T-status', 'ختم موجود لا يُكتب فوقه', send([status('wamid.T11.A.delivered', 'delivered', { timestamp: '1799999999' })]), { wantWrites: true })
  await both('T-status', 'failed بالكود والعنوان', send([status('wamid.T11.A.queued', 'failed', { errors: [{ code: 131026, title: 'Message undeliverable', message: 'long' }] })]), { wantWrites: true })
  await both('T-status', 'failed بالرسالة بلا عنوان', send([status('wamid.T11.A.sent', 'failed', { errors: [{ code: 131000, message: 'خطأ عربيّ' }] })]), { wantWrites: true })
  await both('T-status', 'failed بلا errors', send([status('wamid.T11.A.sent', 'failed')]), { wantWrites: true })
  await both('T-status', 'failed بعنوانٍ فوق 500 حرف', send([status('wamid.T11.A.sent', 'failed', { errors: [{ code: 1, title: 'ع'.repeat(600) }] })]), { wantWrites: true })
  await both('T-status', 'sent بعد failed: يعلو (rank)', send([status('wamid.T11.A.failed', 'sent')]), { wantWrites: true })
  await both('T-status', 'حالةٌ لا نعرفها (deleted)', send([status('wamid.T11.A.sent', 'deleted')]), { wantWrites: true })
  await both('T-status', 'بلا timestamp', send([{ id: 'wamid.T11.A.queued', status: 'sent' }]), { wantWrites: true })
  await both('T-status', 'timestamp غير رقميّ', send([status('wamid.T11.A.queued', 'sent', { timestamp: 'abc' })]), { wantWrites: true })
  await both('T-status', 'معرّف رسالةٍ لا نعرفه', send([status('wamid.UNKNOWN', 'delivered')]), { wantWrites: true })
  await both('T-status', 'بلا معرّف', send([{ status: 'sent' }]), { wantWrites: true })
  await both('T-status', 'عدّة حالاتٍ في إشعارٍ واحد', send([status('wamid.T11.A.queued', 'sent'), status('wamid.T11.A.queued', 'delivered'), status('wamid.T11.A.sent', 'read')]), { wantWrites: true })
  await both('T-status', 'قائمة حالاتٍ فارغة (ختم الوصلة وحده)', post(P, payload(val(A, [], [], { statuses: [] }))), { wantWrites: true })
  // العزل: رسالةُ متجرٍ آخر لا تُعدَّل بإشعارٍ على وصلة هذا المتجر
  await both('T-isolation', 'رسالة متجر ب على وصلة متجر أ', send([status('wamid.T11.B.sent', 'read')]), { wantWrites: true })
  await both('T-isolation', 'رسالة رقم المنصّة على وصلة المتجر', send([status('wamid.T11.P.sent', 'read')]), { wantWrites: true })
  await both('T-isolation', 'رسالة المنصّة على وصلة المنصّة', send([status('wamid.T11.P.sent', 'read')], 'T11PLAT001'), { wantWrites: true })
  await both('T-isolation', 'وصلة own_app على العنوان العامّ تُتجاهل', send([status('wamid.T11.B.sent', 'read')], 'T11B0001'), { wantWrites: false })
  // الرقم المجهول
  await both('T-unmatched', 'رقم لا وصلة له: صفّ cache أوّل مرّة', send([status('wamid.X', 'sent')], 'T11NOPE01'), { wantWrites: true })
  await both('T-unmatched', 'رقم مجهول مرّتين: صفّ cache واحد لا يتجدّد', async (base) => { const a = await send([status('wamid.X', 'sent')], 'T11NOPE01')(base); const b = await send([status('wamid.X', 'sent')], 'T11NOPE01')(base); return { ...b, text: a.status + a.text + '|' + b.status + b.text } }, { wantWrites: true })
  await both('T-unmatched', 'رقم بلا metadata: لا شيء', post(P, payload({ statuses: [status('wamid.X', 'sent')] })), { wantWrites: false })
  await both('T-unmatched', 'phone_number_id فارغ', post(P, payload(val('', [status('wamid.X', 'sent')]))), { wantWrites: false })
  await both('T-unmatched', 'phone_number_id بمسافات', post(P, payload(val('  ', [status('wamid.X', 'sent')]))), { wantWrites: false })
  await both('T-unmatched', 'phone_number_id عدديّ', post(P, payload(val(12345, [status('wamid.X', 'sent')]))), { wantWrites: true })
  await both('T-unmatched', 'رقمٌ بأرقامٍ هنديّة (Numerals)', post(P, payload(val('٣٤٥', [status('wamid.X', 'sent')]))), { wantWrites: true })
  await both('T-unmatched', 'entry بلا changes', post(P, JSON.stringify({ entry: [{ id: 1 }] })), { wantWrites: false })
  await both('T-unmatched', 'entry ليس مصفوفة', post(P, JSON.stringify({ entry: 'x' })), { wantWrites: false })
  await both('T-unmatched', 'field غير messages لرقمٍ مجهول (يُكتب cache فقط)', post(P, payload(val('T11NOPE02', [status('wamid.X', 'sent')]), 'unknown_field')), { wantWrites: true })
  // الرسالة الواردة وما لم يُنقل: 501 كاملٌ بلا أيّ كتابة
  const inbound = [{ from: '96891110001', id: 'wamid.T11.in.NEW', timestamp: '1700000000', type: 'text', text: { body: 'مرحبا' } }]
  await both('T-unported', 'رسالة واردة لوصلة متجر', post(P, payload(val(A, [], inbound))), { may501: true })
  await both('T-unported', 'رسالة واردة + حالة معًا: لا نصفُ تطبيق', post(P, payload(val(A, [status('wamid.T11.A.queued', 'sent')], inbound))), { may501: true })
  await both('T-unported', 'account_update', post(P, payload({ event: 'PARTNER_ADDED' }, 'account_update')), { may501: true })
  await both('T-unported', 'message_template_status_update', post(P, payload({ event: 'APPROVED' }, 'message_template_status_update')), { may501: true })
  await both('T-unported', 'pricing في الحالة', send([status('wamid.T11.A.sent', 'delivered', { pricing: { billable: true, category: 'service' } })]), { may501: true })
}

// ───── P: POST على عنوان الوصلة /m/{key} (سرّ التطبيق لكلّ وصلة) ─────
if (on('P')) {
  const P = `/webhooks/whatsapp/m/${OWN_KEY}`, B = 'T11B0001'
  const send = (statuses, pid = B, sec = OWN_SECRET) => { const b = payload(val(pid, statuses)); return post(P, b, { sig: sign(b, sec) }) }
  await both('P-own', 'توقيع سرّ الوصلة ⇒ 200 وكتابة', send([status('wamid.T11.B.sent', 'delivered')]), { wantWrites: true, expect: 200 })
  await both('P-own', 'سرّ المنصّة على عنوان الوصلة ⇒ 403', send([status('wamid.T11.B.sent', 'delivered')], B, SECRET), { wantWrites: false, expect: 403 })
  await both('P-own', 'سرّ الوصلة على العنوان العامّ ⇒ 403', post('/webhooks/whatsapp', payload(val(B, [status('wamid.T11.B.sent', 'delivered')])), { sig: sign(payload(val(B, [status('wamid.T11.B.sent', 'delivered')])), OWN_SECRET) }), { wantWrites: false, expect: 403 })
  await both('P-own', 'مفتاح لا نعرفه ⇒ 404 JSON', post(`/webhooks/whatsapp/m/${'Z'.repeat(40)}`, '{}', { sig: sign('{}', OWN_SECRET) }), { wantWrites: false, expect: 404 })
  await both('P-own', 'بلا ترويسة ⇒ 403', post(P, '{}', { sig: null }), { wantWrites: false, expect: 403 })
  await both('P-own', 'رقمٌ غريب (وصلة متجر أ) على عنوان وصلة ب: لا يُكتب', send([status('wamid.T11.A.sent', 'read')], 'T11A0001'), { wantWrites: false, expect: 200 })
  await both('P-own', 'رقمٌ مجهول على عنوان وصلة: لا cache ولا كتابة', send([status('wamid.X', 'sent')], 'T11NOPE01'), { wantWrites: false, expect: 200 })
  await both('P-own', 'رسالة متجر أ بمعرّفها على وصلة ب: لا تُعدَّل', send([status('wamid.T11.A.sent', 'read')]), { wantWrites: true, expect: 200 })
  const keep = (await q('select app_secret from whatsapp_connections where id = $1', [IDS.conn.b_own]))[0].app_secret
  await q('update whatsapp_connections set app_secret = null where id = $1', [IDS.conn.b_own])
  try { await both('P-own', 'وصلةٌ بلا سرّ مخزَّن ⇒ 403 مهما كان التوقيع', send([status('wamid.T11.B.sent', 'read')]), { wantWrites: false, expect: 403 }) }
  finally { await q('update whatsapp_connections set app_secret = $2 where id = $1', [IDS.conn.b_own, keep]) }
  await both('P-own', 'رسالة واردة', post(P, payload(val(B, [], [{ from: '96892220001', id: 'wamid.T11.in.N2', timestamp: '1700000000', type: 'text', text: { body: 'x' } }])), { sig: sign(payload(val(B, [], [{ from: '96892220001', id: 'wamid.T11.in.N2', timestamp: '1700000000', type: 'text', text: { body: 'x' } }])), OWN_SECRET) }), { may501: true })
  await both('P-own', 'message_template_status_update', post(P, payload({ event: 'APPROVED' }, 'message_template_status_update'), { sig: sign(payload({ event: 'APPROVED' }, 'message_template_status_update'), OWN_SECRET) }), { may501: true })
}


// ───── G: إنستقرام (إشعارات Meta) — بلا وصلات في المرجع ⇒ لا كتابة إلّا طلب الحذف ─────
if (on('G')) {
  const APP_KEY = readFileSync(resolve(POC, 'laravel-ref/.env'), 'utf8').match(/^APP_KEY=(.*)$/m)[1].trim().replace(/^["']|["']$/g, '')
  const IGTOK = createHmac('sha256', APP_KEY).update('instagram-webhook-verify').digest('hex').slice(0, 40)
  const b64u = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const signedReq = (obj, secret = SECRET, alg = 'HMAC-SHA256') => { const payload = b64u(JSON.stringify({ algorithm: alg, ...obj })); return b64u(createHmac('sha256', secret).update(payload).digest()) + '.' + payload }
  const form = (path, v) => post(path, 'signed_request=' + encodeURIComponent(v), { ctype: 'application/x-www-form-urlencoded', sig: null })
  const htmlBlind = (fn) => async (b) => { const r = await fn(b); const t = r.text.replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:«port»').replace(/[A-Z0-9]{12}/g, '«code»').replace(/\\\//g, '/'); return r.text.startsWith('<!DOCTYPE') || r.status === 404 ? { ...r, text: '«html-error-page»' } : { ...r, text: t } }
  for (const [n, qs, w] of [['صحيح', `?hub_mode=subscribe&hub_verify_token=${IGTOK}&hub_challenge=4455`, 200], ['صحيح بنقطة', `?hub.mode=subscribe&hub.verify_token=${IGTOK}&hub.challenge=4455`, 200], ['رمز خاطئ', '?hub_mode=subscribe&hub_verify_token=x&hub_challenge=1', 403], ['رمز فارغ', '?hub_mode=subscribe&hub_verify_token=&hub_challenge=1', 403], ['بلا شيء', '', 403], ['وضع خاطئ', `?hub_mode=x&hub_verify_token=${IGTOK}&hub_challenge=1`, 403], ['بلا تحدٍّ', `?hub_mode=subscribe&hub_verify_token=${IGTOK}`, 200], ['تحدٍّ بأرقام عربيّة', `?hub_mode=subscribe&hub_verify_token=${IGTOK}&hub_challenge=${encodeURIComponent('٣٣٤٤')}`, 200]])
    await both('G-verify', n, get('/webhooks/instagram' + qs), { wantWrites: false, expect: w })
  const body = (o) => JSON.stringify(o)
  const ev = body({ object: 'instagram', entry: [{ id: 'IG-NOPE', time: 1, changes: [{ field: 'comments', value: { id: 'c1', text: 'hi' } }] }] })
  await both('G-post', 'توقيع صحيح لحساب بلا وصلة ⇒ 200 بلا كتابة', post('/webhooks/instagram', ev), { wantWrites: false, expect: 200 })
  await both('G-post', 'بلا توقيع ⇒ 403', post('/webhooks/instagram', ev, { sig: null }), { wantWrites: false, expect: 403 })
  await both('G-post', 'توقيعٌ خاطئ ⇒ 403', post('/webhooks/instagram', ev, { sig: sign(ev, 'other') }), { wantWrites: false, expect: 403 })
  await both('G-post', 'توقيع بلا بادئة sha256= ⇒ 403', post('/webhooks/instagram', ev, { sig: sign(ev).slice(7) }), { wantWrites: false, expect: 403 })
  await both('G-post', 'كائنٌ غير instagram ⇒ 200', post('/webhooks/instagram', body({ object: 'page', entry: [] })), { wantWrites: false, expect: 200 })
  await both('G-post', 'JSON فاسد بتوقيعٍ صحيح ⇒ 200', post('/webhooks/instagram', '{bad', {}), { wantWrites: false, expect: 200 })
  await both('G-post', 'سرّ المنصّة غير مضبوط في الطرف الآخر: توقيعٌ بسرٍّ فارغ مرفوض', post('/webhooks/instagram', ev, { sig: sign(ev, '') }), { wantWrites: false, expect: 403 })
  // وصلةٌ مطابقة ⇒ تخزين الحدث + الطابور: 501 مُسجَّل
  await q("insert into instagram_connections (business_id, ig_user_id, ig_scoped_id, username, status, created_at, updated_at) values (1, 'IG-LINKED', 'IGS-LINKED', 'syn', 'active', now(), now())").catch((e) => { throw new Error('seed instagram_connections: ' + e.message) })
  try { await both('G-post', 'حدث لحسابٍ موصول', post('/webhooks/instagram', body({ object: 'instagram', entry: [{ id: 'IG-LINKED', time: 1, changes: [{ field: 'comments', value: { id: 'c1', text: 'hi' } }] }] })), { may501: true }) } finally { await q("delete from instagram_connections where ig_user_id = 'IG-LINKED'") }
  for (const route of ['deauthorize', 'deletion']) {
    const P = `/webhooks/instagram/${route}`
    await both(`G-${route}`, 'طلب موقَّع لمعرّفٍ بلا وصلة', htmlBlind(form(P, signedReq({ user_id: '9990001', issued_at: 1 }))), { wantWrites: route === 'deletion', expect: 200 })
    await both(`G-${route}`, 'توقيعٌ بسرٍّ آخر ⇒ 400', form(P, signedReq({ user_id: '1' }, 'other')), { wantWrites: false, expect: 400 })
    await both(`G-${route}`, 'خوارزميّة غير HMAC-SHA256 ⇒ 400', form(P, signedReq({ user_id: '1' }, SECRET, 'RS256')), { wantWrites: false, expect: 400 })
    await both(`G-${route}`, 'بلا signed_request ⇒ 400', post(P, '', { ctype: 'application/x-www-form-urlencoded', sig: null }), { wantWrites: false, expect: 400 })
    await both(`G-${route}`, 'بلا نقطة ⇒ 400', form(P, 'abc'), { wantWrites: false, expect: 400 })
    await both(`G-${route}`, 'ثلاث أجزاء ⇒ 400', form(P, 'a.b.c'), { wantWrites: false, expect: 400 })
    await both(`G-${route}`, 'JSON body', htmlBlind(post(P, JSON.stringify({ signed_request: signedReq({ user_id: '9990002' }) }), { sig: null })), { wantWrites: route === 'deletion', expect: 200 })
  }
  { // الخنق 30/دقيقة لكلّ عنوان: عدّادٌ مشترك — ٣٠ ناجحة ثمّ 429 بالتناوب بين النظامين
    await q("delete from cache where key like '%instagram-meta%'")
    const st = []
    for (let i = 0; i < 32; i++) st.push((await http(i % 2 ? N : L, 'GET', '/instagram/deletion/NOPE00000001')).status)
    check('G-throttle', 'instagram-meta: ٣٠ ثمّ 429 (عدّاد مشترك)', st.slice(0, 30).every((x) => x === 404) && st[30] === 429 && st[31] === 429, { st })
    await q("delete from cache where key like '%instagram-meta%'")
  }
  await both('G-status', 'رمزٌ لا يطابق القيد ⇒ 404 إطاريّ بلا خنق', htmlBlind(get('/instagram/deletion/abc')), { wantWrites: false, expect: 404, skipHeaders: ['cache-control', 'vary', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'content-type'] })
  // صفحة الحال (Blade): مكتمل/قيد المعالجة × عربيّ/إنجليزيّ (لغة المنصّة) — الجسم يُقارَن حرفًا بحرف
  const ins = (code, st, done) => q(`insert into instagram_data_deletions (confirmation_code, meta_user_id, business_id, status, completed_at, created_at, updated_at) values ($1, 'T11U', null, $2, ${done ? "'2026-12-20 13:45:59'" : 'null'}, now(), now())`, [code, st])
  const loc = (await q("select value from settings where business_id is null and key = 'locale'"))[0]?.value ?? null
  try {
    await ins('T11STATCOMP1', 'completed', true); await ins('T11STATPEND1', 'pending', false); await ins('T11STATODD01', 'received', false)
    for (const l of ['ar', 'en']) {
      await q("delete from settings where business_id is null and key = 'locale'"); await q("insert into settings (business_id, key, value, created_at, updated_at) values (null, 'locale', $1, now(), now())", [l])
      for (const c of ['T11STATCOMP1', 'T11STATPEND1', 'T11STATODD01']) await both('G-status', `صفحة الحال ${c} (${l})`, get('/instagram/deletion/' + c), { wantWrites: false, expect: 200 })
    }
  } finally {
    await q("delete from settings where business_id is null and key = 'locale'"); if (loc !== null) await q("insert into settings (business_id, key, value, created_at, updated_at) values (null, 'locale', $1, now(), now())", [loc])
    await q("delete from instagram_data_deletions where confirmation_code like 'T11STAT%'"); await q("delete from cache where key like '%instagram-meta%'")
  }
  await both('G-status', 'رمزٌ مجهول ⇒ 404', htmlBlind(get('/instagram/deletion/NOPE00000000')), { wantWrites: false, expect: 404 })
}

// ───── E: منصّةٌ بلا سرٍّ ولا رمز (الإنتاج قبل ضبط META_*): كلّ شيءٍ مرفوض — يُشغَّل بخادمين أُعيد إقلاعهما بمتغيّراتٍ فارغة (t11/run.sh) ─────
if (ONLY.includes('E')) {
  if (process.env.META_WHATSAPP_APP_SECRET !== '' || process.env.META_WHATSAPP_VERIFY_TOKEN !== '') throw new Error('مجموعة E تشترط META_* فارغة')
  for (const qs of ['?hub.mode=subscribe&hub.verify_token=&hub.challenge=1', '?hub.mode=subscribe&hub.challenge=1', '?hub.mode=subscribe&hub.verify_token=x&hub.challenge=1']) await both('E-empty', 'مصافحة بلا رمزٍ مضبوط ' + qs, get('/webhooks/whatsapp' + qs), { wantWrites: false, expect: 403 })
  const b = payload(val('T11A0001', [status('wamid.T11.A.queued', 'delivered')]))
  await both('E-empty', 'POST بتوقيعٍ بمفتاحٍ فارغ ⇒ 403', post('/webhooks/whatsapp', b, { sig: sign(b, '') }), { wantWrites: false, expect: 403 })
  await both('E-empty', 'POST بلا ترويسة ⇒ 403', post('/webhooks/whatsapp', b, { sig: null }), { wantWrites: false, expect: 403 })
  await both('E-empty', 'إنستقرام POST بتوقيعٍ بمفتاحٍ فارغ ⇒ 403', post('/webhooks/instagram', '{"object":"instagram","entry":[]}', { sig: sign('{"object":"instagram","entry":[]}', '') }), { wantWrites: false, expect: 403 })
  const sr = (() => { const pl = Buffer.from(JSON.stringify({ algorithm: 'HMAC-SHA256', user_id: '1' })).toString('base64url'); return Buffer.from(createHmac('sha256', '').update(pl).digest()).toString('base64url') + '.' + pl })()
  await both('E-empty', 'signed_request بمفتاحٍ فارغ ⇒ 400', post('/webhooks/instagram/deletion', 'signed_request=' + encodeURIComponent(sr), { ctype: 'application/x-www-form-urlencoded', sig: null }), { wantWrites: false, expect: 400 })
}

// ───── D: صحّة التسليم (WhatsAppHealth::delivery) — حالات الجاهزيّة الستّ في فهرس الصندوق ─────
if (on('D')) {
  const base = await snap()
  const M = IDS.conn
  const A = (...ids) => ids.map((k) => M[k])
  const keepOnly = (...keys) => q(`delete from whatsapp_messages where business_id = 1 and not (id = any($1::bigint[]))`, [A(...keys)])
  const ago = (id, col, hours) => q(`update whatsapp_messages set ${col} = (now() at time zone 'Asia/Muscat') - interval '${hours} hours' where id = $1`, [M[id]])
  const scenarios = [
    ['untested: لا محاولات', () => q('delete from whatsapp_messages where business_id = 1')],
    ['unconfirmed: خرجت ولم يُؤكَّد', () => keepOnly('m_sent')],
    ['ok: وصلت كلّها', () => keepOnly('m_delivered', 'm_read', 'm_sent')],
    ['failing: فشلٌ بلا وصول (رقم زبون)', () => keepOnly('m_failed')],
    ['failing: عطبٌ عند أبعاد بلا وصول', () => keepOnly('m_failed_ours')],
    ['partial: فشل رقمٍ بعد وصولٍ لغيره', () => keepOnly('m_delivered', 'm_failed')],
    ['failing: عطبٌ عند أبعاد بعد وصول', () => keepOnly('m_delivered', 'm_failed_ours')],
    ['partial: وصولٌ بعد العطب عند أبعاد (تعافٍ)', async () => { await keepOnly('m_delivered', 'm_failed_ours'); await ago('m_failed_ours', 'failed_at', 5) }],
    ['ok: وصلت رسالةٌ لنفس العميل بعد الفشل', async () => { await keepOnly('m_failed', 'm_read'); await q('update whatsapp_messages set recipient_phone = $2 where id = $1', [M.m_read, '96890000005']); await ago('m_failed', 'failed_at', 2) }],
    ['خارج نافذة الـ24 ساعة: يُتجاهل', async () => { await keepOnly('m_failed', 'm_sent'); await q("update whatsapp_messages set created_at = created_at - interval '30 hours' where id = any($1::bigint[])", [A('m_failed', 'm_sent')]) }],
    ['partial: وصولٌ لنفس العميل قبل الفشل لا يمحوه', async () => { await keepOnly('m_failed', 'm_read'); await q('update whatsapp_messages set recipient_phone = $2 where id = $1', [M.m_read, '96890000005']) }],
    ['فشلٌ ثانٍ لنفس الرقم (عدّ عميلٍ واحد)', async () => { await keepOnly('m_failed', 'm_failed_ours', 'm_delivered'); await q('update whatsapp_messages set recipient_phone = $2 where id = $1', [M.m_failed_ours, '96890000005']) }],
  ]
  try {
    for (const [name, prep] of scenarios) {
      await restore(base); await prep()
      for (const loc of ['ar', 'en']) {
        await q('update users set locale = $2 where email = $1', ['admin_a@poc.test', loc])
        await pageBoth('D-delivery', `${name} (${loc})`, 'admin_a', '/admin/whatsapp-inbox', { may501: true, modes: [false] })
      }
    }
    // الإشعارات المرتبطة بطلب/فاتورة/الفاشلة تظهر في خيط المحادثة وفي القائمة
    await restore(base)
    await pageBoth('D-notices', 'خيط محادثةٍ فيها إشعارات (أ١)', 'admin_a', `/admin/whatsapp-inbox?c=${IDS.chat.a1}`, { may501: true, modes: [false] })
    // إشعاراتٌ فاشلة (رقم الزبون/عطب أبعاد) وغير فاشلة بكودٍ في خيط المحادثة نفسها: error وours وreason في الفقّاعة
    await q("update whatsapp_messages set recipient_phone = '96891110001' where id = any($1::bigint[])", [[IDS.conn.m_failed, IDS.conn.m_failed_ours]])
    await q("update whatsapp_messages set recipient_phone = '96891110001', error_code = 'no_template' where id = $1", [IDS.conn.m_sent])
    for (const loc of ['ar', 'en']) { await q('update users set locale = $2 where email = $1', ['admin_a@poc.test', loc]); await pageBoth('D-notices', `خيط فيه إشعارات فاشلة وبكود امتناع (${loc})`, 'admin_a', `/admin/whatsapp-inbox?c=${IDS.chat.a1}`, { may501: true, modes: [false] }) }
    await restore(base)
    await pageBoth('D-notices', 'older', 'admin_a', `/admin/whatsapp-inbox/${IDS.chat.a1}/older`, { json: true })
    await pageBoth('D-notices', 'فتح محادثة من إشعارٍ بطلب', 'admin_a', `/admin/whatsapp-inbox/from/${IDS.conn.m_sent}`, { may501: true, modes: [false] })
    await pageBoth('D-notices', 'فتح محادثة من إشعارٍ فاشل', 'admin_a', `/admin/whatsapp-inbox/from/${IDS.conn.m_failed}`, { may501: true, modes: [false] })
    await pageBoth('D-notices', 'فتح محادثة من إشعارٍ فاشل (عطب أبعاد)', 'admin_a', `/admin/whatsapp-inbox/from/${IDS.conn.m_failed_ours}`, { may501: true, modes: [false] })
  } finally { await q('update users set locale = null where email = $1', ['admin_a@poc.test']); await restore(base) }
}

// ───── C: التزامن — التسليم المكرّر بالتوازي ينتهي إلى الحالة نفسها ─────
if (on('C')) {
  const P = '/webhooks/whatsapp'
  const b1 = payload(val('T11A0001', [status('wamid.T11.A.queued', 'delivered', { timestamp: '1700000100' })]))
  const b2 = payload(val('T11A0001', [status('wamid.T11.A.queued', 'read', { timestamp: '1700000200' })]))
  const b3 = payload(val('T11NOPEC01', [status('wamid.X', 'sent')]))
  const burst = (bodies) => async (base) => { const rs = await Promise.all(bodies.map((b) => post(P, b)(base))); return { ...rs[0], status: Math.max(...rs.map((r) => r.status)), text: [...new Set(rs.map((r) => r.status + r.text))].join('|') } }
  await both('C-concurrent', '٢٠ تسليمًا مكرّرًا لحالةٍ واحدة', burst(Array(20).fill(b1)), { wantWrites: true })
  await both('C-concurrent', '٢٠ تسليمًا بحالتين متعاكستين الترتيب (delivered/read)', burst([...Array(10).fill(b1), ...Array(10).fill(b2)]), { wantWrites: true })
  await both('C-concurrent', '٢٠ تسليمًا لرقمٍ مجهول: صفّ cache واحد', burst(Array(20).fill(b3)), { wantWrites: true })
}


// ───── صندوق المحادثات: يُهيَّأ بحيث تكون رسائل الإشعارات أقدم من يومين (صحّة التسليم 24س غير منقولة ⇒ 501) ─────
const A1 = IDS.chat.a1, A2 = IDS.chat.a2, B1 = IDS.chat.b1
async function inboxState() {
  // لا إزاحة لـcreated_at: صحّة التسليم (WhatsAppHealth::delivery) منقولة، فالحالة الطازجة تُقارَن كما هي
  if (process.env.T11_SHIFT === '1') { await q("update whatsapp_messages set created_at = created_at - interval '2 days', updated_at = updated_at - interval '2 days'"); await q('delete from whatsapp_messages where id = $1', [IDS.conn.m_failed]) }
}
const setLevel = (email, lv) => q('update users set whatsapp_inbox = $2 where email = $1', [email, lv])

if (on('I') || on('A') || on('R') || on('PL') || on('BL')) {  // (D مستقلّة: تُهيّئ حالتها بنفسها)
  const base = await snap()
  await inboxState()
  const keepEnabled = (await q('select whatsapp_enabled from businesses where id = 1'))[0].whatsapp_enabled
  try {
    if (on('I')) {
      const U = 'admin_a'
      await pageBoth('I-read', 'الفهرس', U, '/admin/whatsapp-inbox', { may501: true })
      await pageBoth('I-read', 'الفهرس + c=محادثة أ١ (يكتب chat_reads)', U, `/admin/whatsapp-inbox?c=${A1}`, { may501: true, wantWrites: true })
      await pageBoth('I-read', 'c=محادثة خارج النافذة', U, `/admin/whatsapp-inbox?c=${A2}`, { may501: true })
      await pageBoth('I-read', 'c=محادثة متجر آخر ⇒ لا تُفتح', U, `/admin/whatsapp-inbox?c=${B1}`, { may501: true })
      await pageBoth('I-read', 'c غير موجودة', U, '/admin/whatsapp-inbox?c=999999', { may501: true })
      await pageBoth('I-read', 'c نصٌّ', U, '/admin/whatsapp-inbox?c=abc', { may501: true })
      await pageBoth('I-read', 'c بأرقام عربيّة', U, `/admin/whatsapp-inbox?c=${String(A1).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d])}`, { may501: true })
      await pageBoth('I-read', 'f=unread', U, '/admin/whatsapp-inbox?f=unread', { may501: true })
      await pageBoth('I-read', 'q=رقم', U, '/admin/whatsapp-inbox?q=96891110001', { may501: true })
      await pageBoth('I-read', 'q=اسم', U, `/admin/whatsapp-inbox?q=${encodeURIComponent('زبون')}`, { may501: true })
      await pageBoth('I-read', 'q بأرقام عربيّة', U, `/admin/whatsapp-inbox?q=${encodeURIComponent('٩٦٨٩١١١٠٠٠١')}`, { may501: true })
      await pageBoth('I-read', 'q فارغ + page=2', U, '/admin/whatsapp-inbox?q=&page=2', { may501: true })
      await pageBoth('I-read', 'page=abc', U, '/admin/whatsapp-inbox?page=abc', { may501: true })
      await pageBoth('I-read', 'مفتاح بأقواس', U, '/admin/whatsapp-inbox?q[]=x', { may501: true })
      for (const loc of ['en', 'ar']) {
        await q("update users set locale = $2 where email = $1", [`${U}@poc.test`, loc])
        await pageBoth('I-lang', `الفهرس (${loc})`, U, `/admin/whatsapp-inbox?c=${A1}`, { may501: true })
        await pageBoth('I-lang', `مسار 403 (${loc})`, 'sales_a', '/admin/whatsapp-inbox', { expect: 403 })
      }
      await q("update users set locale = null where email = $1", [`${U}@poc.test`])
      await pageBoth('I-poll', 'poll', U, '/admin/whatsapp-inbox/poll', { json: true })
      await pageBoth('I-older', 'older', U, `/admin/whatsapp-inbox/${A1}/older`, { json: true })
      await pageBoth('I-older', 'older?before', U, `/admin/whatsapp-inbox/${A1}/older?before=${IDS.cm.a_in2}`, { json: true })
      await pageBoth('I-older', 'older?before=abc', U, `/admin/whatsapp-inbox/${A1}/older?before=abc`, { json: true })
      await pageBoth('I-older', 'older محادثة متجر آخر ⇒ 404', U, `/admin/whatsapp-inbox/${B1}/older`, { json: true, expect: 404 })
      await pageBoth('I-older', 'older غير موجودة ⇒ 404', U, '/admin/whatsapp-inbox/999999/older', { json: true, expect: 404 })
      await pageBoth('I-open', 'from/رسالة إشعار (firstOrCreate)', U, `/admin/whatsapp-inbox/from/${IDS.conn.m_sent}`, { may501: true, modes: [false] })
      await pageBoth('I-open', 'from/رسالة متجر آخر ⇒ 404', U, `/admin/whatsapp-inbox/from/${IDS.conn.m_b}`, { modes: [false], expect: 404 })
      await pageBoth('I-open', 'from/غير موجودة ⇒ 404', U, '/admin/whatsapp-inbox/from/999999', { modes: [false], expect: 404 })
      await pageBoth('I-attach', 'مرفق صورة', U, `/admin/whatsapp-inbox/attachments/${IDS.att.a}`, { json: true })
      await pageBoth('I-attach', 'مرفق متجر آخر ⇒ 404', U, `/admin/whatsapp-inbox/attachments/${IDS.att.b}`, { json: true, expect: 404 })
      await pageBoth('I-attach', 'مرفق غير موجود ⇒ 404', U, '/admin/whatsapp-inbox/attachments/999999', { json: true, expect: 404 })
    }
    if (on('A')) {
      const R = [['index', '/admin/whatsapp-inbox'], ['poll', '/admin/whatsapp-inbox/poll'], ['older', `/admin/whatsapp-inbox/${A1}/older`], ['open', `/admin/whatsapp-inbox/from/${IDS.conn.m_sent}`], ['attachment', `/admin/whatsapp-inbox/attachments/${IDS.att.a}`]]
      // أدوار وصلاحيات الصندوق: مالك، مدير بلا صلاحية، مدير بمستوى view، بمستوى reply، ومحاسب؛ ومستخدم المنصّة
      for (const [who, lv] of [['manager_a', null], ['manager_a', 'view'], ['manager_a', 'reply'], ['accountant_a', null], ['sales_a', 'view'], ['sales_a', null]]) {
        await setLevel(`${who}@poc.test`, lv)
        for (const [n, path] of R) await pageBoth('A-may', `${n} · ${who}/${lv}`, who, path, { may501: true, modes: n === 'index' ? [false, true] : [false], json: n === 'poll' || n === 'older' || n === 'attachment' })
        await setLevel(`${who}@poc.test`, null)
      }
      for (const who of ['super', 'psales']) for (const [n, path] of R.slice(0, 2)) await pageBoth('A-may', `${n} · ${who}`, who, path, { modes: [false] })
      // لا جلسة
      for (const [n, path] of R) {
        const f = async (b) => { const r = await fetch(b + path, { redirect: 'manual', headers: n === 'poll' || n === 'older' ? { Accept: 'application/json' } : {} }); return { status: r.status, text: await r.text().then((t) => (t.startsWith('<') || t.startsWith('Redirecting') ? '' : t)), h: {}, loc: r.headers.get('location') && new URL(r.headers.get('location'), b).pathname } }
        const [l, nn] = [await f(L), await f(N)]
        check('A-auth', `${n} بلا جلسة`, l.status === nn.status && l.loc === nn.loc && l.text === nn.text, { l, nn })
      }
      // الباقة بلا واتساب ⇒ 403 وبإنهاء الإضافة ⇒ يُقارن
      const planCaps = (await q('select capabilities from plans where id = 1'))[0].capabilities
      await q(`update plans set capabilities = '["products"]' where id = 1`)
      try {
        for (const [n, path] of R) await pageBoth('A-plan', `${n} · باقةٌ بلا واتساب`, 'admin_a', path, { may501: true, modes: n === 'index' ? [false, true] : [false], json: n === 'poll' || n === 'older' || n === 'attachment' })
      } finally { await q('update plans set capabilities = $1 where id = 1', [planCaps === null ? null : typeof planCaps === 'string' ? planCaps : JSON.stringify(planCaps)]) }
      // متجر مُعطَّل واتساب ⇒ 404
      await q('update businesses set whatsapp_enabled = false where id = 1')
      try { for (const [n, path] of R) await pageBoth('A-off', `${n} · واتساب مغلق للمتجر`, 'admin_a', path, { may501: true, modes: [false], json: n === 'poll' || n === 'older' || n === 'attachment' }) } finally { await q('update businesses set whatsapp_enabled = $1 where id = 1', [keepEnabled]) }
      // إرسال: الحرّاس نفسها قبل 501
      const sends = [['reply', `/admin/whatsapp-inbox/${A1}/reply`], ['follow-up', `/admin/whatsapp-inbox/${A1}/follow-up`], ['take-over', `/admin/whatsapp-inbox/${A1}/order/take-over`], ['close', `/admin/whatsapp-inbox/${A1}/order/close`], ['resend-link', `/admin/whatsapp-inbox/${A1}/order/resend-link`], ['resend-paid', `/admin/whatsapp-inbox/${A1}/order/resend-paid`]]
      for (const [who, lv] of [['admin_a', null], ['manager_a', null], ['manager_a', 'view'], ['manager_a', 'reply']]) {
        await setLevel(`${who}@poc.test`, lv)
        for (const [n, path] of sends) {
          const jar = await jarOf(who)
          await both('A-send', `${n} · ${who}/${lv}`, (b) => sendJson(b, 'POST', path, jar, { body: 'x' }).then((r) => ({ status: r.status, text: r.status === 501 || r.text.startsWith('<') || r.status === 403 ? '' : r.text, h: {}, np: r.status === 501 ? 'x' : null })), { may501: /reply|follow-up/.test(n) ? true : undefined })
        }
        await setLevel(`${who}@poc.test`, null)
      }
      for (const [n, path] of [sends[0], sends[3]]) { const jar = await jarOf('admin_a'); await both('A-send', `${n} · محادثة متجر آخر`, (b) => sendJson(b, 'POST', path.replace(`/${A1}/`, `/${B1}/`), jar, { body: 'x' }).then((r) => ({ status: r.status, text: r.text.startsWith('<') ? '' : r.text, h: {}, np: null })), { may501: true }) }
    }

    if (on('PL')) {
      // بوابة الباقة تحت سياسة addons_v1 والاتفاقيّات والإضافات المشتراة — يُقارَن بـLaravel صفًّا صفًّا (لا 501)
      const R = [['index', '/admin/whatsapp-inbox'], ['poll', '/admin/whatsapp-inbox/poll'], ['older', `/admin/whatsapp-inbox/${A1}/older`], ['open', `/admin/whatsapp-inbox/from/${IDS.conn.m_sent}`], ['attachment', `/admin/whatsapp-inbox/attachments/${IDS.att.a}`]]
      const biz0 = (await q('select pricing_policy, plan_id, whatsapp_own_allowed from businesses where id = 1'))[0]
      const caps0 = (await q('select capabilities from plans where id = 1'))[0].capabilities
      const capsSql = (v) => v === null ? null : typeof v === 'string' ? v : JSON.stringify(v)
      const mkAddon = async (code, cap) => (await q(`insert into subscription_addons (code, name, capability, pricing, unit, created_at, updated_at) values ($1, $1, $2, 'paid', 'store', now(), now()) returning id`, [code, cap]))[0].id
      const runAll = async (label, o = {}) => { await q("delete from cache where key like '%whatsapp-inbox-poll%'"); for (const [n, path] of R) await pageBoth('PL', `${label} · ${n}`, 'admin_a', path, { modes: n === 'index' ? [false, true] : [false], json: n === 'poll' || n === 'older' || n === 'attachment', ...o }) }
      let P2 = null
      const cleanup = async () => {
        await q('delete from business_addons where business_id = 1'); await q('delete from subscription_agreements where business_id = 1')
        await q("delete from plans where name = 'T11PL-other'")
        await q("delete from subscription_addon_plans where subscription_addon_id in (select id from subscription_addons where code like 'T11PL%')"); await q("delete from subscription_addons where code like 'T11PL%'")
        await q('update businesses set pricing_policy = $1, whatsapp_own_allowed = $2 where id = 1', [biz0.pricing_policy, biz0.whatsapp_own_allowed]); await q('update plans set capabilities = $1 where id = 1', [capsSql(caps0)])
      }
      const agree = (features, o = {}) => q(`insert into subscription_agreements (business_id, reference_plan_id, features, strict_integrations, terms, created_at, updated_at) values (1, $1, $2, $3, $4, now(), now())`, [o.ref ?? biz0.plan_id, JSON.stringify(features), !!o.strict, o.terms ? JSON.stringify(o.terms) : null])
      try {
        await cleanup(); P2 = (await q("insert into plans (name, created_at, updated_at) values ('T11PL-other', now(), now()) returning id"))[0].id
        // السياسة الجديدة بلا شيء مشمول ⇒ 403 بنصّ «ليست ضمن اشتراكك»
        await q("update businesses set pricing_policy = 'addons_v1' where id = 1"); await runAll('addons_v1 بلا استحقاق', { expect: 403 })
        // مشمولة في الباقة (subscription_addon_plans.included)
        const wa = await mkAddon('T11PL_WA', 'whatsapp'); await q("insert into subscription_addon_plans (subscription_addon_id, plan_id, mode, created_at, updated_at) values ($1, $2, 'included', now(), now())", [wa, biz0.plan_id])
        await runAll('addons_v1 + مشمولة في الباقة')
        await q('delete from subscription_addon_plans where subscription_addon_id = $1', [wa])
        await q("insert into subscription_addon_plans (subscription_addon_id, plan_id, mode, created_at, updated_at) values ($1, $2, 'eligible', now(), now())", [wa, biz0.plan_id]); await runAll('addons_v1 + eligible فقط', { expect: 403 })
        await q("insert into subscription_addon_plans (subscription_addon_id, plan_id, mode, created_at, updated_at) values ($1, $2, 'included', now(), now())", [wa, P2]); await runAll('addons_v1 + مشمولة في باقةٍ أخرى فقط', { expect: 403 })
        await q('delete from subscription_addon_plans where subscription_addon_id = $1 and plan_id = $2', [wa, P2])
        // إضافةٌ مشتراة سارية / ملغاة / منقضية / لم تبدأ
        const ins = (cap, sets) => q(`insert into business_addons (business_id, subscription_addon_id, quantity, source, unit_price, starts_at, ends_at, cancelled_at, created_at, updated_at) values (1, $1, 1, 'platform', 0, ${sets}, now(), now())`, [cap])
        await ins(wa, "current_date - 5, null, null"); await runAll('addons_v1 + إضافةٌ سارية')
        await q('delete from business_addons where business_id = 1'); await ins(wa, "current_date - 5, null, now()"); await runAll('addons_v1 + إضافةٌ ملغاة', { expect: 403 })
        await q('delete from business_addons where business_id = 1'); await ins(wa, "current_date - 9, current_date - 1, null"); await runAll('addons_v1 + إضافةٌ منقضية أمس', { expect: 403 })
        await q('delete from business_addons where business_id = 1'); await ins(wa, "current_date + 3, null, null"); await runAll('addons_v1 + إضافةٌ تبدأ بعد أيّام', { expect: 403 })
        await q('delete from business_addons where business_id = 1'); await ins(wa, "current_date, current_date, null"); await runAll('addons_v1 + إضافةٌ آخر يومٍ لها اليوم')
        // رقمٌ خاصّ مشترى (whatsapp_own_number) يفتح الخدمة تحت addons_v1
        await q('delete from business_addons where business_id = 1'); const own = await mkAddon('T11PL_OWN', 'whatsapp_own_number'); await ins(own, 'current_date - 1, null, null'); await runAll('addons_v1 + رقمٌ خاصّ مشترى')
        // سياسةٌ قديمةٌ + باقةٌ بلا واتساب + إضافةٌ سارية تفتح
        await q('delete from business_addons where business_id = 1'); await q("update businesses set pricing_policy = 'legacy' where id = 1"); await q(`update plans set capabilities = '["products"]' where id = 1`)
        await runAll('legacy + باقةٌ بلا واتساب', { expect: 403 })
        await ins(wa, 'current_date - 1, null, null'); await runAll('legacy + باقةٌ بلا واتساب + إضافةٌ سارية')
        await q('delete from business_addons where business_id = 1')
        // اتفاقيّات: صراحةً نعم/لا، ومصدرها الباقة مع باقةٍ مرجعيّةٍ مختلفة
        await agree({ whatsapp: true }); await runAll('اتفاق whatsapp=true مع باقةٍ بلا واتساب')
        await q('delete from subscription_agreements where business_id = 1'); await q('update plans set capabilities = $1 where id = 1', [capsSql(caps0)])
        await agree({ whatsapp: false }); await runAll('اتفاق whatsapp=false', { expect: 403 })
        await q('delete from subscription_agreements where business_id = 1'); await agree({ whatsapp: false }); await ins(wa, 'current_date - 1, null, null'); await runAll('اتفاق false + إضافةٌ سارية (sold)')
        await q('delete from business_addons where business_id = 1'); await q('delete from subscription_agreements where business_id = 1')
        await agree({ whatsapp: false }, { terms: { sources: { whatsapp: 'plan' } }, ref: P2 }); await runAll('اتفاق false مصدره الباقة ومرجعه باقةٌ أخرى ⇒ يتبع الباقة')
        await q('delete from subscription_agreements where business_id = 1'); await q(`update plans set capabilities = '["products"]' where id = 1`)
        await agree({ whatsapp: true }, { terms: { sources: { whatsapp: 'plan' } }, ref: P2 }); await runAll('اتفاق true مصدره الباقة ومرجعه باقةٌ أخرى والباقة بلا واتساب', { expect: 403 })
        await q('delete from subscription_agreements where business_id = 1'); await q('update plans set capabilities = $1 where id = 1', [capsSql(caps0)])
        await agree({ whatsapp: false }, { terms: { sources: { whatsapp: 'plan' } }, ref: biz0.plan_id }); await runAll('اتفاق false مصدره الباقة ومرجعه باقتُه الحاليّة (يبقى false)', { expect: 403 })
        await q('delete from subscription_agreements where business_id = 1')
        await agree({ pos: false }); await runAll('اتفاقٌ لا يذكر whatsapp (يتبع الباقة)')
        await q('delete from subscription_agreements where business_id = 1')
        // تكاملاتٌ صارمة: واتساب API / تطبيق الأعمال إضافتان مستقلّتان
        await agree({ whatsapp: true }, { strict: true }); await runAll('اتفاقٌ صارم بلا إضافةٍ تكاملية')
        const api = await mkAddon('T11PL_API', 'whatsapp_api'); await ins(api, 'current_date - 1, null, null'); await runAll('اتفاقٌ صارم + whatsapp_api')
        await q('delete from business_addons where business_id = 1'); const bapp = await mkAddon('T11PL_BAPP', 'whatsapp_business_app'); await ins(bapp, 'current_date - 1, null, null'); await runAll('اتفاقٌ صارم + whatsapp_business_app')
        await q('update businesses set whatsapp_own_allowed = false where id = 1'); await runAll('اتفاقٌ صارم + business_app + رقمٌ خاصّ غير مأذون')
      } finally { await cleanup() }
    }

    if (on('BL')) {
      // قفل فوترة ميتا ووصلة تطبيق التاجر (own_app): القراءة تُقارَن بـLaravel — لا 501
      const R = [['index', '/admin/whatsapp-inbox'], ['poll', '/admin/whatsapp-inbox/poll'], ['older', `/admin/whatsapp-inbox/${A1}/older`], ['open', `/admin/whatsapp-inbox/from/${IDS.conn.m_sent}`]]
      const A = IDS.conn.a_api
      const b0 = (await q('select whatsapp_mode, whatsapp_own_allowed from businesses where id = 1'))[0]
      const c0 = (await q('select * from whatsapp_connections where id = $1', [A]))[0]
      const run = async (label, o = {}) => { for (const [n, path] of R) await pageBoth('BL', `${label} · ${n}`, 'admin_a', path, { modes: n === 'index' ? [false, true] : [false], json: n !== 'index' && n !== 'open', ...o }) }
      const setC = (sql, vals = []) => q(`update whatsapp_connections set ${sql} where id = ${A}`, vals)
      const bill = (state, extra = {}) => q('insert into whatsapp_billings (business_id, waba_id, state, code, owner_name, facts, created_at, updated_at) values (1, $1, $2, $3, $4, $5, now(), now())', [extra.waba ?? 'T11WABAA', state, extra.code ?? null, extra.owner ?? null, extra.facts ? JSON.stringify(extra.facts) : null])
      const trial = (used, limit, ex = "now() + interval '2 days'") => q(`insert into whatsapp_billing_trials (business_id, waba_id, phone_number_id, state, open_slot, message_limit, messages_used, opened_at, expires_at, opened_by_name, created_at, updated_at) values (1, 'T11WABAA', 'T11A0001', 'open', 1, $1, $2, now(), ${ex}, 'T11', now(), now())`, [limit, used])
      const reset = async () => {
        await q('delete from whatsapp_billings'); await q('delete from whatsapp_billing_trials'); await q("delete from whatsapp_connections where phone_number_id like 'T11BL%'")
        await q('update businesses set whatsapp_mode = $1, whatsapp_own_allowed = $2 where id = 1', [b0.whatsapp_mode, b0.whatsapp_own_allowed])
        await setC('billing_exempt = $1, link_type = $2, billing_state = $3, billing_evidence = $4, billing_owner_name = $5, link_problem = $6, waba_id = $7, webhook_verified_at = $8, last_webhook_at = $9, metadata = $10, access_token = $11, status = $12', [c0.billing_exempt, c0.link_type, c0.billing_state, c0.billing_evidence && JSON.stringify(c0.billing_evidence), c0.billing_owner_name, c0.link_problem, c0.waba_id, c0.webhook_verified_at, c0.last_webhook_at, c0.metadata && JSON.stringify(c0.metadata), c0.access_token, c0.status])
      }
      try {
        await reset(); await q("update businesses set whatsapp_mode = 'business_own', whatsapp_own_allowed = true where id = 1")
        await setC('billing_exempt = true'); await run('رقم معفى من القفل')
        await setC('billing_exempt = false'); await run('غير معفى بلا صفّ فوترة (UNPROVEN)')
        await bill('pending'); await run('طلب تحقّق قيد المراجعة (REQUESTED)')
        await q('delete from whatsapp_billings'); await bill('proven', { owner: 'مالك تجريبي' }); await run('فوترة مثبتة باسم مالك')
        await q('delete from whatsapp_billings'); await bill('proven'); await run('فوترة مثبتة بلا اسم')
        for (const code of ['billing_payment_refused', 'billing_owner_changed', 'billing_partner_added', 'billing_revoked', 'billing_cost_hidden', 'billing_shared_with_abaad', 'T11-unknown-code']) { await q('delete from whatsapp_billings'); await bill('problem', { code }); await run(`مشكلة فوترة ${code}`) }
        await q('delete from whatsapp_billings'); await bill('recheck'); await run('إعادة تحقّق بلا رمز')
        await q('delete from whatsapp_billings'); await trial(3, 10); await run('تجربة مفتوحة بلا صفّ فوترة (تحت الحدّ)')
        await q('delete from whatsapp_billing_trials'); await trial(10, 10); await run('تجربة استُنفدت')
        await q('delete from whatsapp_billing_trials'); await trial(1, 10, "now() - interval '1 hour'"); await run('تجربة منتهية الصلاحيّة')
        await q('delete from whatsapp_billing_trials'); await bill('problem', { code: 'billing_revoked' }); await trial(1, 10); await run('مشكلة فوترة مع تجربة مفتوحة')
        await q('delete from whatsapp_billings'); await q('delete from whatsapp_billing_trials')
        await setC("link_problem = 'invalid_token'"); await run('رمز غير صالح (LINK_LOST)')
        await setC("link_problem = 'missing_scopes'"); await run('صلاحيّاتٌ ناقصة (LINK_LOST)')
        await setC("link_problem = 'T11-other'"); await run('علّةٌ أخرى لا تقطع')
        await setC('link_problem = null, waba_id = null'); await run('بلا معرّف حساب (NO_ACCOUNT)')
        await setC("waba_id = ''"); await run('معرّف حسابٍ فارغ')
        await setC("waba_id = 'T11WABAA'")
        // وصلة تطبيق التاجر
        const ev = (w) => JSON.stringify({ waba_id: w, reviewed_at: '2026-12-01 10:00:00' })
        await setC("link_type = 'own_app', billing_exempt = false, billing_state = 'unproven'"); await run('own_app بلا مراجعة')
        await setC("billing_state = 'confirmed', billing_evidence = $1, billing_owner_name = 'تاجرٌ تجريبي'", [ev('T11WABAA')]); await run('own_app مؤكَّدة بدليلٍ لحسابها')
        await setC("billing_evidence = $1", [ev('OTHER')]); await run('own_app مؤكَّدة بدليل حسابٍ آخر')
        await setC("billing_state = 'abaad'"); await run('own_app فوترتها على أبعاد')
        await setC("billing_state = 'confirmed', billing_evidence = $1, webhook_verified_at = now()", [ev('T11WABAA')]); await run('own_app مؤكَّدة وإشعاراتها وصلت')
        await setC("webhook_verified_at = null, last_webhook_at = now()"); await run('own_app إشعارٌ سابق بلا تحقّق')
        await setC("status = 'inactive'"); await run('own_app غير نشطة')
        await setC("status = 'active', link_type = null, billing_exempt = true")
        // رقمان للمتجر بلا اختيار: الترتيب بحسب التجربة
        const TOK = c0.access_token
        const second = async () => q(`insert into whatsapp_connections (owner_type, business_id, provider, waba_id, phone_number_id, display_phone_number, access_token, status, purpose, coexistence, billing_exempt, connected_at, created_at, updated_at, supports_inbox) values ('business', 1, 'meta_cloud', 'T11WABAA', 'T11BL0002', '+968 0000 1003', $1, 'active', 'notifications', true, true, now(), now(), now(), true)`, [TOK])
        await second(); await run('رقمان معفيان بلا اختيار')
        await setC('billing_exempt = false'); await trial(1, 10); await bill('proven'); await run('رقمان: الأوّل عليه تجربة والثاني صالح')
        await q("update whatsapp_connections set status = 'inactive' where phone_number_id = 'T11BL0002'"); await run('رقمان: الثاني غير نشط')
        await q('delete from whatsapp_billing_trials'); await q('delete from whatsapp_billings'); await q("update whatsapp_connections set status = 'active', access_token = null where phone_number_id = 'T11BL0002'"); await setC("billing_exempt = true, access_token = null"); await run('رقمان بلا رمز (لا صالح ولا موصول)')
        // اختيار صريح
        await setC('billing_exempt = true, access_token = $1', [TOK]); await q("update whatsapp_connections set access_token = $1 where phone_number_id = 'T11BL0002'", [TOK])
        await q("insert into settings (business_id, key, value, created_at, updated_at) values (1, 'whatsapp_number_notifications', 'business_app', now(), now())"); await run('اختيارٌ صريح لرقم تطبيق الأعمال')
        await q("update settings set value = 'api' where business_id = 1 and key = 'whatsapp_number_notifications'"); await run('اختيارٌ صريح لرقم API')
        await q("delete from settings where business_id = 1 and key = 'whatsapp_number_notifications'")
      } finally { await q("delete from settings where business_id = 1 and key = 'whatsapp_number_notifications'"); await reset() }
    }
    if (on('R')) {
      // الخنق مشتركٌ في جدول cache: نتحقّق أنّ العدّاد نفسه يخدم النظامين (٦٠ طلبًا في الدقيقة لكلّ مستخدم)
      const jar = await jarOf('admin_a')
      const hit = async (b) => { const r = await fetch(b + '/admin/whatsapp-inbox/poll', { headers: { Cookie: jar.ck(), Accept: 'application/json' } }); await r.text(); return { s: r.status, rem: r.headers.get('x-ratelimit-remaining'), lim: r.headers.get('x-ratelimit-limit'), ra: r.headers.get('retry-after') } }
      await q("delete from cache where key like '%whatsapp-inbox-poll%'")
      const seq = []
      for (let i = 0; i < 62; i++) seq.push(await hit(i % 2 ? N : L))
      check('R-throttle', 'العدّاد مشتركٌ: ٦٠ نجاحًا ثمّ 429 مهما بدّلنا النظامين', seq.slice(0, 60).every((x) => x.s === 200) && seq[60].s === 429 && seq[61].s === 429, { first: seq.slice(58, 62) })
      check('R-throttle', 'X-RateLimit-Remaining يتناقص مشتركًا', seq[0].rem === '59' && seq[1].rem === '58' && seq[59].rem === '0', { s: [seq[0], seq[1], seq[59]] })
      check('R-throttle', '429: Retry-After موجبٌ ≤ 60 وLimit=60', Number(seq[60].ra) > 0 && Number(seq[60].ra) <= 60 && seq[60].lim === '60', { x: seq[60] })
      const l429 = await fetch(L + '/admin/whatsapp-inbox/poll', { headers: { Cookie: jar.ck(), Accept: 'application/json' } }), n429 = await fetch(N + '/admin/whatsapp-inbox/poll', { headers: { Cookie: jar.ck(), Accept: 'application/json' } })
      const lb = JSON.parse(await l429.text()), nb = JSON.parse(await n429.text())
      check('R-throttle', 'جسم 429 متطابق (بعد إسقاط حقول وضع التصحيح كما تفعل t5a)', lb.message === nb.message && l429.status === n429.status && l429.headers.get('cache-control') === n429.headers.get('cache-control') && l429.headers.get('x-ratelimit-limit') === n429.headers.get('x-ratelimit-limit'), { lb: lb.message, nb: nb.message })
      await q("delete from cache where key like '%whatsapp-inbox-poll%'")
      const other = await jarOf('manager_a'); await setLevel('manager_a@poc.test', 'view')
      try { const r = await fetch(N + '/admin/whatsapp-inbox/poll', { headers: { Cookie: other.ck(), Accept: 'application/json' } }); check('R-throttle', 'عدّاد كلّ مستخدمٍ مستقلّ', r.status === 200 && r.headers.get('x-ratelimit-remaining') === '59', { s: r.status }) } finally { await setLevel('manager_a@poc.test', null) }
    }
  } finally { await restore(base) }
}

// ───── Q: مفاتيح الاستعلام المحاصَرة — Laravel يردّ 500 لمصفوفة q/c (Array to string) ويهمل غيرها ─────
if (on('Q')) {
  const jar = await jarOf('admin_a')
  for (const [name, qs, exp] of [['q[]', 'q[]=x', 500], ['q[a]', 'q[a]=x', 500], ['c[]', 'c[]=1', 500], ['q%5B%5D', 'q%5B%5D=x', 500], ['q[] مع f سليم', 'f=unread&q[]=x', 500]]) {
    const l = await fetch(L + '/admin/whatsapp-inbox?' + qs, { headers: { Cookie: jar.ck(), Accept: 'text/html' } }), n = await fetch(N + '/admin/whatsapp-inbox?' + qs, { headers: { Cookie: jar.ck(), Accept: 'text/html' } })
    await l.arrayBuffer(); await n.arrayBuffer()
    check('Q-bracket', `${name}: Laravel ${l.status} وNode ${n.status} (المتوقَّع ${exp})`, l.status === exp && n.status === exp, { l: l.status, n: n.status })
  }
}

const s = finish(resolve(POC, 'results', process.env.T11_OUT ?? 't11-run.json'), t0)
process.exit(s.failed ? 1 : 0)
