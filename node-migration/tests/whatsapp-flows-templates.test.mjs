// What the merchant reads about his templates: the ready notices of the system and his own automations, language by language,
// told by Meta's notice, read again each hour, and never called refused because the line fell. And what was sent is in the conversation.
import assert from 'node:assert/strict'
import { beforeEach, describe, test } from 'node:test'
import { w, WABA, owner, neighbour, URL_, at, link, NUMBER, change, signed, writes, status, sent, forms, sweep, published, runs, customer, fromSite } from './flows-kit.mjs'

const view = async (who = owner) => (await who.get(URL_)).json.props.view, hour = async (...command) => { const r = await w.command(at(), ...(command.length ? command : ['whatsapp:sync-templates'])); assert.equal(r.code, 0, r.out); return r.out }
const notice = (v, key) => v.notices.events.find((e) => e.key === key), lang = (v, key, l) => { const x = notice(v, key).languages.find((y) => y.lang === l); return x && [x.status, x.reason, x.note] }
const row = (name, language, state = 'APPROVED', more = {}) => ({ id: name + language, name, language, status: state, category: 'UTILITY', rejected_reason: 'NONE', components: [{ type: 'BODY', text: `${language}: {{1}} — {{2}}` }], ...more })
const holds = (...data) => w.outside.rules.unshift({ url: '/message_templates', answer: ({ body }) => (body?.name ? { json: { id: '1', status: 'PENDING', category: body.category } } : { json: { data } }) })
const falls = (answer = { status: 503, json: { error: { code: 2, message: 'Service unavailable' } } }) => w.outside.rules.unshift({ url: '/message_templates', answer })
const says = (name, language, event, more = {}, { kind = 'api', time } = {}) => signed({ ...change(kind, 'message_template_status_update', { event, message_template_id: 1, message_template_name: name, message_template_language: language, reason: 'NONE', message_template_category: 'UTILITY', ...more }), time: time ?? Math.floor(Date.now() / 1000) })
const mapping = async (event, shop = 1) => (await w.q('select meta_status, approved_languages::text as langs, template_name from whatsapp_template_mappings where business_id = $1 and event_type = $2', [shop, event]))[0] ?? null
const ready = (shop = 1) => w.q(`insert into whatsapp_template_mappings (scope_type, business_id, event_type, template_name, language_code, enabled, created_at, updated_at) select 'business', $1, e, 'abaad_' || e, 'ar', true, now(), now() from unnest(array['order_confirmed','order_ready','order_out_for_delivery','order_delivered','invoice_due_soon','invoice_overdue']) e`, [shop])

beforeEach(async () => { await w.q('delete from whatsapp_template_mappings'); await w.q("delete from settings where key = 'whatsapp_template_states'"); await ready(); await ready(2) })

