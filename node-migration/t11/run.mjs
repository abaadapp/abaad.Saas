// T11 — مقارنة الإشعارات (webhooks/whatsapp) وصندوق المحادثات بين Laravel المرجعيّ وAdonisJS. كلّ شيء محلّيّ واصطناعيّ، ولا اتّصال خارجيّ.
import { check, both, http, snap, restore, delta, q, L, N, IDS, SECRET, VERIFY, OWN_SECRET, OWN_VERIFY, OWN_KEY, sign, finish, results } from './lib.mjs'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC } from './lib.mjs'
const t0 = Date.now()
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

const s = finish(resolve(POC, 'results', process.env.T11_OUT ?? 't11-run.json'), t0)
process.exit(s.failed ? 1 : 0)