describe('the ready templates of the system, on the page of the automations', () => {
  test('every event the system has for this shop, its text, its variables and its languages — before Meta was ever asked, and nothing is sent to her by looking', async () => {
    const v = await view(), keys = v.notices.events.map((e) => e.key)
    assert.deepEqual(keys, ['order_confirmed', 'order_ready', 'order_out_for_delivery', 'order_delivered', 'invoice_due_soon', 'invoice_overdue', 'invoice_paid', 'invoice_send'])
    assert.equal(v.notices.from, 'own'); const e = notice(v, 'order_ready'); assert.deepEqual(e.languages.map((l) => l.lang), ['ar', 'en']); assert.match(e.languages[0].body, /طلبك من \{\{1\}\} جاهز/); assert.match(e.languages[1].body, /is ready/)
    assert.deepEqual(e.variables, [{ n: 1, label: 'اسم المتجر' }, { n: 2, label: 'رقم الطلب' }]); assert.equal(notice(v, 'invoice_paid').variables.length, 3); assert.equal(v.notices.syncs[0].read_at, null)
    assert.equal(w.outside.calls.length, 0)
  })
  test('read from Meta: each language its own state and its reason, the text as she keeps it, and the time', async () => {
    holds(row('abaad_order_ready', 'ar'), row('abaad_order_ready', 'en', 'REJECTED', { rejected_reason: 'INVALID_FORMAT' }), row('abaad_order_confirmed', 'ar', 'PAUSED')); await hour()
    const v = await view(); assert.deepEqual(lang(v, 'order_ready', 'ar'), ['APPROVED', null, null]); assert.deepEqual(lang(v, 'order_ready', 'en'), ['REJECTED', 'صيغة النص أو المتغيّرات غير مقبولة', null]); assert.equal(lang(v, 'order_confirmed', 'ar')[0], 'PAUSED'); assert.equal(lang(v, 'order_confirmed', 'en')[0], 'MISSING')
    assert.equal(notice(v, 'order_ready').languages[0].body, 'ar: {{1}} — {{2}}'); assert.ok(v.notices.syncs[0].read_at); assert.equal(v.notices.syncs[0].failed_at, null); assert.ok(!forms().some((c) => c.body.name === 'abaad_order_ready' || (c.body.name === 'abaad_order_confirmed' && c.body.language === 'ar')), 'what is there, whatever its state, is not sent again')
  })
  for (const [what, answer] of [['Meta is down', undefined], ['the key was withdrawn', { status: 401, json: { error: { code: 190, message: 'expired' } } }], ['an answer with no list in it', { json: {} }]]) test(`${what}: no template is called refused or gone, sending goes on, and the page says it was not read`, async () => {
    const f = await published({}); holds(row('abaad_order_ready', 'ar'), row('abaad_order_ready', 'en'), ...Object.entries(f.templates).map(([, t]) => row(t.name, t === f.templates.ar ? 'ar' : 'en_US'))); await hour(); const before = await view(), kept = await mapping('order_ready')
    falls(answer); await hour(); await owner.post(`${URL_}/sync`, {}); const v = await view()
    assert.deepEqual(v.notices.events, before.notices.events); assert.deepEqual(v.flows[0].templates, before.flows[0].templates); assert.deepEqual(await mapping('order_ready'), kept); assert.equal(kept.meta_status, 'APPROVED')
    assert.ok(v.notices.syncs[0].failed_at); assert.equal(v.notices.syncs[0].read_at, before.notices.syncs[0].read_at)
    await fromSite(await customer()); await sweep(); assert.equal(sent().length, 1)
  })
  test('the second page fell: what was not read whole is not a reading', async () => {
    holds(row('abaad_order_ready', 'ar')); await hour(); const r = row('abaad_order_confirmed', 'ar')
    w.outside.rules.unshift({ url: '/message_templates', answer: ({ url }) => (/after=/.test(url) ? { status: 500, json: {} } : { json: { data: [r], paging: { next: 'https://x', cursors: { after: 'two' } } } }) }); await hour()
    assert.equal((await mapping('order_ready')).meta_status, 'APPROVED'); assert.equal(lang(await view(), 'order_ready', 'ar')[0], 'APPROVED')
  })
  test('more templates than one page: the ones on the second are found', async () => {
    w.outside.rules.unshift({ url: '/message_templates', answer: ({ url }) => ({ json: /after=/.test(url) ? { data: [row('abaad_order_ready', 'ar')] } : { data: [row('abaad_order_confirmed', 'ar')], paging: { next: 'https://x', cursors: { after: 'two' } } } }) }); await hour()
    assert.equal((await mapping('order_ready')).meta_status, 'APPROVED')
  })
  test('refused the moment it was sent: her words are shown, not «not sent yet»', async () => {
    holds(); await hour(); await signed({ id: '601', changes: [{ field: 'messages', value: { metadata: { phone_number_id: 'nobody' } } }] }) // what the application itself keeps, to write beside it
    const { key } = await w.one("select key from cache where key like '%whatsapp.webhook_unmatched.nobody'"); await w.q("insert into cache (key, value, expiration) values ($1, 's:9:\"bad words\";', 4000000000)", [key.replace('whatsapp.webhook_unmatched.nobody', 'whatsapp.notice_template_refused.601.abaad_order_ready.ar')])
    const got = lang(await view(), 'order_ready', 'ar'); assert.deepEqual(got.slice(0, 2), ['REFUSED', 'bad words'])
  })
})

describe('a linked shop gets what it lacks, by itself', () => {
  const names = () => forms().map((c) => `${c.body.name}|${c.body.language}`), EVENTS = ['order_confirmed', 'order_ready', 'order_out_for_delivery', 'order_delivered', 'invoice_due_soon', 'invoice_overdue', 'invoice_paid']
  /** Meta that remembers: what is asked for is there at the next reading */
  const account = (...had) => { const data = [...had]; w.outside.rules.unshift({ url: '/uploads', answer: { json: { id: 'upload:1' } } }, { url: '/upload:1', answer: { json: { h: 'handle' } } }, { url: '/message_templates', answer: ({ body }) => { if (!body?.name) return { json: { data } }; data.push({ ...row(body.name, body.language, 'PENDING'), components: body.components }); return { json: { id: body.name, status: 'PENDING', category: body.category } } } }); return data }
  const open = (on = true) => w.q('update businesses set whatsapp_enabled = $1 where id = 1', [on])
  test('linked long ago, with no row and no template: each once in both languages; approved, it is tied to its event; asked again, nothing leaves', async () => {
    await w.q('delete from whatsapp_template_mappings where business_id = 1'); const data = account(row('abaad_order_ready', 'ar')); await hour()
    assert.deepEqual(names().sort(), EVENTS.flatMap((e) => ['ar', 'en'].map((l) => `abaad_${e}|${l}`)).filter((n) => n !== 'abaad_order_ready|ar').sort()); assert.ok(forms().every((c) => c.url.includes(`/${WABA.api}/`)))
    assert.deepEqual([(await mapping('order_ready')).meta_status, (await mapping('order_confirmed')).meta_status], ['APPROVED', 'PENDING']); const n = forms().length; await hour(); assert.equal(forms().length, n)
    await says('abaad_order_confirmed', 'ar', 'APPROVED'); assert.equal((await mapping('order_confirmed')).meta_status, 'APPROVED')
    assert.equal(await mapping('invoice_paid'), null); await says('abaad_invoice_paid', 'en', 'APPROVED'); assert.equal(await mapping('invoice_paid'), null, 'the language of the shop first'); await says('abaad_invoice_paid', 'ar', 'APPROVED'); assert.equal((await mapping('invoice_paid')).meta_status, 'APPROVED')
    assert.equal(sent().length, 0); assert.ok(data.length > 1)
  })
  test('refused, paused or disabled at Meta is there: not asked for again; nor is a text of her own changed', async () => {
    account(...EVENTS.flatMap((e, i) => ['ar', 'en'].map((l) => row('abaad_' + e, l, ['APPROVED', 'REJECTED', 'PAUSED', 'DISABLED'][i % 4])))); await hour(); assert.equal(forms().length, 0)
  })
  test('the line fell in the middle: what left stays, the rest leaves at the next hour', async () => {
    const data = account(); let k = 0; w.outside.rules.unshift({ url: '/message_templates', answer: ({ body }) => (!body?.name ? { json: { data } } : ++k > 3 ? { status: 429, json: { error: { code: 4, message: 'slow' } } } : (data.push(row(body.name, body.language, 'PENDING')), { json: { id: '1', status: 'PENDING', category: 'UTILITY' } })) })
    await hour(); assert.equal(data.length, 3); w.outside.rules.shift(); await hour(); assert.equal(new Set(data.map((t) => t.name + t.language)).size, 14); assert.equal(data.length, 14)
  })
  test('an event turned off in its row, or with a template chosen for it, is left as it is', async () => {
    await w.q("update whatsapp_template_mappings set enabled = false where business_id = 1 and event_type = 'order_ready'"); await w.q("update whatsapp_template_mappings set template_name = 'my_own' where business_id = 1 and event_type = 'order_confirmed'"); account(row('my_own', 'ar')); await hour()
    assert.ok(!names().some((n) => /order_ready|order_confirmed/.test(n))); assert.ok(names().length); assert.deepEqual([(await mapping('order_confirmed')).template_name, (await mapping('order_confirmed')).meta_status], ['my_own', 'APPROVED'])
  })
  test('a shop without the feature, an unreadable account, a second number that sends no notices, the account of Abaad: nothing is asked for', async () => {
    account(); await open(false); await hour(); assert.equal(forms().length, 0); await open()
    falls(); await hour(); assert.equal(forms().length, 0); w.outside.rules.shift()
    await w.q("update whatsapp_connections set waba_id = '9000' where business_id = 1"); await hour(); assert.equal(forms().length, 0); await w.q("update whatsapp_connections set waba_id = '601' where business_id = 1")
    await link('business_app'); await w.q("insert into settings (business_id, key, value) values (1, 'whatsapp_number_notifications', 'api')"); await hour(); assert.ok(forms().length); assert.ok(forms().every((c) => c.url.includes(`/${WABA.api}/`))); await w.q("delete from settings where key = 'whatsapp_number_notifications'")
  })
})

describe('the notice of Meta', () => {
  test('accepted, refused with its reason, paused, disabled, and back: at once, each in its language; the row that sending asks follows', async () => {
    assert.equal(await says('abaad_order_ready', 'ar', 'APPROVED'), 200); assert.equal((await mapping('order_ready')).meta_status, 'APPROVED')
    await says('abaad_order_ready', 'en', 'REJECTED', { reason: 'INVALID_FORMAT', rejection_info: { reason: 'Parameters touch.', recommendation: 'Put words between.' } })
    let v = await view(); assert.deepEqual(lang(v, 'order_ready', 'ar'), ['APPROVED', null, null]); assert.deepEqual(lang(v, 'order_ready', 'en'), ['REJECTED', 'صيغة النص أو المتغيّرات غير مقبولة', 'Parameters touch. Put words between.'])
    assert.ok(v.notices.syncs[0].heard_at); assert.deepEqual([(await mapping('order_ready')).meta_status, JSON.parse((await mapping('order_ready')).langs)], ['APPROVED', ['ar']], 'the English one fell, the Arabic did not')
    for (const [event, state, kept] of [['PAUSED', 'PAUSED', 'PAUSED'], ['REINSTATED', 'APPROVED', 'APPROVED'], ['FLAGGED', 'APPROVED', 'APPROVED'], ['LOCKED', 'APPROVED', 'APPROVED'], ['DISABLED', 'DISABLED', 'DISABLED'], ['DELETED', 'DELETED', 'MISSING']]) { await says('abaad_order_ready', 'ar', event); v = await view(); assert.equal(lang(v, 'order_ready', 'ar')[0], state, event); assert.equal((await mapping('order_ready')).meta_status, kept, event) }
    assert.equal(forms().length, 0)
  })
  test('the template of an automation: refused with the words of Meta; locked is not refused, and it still goes', async () => {
    const f = await published({}), name = f.templates.ar.name; await says(name, 'ar', 'LOCKED'); await fromSite(await customer()); await sweep(); assert.equal(sent().length, 1)
    await says(name, 'ar', 'REJECTED', { reason: 'ABUSIVE_CONTENT' }); assert.deepEqual([(await view()).flows[0].templates.ar.status, (await view()).flows[0].templates.ar.reason], ['REJECTED', 'في النص ما يخالف سياسات واتساب'])
  })
  test('an old notice sent again after a newer one does not turn the state back; a reading that follows settles it', async () => {
    const now = Math.floor(Date.now() / 1000); await says('abaad_order_ready', 'ar', 'APPROVED', {}, { time: now }); await says('abaad_order_ready', 'ar', 'PENDING', {}, { time: now - 600 })
    assert.equal(lang(await view(), 'order_ready', 'ar')[0], 'APPROVED'); assert.equal((await mapping('order_ready')).meta_status, 'APPROVED')
  })
  test('a template of nobody, an account of nobody, a body with no name: taken and nothing is written', async () => {
    for (const [n, l] of [['hello_world', 'en'], ['', ''], ['abaad_order_ready', '']]) assert.equal(await says(n, l, 'REJECTED'), 200)
    assert.equal(await signed({ id: '999', changes: [{ field: 'message_template_status_update', value: { event: 'REJECTED', message_template_name: 'abaad_order_ready', message_template_language: 'ar' } }] }), 200)
    assert.equal((await w.q("select 1 from settings where key = 'whatsapp_template_states'")).length, 0); assert.equal((await mapping('order_ready')).meta_status, null)
  })
  test('the neighbour’s account is the neighbour’s: neither his notice nor his reading touches this shop, and each sees his own', async () => {
    await link('api', 2); await signed({ id: '6012', time: 1, changes: [{ field: 'message_template_status_update', value: { event: 'REJECTED', reason: 'SCAM', message_template_name: 'abaad_order_ready', message_template_language: 'ar' } }] })
    assert.equal((await mapping('order_ready', 2)).meta_status, 'REJECTED'); assert.equal((await mapping('order_ready', 1)).meta_status, null)
    assert.equal(lang(await view(), 'order_ready', 'ar')[0], null); assert.equal(lang(await view(neighbour), 'order_ready', 'ar')[0], 'REJECTED')
  })
})

test('two numbers on two accounts: the notices belong to the number they go out from; reading the other does not call them gone', async () => {
  await link('business_app'); w.outside.rules.unshift({ url: '/message_templates', answer: ({ url }) => ({ json: { data: url.includes(`/${WABA.api}/`) ? [row('abaad_order_ready', 'ar')] : [] } }) })
  await w.q("insert into settings (business_id, key, value) values (1, 'whatsapp_number_notifications', 'api')"); await hour(); assert.equal((await mapping('order_ready')).meta_status, 'APPROVED'); const two = (await view()).notices
  assert.equal(two.syncs.length, 2); assert.ok(two.syncs.every((s) => s.read_at)); assert.equal(two.events.find((e) => e.key === 'order_ready').languages[0].status, 'APPROVED', 'the page says what sending reads')
  // and the notice of an account the notices do not go out from leaves their row alone
  await says('abaad_order_ready', 'ar', 'REJECTED', {}, { kind: 'business_app' }); assert.equal((await mapping('order_ready')).meta_status, 'APPROVED'); await w.q("delete from settings where key = 'whatsapp_number_notifications'")
})

test('the form that follows a conversation up is of the number the conversation is on: approved on the other account, it stays', async () => {
  await link('business_app'); await w.q("insert into settings (business_id, key, value) values (1, 'whatsapp_number_notifications', 'business_app')"); let up = [row('abaad_inbox_followup', 'ar')]
  w.outside.rules.unshift({ url: '/message_templates', answer: ({ url }) => ({ json: { data: url.includes(`/${WABA.api}/`) ? up : [] } }) })
  const state = async () => (await mapping('inbox_followup'))?.meta_status; await hour(); await hour(); assert.equal(await state(), 'APPROVED'); await owner.post(`${URL_}/sync`, {}); assert.equal(await state(), 'APPROVED')
  up = []; await hour(); await hour(); assert.equal(await state(), 'MISSING', 'gone from both is gone'); await w.q("delete from settings where key = 'whatsapp_number_notifications'")
})
test('the account is at its limit: said so, not «never sent»', async () => { holds(row('abaad_order_ready', 'ar', 'LIMIT_EXCEEDED')); await hour(); assert.equal(lang(await view(), 'order_ready', 'ar')[0], 'LIMIT_EXCEEDED') })

test('Saud’s shop: his four templates by their own names, the English of the first by its own; another shop’s names do not reach him, and nothing of his is written over', async () => {
  await w.q("insert into businesses (id, name, status, whatsapp_enabled, whatsapp_mode, whatsapp_own_allowed, whatsapp_shared_allowed, created_at, updated_at) select 5, 'RIBBON', status, true, 'business_own', true, true, now(), now() from businesses where id = 2 on conflict do nothing"); await link('api', 5)
  await w.q(`insert into whatsapp_template_mappings (scope_type, business_id, event_type, template_name, language_code, enabled, variable_mapping, created_at, updated_at) select 'business', 5, e, 'ribbon_' || e, 'ar', true, '[]', now(), now() from unnest(array['order_received','order_confirmed','order_ready','order_out_for_delivery']) e`)
  const tell = (name, language, event) => signed({ id: '6015', changes: [{ field: 'message_template_status_update', value: { event, reason: 'NONE', message_template_name: name, message_template_language: language } }] }), of = async () => { const m = await mapping('order_received', 5); return [m.template_name, m.meta_status, m.langs && JSON.parse(m.langs)] }
  await tell('ribbon_order_received_en', 'en', 'APPROVED'); assert.deepEqual(await of(), ['ribbon_order_received', null, ['en']], 'the English one says nothing of the Arabic'); await tell('ribbon_order_received', 'ar', 'APPROVED'); assert.deepEqual(await of(), ['ribbon_order_received', 'APPROVED', ['en', 'ar']]); await tell('abaad_order_ready', 'ar', 'REJECTED'); assert.equal((await mapping('order_ready', 5)).meta_status, null)
  const text = (name, language, text) => row(name, language, 'APPROVED', { components: [{ type: 'BODY', text }] }); holds(text('ribbon_order_received', 'ar', 'وصل طلبك'), text('ribbon_order_received_en', 'en', 'We have your order'), text('ribbon_order_ready', 'ar', 'طلبك جاهز')); await hour(); assert.deepEqual((await of()).slice(0, 2), ['ribbon_order_received', 'APPROVED'])
  const { id } = await w.one("select u.id from users u where u.business_id = 2 and u.email like '%admin%' order by u.id limit 1").catch(() => ({})) ?? {}
  await w.q('update users set business_id = 5 where id = $1', [id]); const v = await view(neighbour); await w.q('update users set business_id = 2 where id = $1', [id])
  assert.deepEqual(v.notices.events.slice(0, 4).map((e) => e.key), ['order_received', 'order_confirmed', 'order_ready', 'order_out_for_delivery']); assert.deepEqual(notice(v, 'order_received').languages.map((l) => [l.lang, l.name, l.status, l.body]), [['ar', 'ribbon_order_received', 'APPROVED', 'وصل طلبك'], ['en', 'ribbon_order_received_en', 'APPROVED', 'We have your order']])
  assert.deepEqual(notice(v, 'order_received').variables, []); assert.ok(!forms().some((c) => c.url.includes('/6015/') || /^ribbon/.test(c.body.name)), 'nothing is asked for in his account'); assert.equal((await w.q('select 1 from whatsapp_template_mappings where business_id = 5')).length, 4)
})

describe('what was sent is in the conversation of the customer', () => {
  const chat = (phone) => w.q('select m.body, m.status, m.sender_name, m.wamid, c.id as chat, c.last_inbound_at, c.customer_id from whatsapp_chat_messages m join whatsapp_chats c on c.id = m.chat_id where c.customer_phone = $1 order by m.id', [phone])
  test('one who never wrote: his conversation opens with it, its delivery and reading follow, once, and no reply window opens', async () => {
    await published({}); const who = await customer({ phone: '96891110044' }), o = await fromSite(who); await sweep(); await sweep(); await hour('whatsapp:run-flows', '--templates')
    const [m, ...more] = await chat('96891110044'); assert.equal(more.length, 0); assert.deepEqual([m.body, m.status, m.sender_name, m.last_inbound_at, Number(m.customer_id)], [`أهلًا سارة، طلبك ${o.number} وصلنا.`, 'sent', 'أتمتة · أتمتة', null, Number(who)])
    await status('api', m.wamid, 'delivered'); assert.equal((await chat('96891110044'))[0].status, 'delivered'); await status('api', m.wamid, 'read'); assert.equal((await chat('96891110044'))[0].status, 'read')
    const page = (await owner.get(`/admin/whatsapp-inbox?c=${m.chat}`)).json.props; assert.equal(page.chats.filter((c) => c.phone === '96891110044').length, 1); const seen = page.thread.messages.filter((x) => x.body === m.body); assert.deepEqual(seen.map((x) => [x.kind, x.status]), [['out', 'read']])
    await writes('api', '96891110044', 'شكرا'); assert.equal((await w.q("select 1 from whatsapp_chats where customer_phone = '96891110044'")).length, 1)
  })
  test('a ready notice after it: the conversation rises with the notice, by its time and its words; and one before it does not take its place', async () => {
    await published({}); await fromSite(await customer({ phone: '96891110046' })); await sweep(); const list = async () => (await owner.get('/admin/whatsapp-inbox')).json.props.chats.filter((c) => c.phone === '96891110046')
    const tell = (minutes) => w.q("insert into whatsapp_messages (business_id, whatsapp_connection_id, sender_phone_number_id, source_mode, event_type, direction, recipient_phone, dedupe_key, status, created_at, updated_at) values (1, (select id from whatsapp_connections where business_id = 1 limit 1), $1, 'business_own', 'order_ready', 'outbound', '96891110046', 'n' || $2::text, 'sent', $2::timestamp, $2::timestamp)", [NUMBER.api, at(minutes)])
    await tell(-60); let [c, ...more] = await list(); assert.equal(more.length, 0); assert.match(c.preview, /وصلنا/); await tell(60); [c, ...more] = await list(); assert.equal(more.length, 0); assert.equal(c.at, at(60).slice(0, 16)); assert.match(c.preview, /جاهزية الطلب/); assert.ok(c.id)
  })
  test('sent before conversations opened by it: shown within the hour as it stands now, sent to nobody again', async () => {
    await published({}); await fromSite(await customer({ phone: '96891110045' })); await sweep(); await status('api', (await runs())[0].wamid, 'read'); await w.q('delete from whatsapp_chat_messages'); await w.q('delete from whatsapp_chats'); const n = sent().length
    await hour('whatsapp:run-flows', '--templates'); await hour('whatsapp:run-flows', '--templates'); assert.deepEqual((await chat('96891110045')).map((m) => m.status), ['read']); assert.equal(sent().length, n)
  })
})
test('the money and the stock are as they were', () => w.sound())
