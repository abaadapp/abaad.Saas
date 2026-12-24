// C10 — المنصّة أمام Laravel الحيّ: جرسُ مديرها وموظّفِ مبيعاتها بكلّ مصدر، وأبوابُه الثمانية في المجموعتين، والبحثُ واللغة: ‎node c10/platform.mjs [--only=re] [--shard=1/4] [--verbose]‎
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC } from '../auto/lib.mjs'
import { enter, get, json, patch, post, xhr } from './kit.mjs'
import { run, SID } from './runner.mjs'
import { main, world } from './world.mjs'
const T = "(now() at time zone 'Asia/Muscat')", START = `timestamp '${new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 19).replace('T', ' ')}'`
const ago = (x) => s(`${START} - interval '${x}' - interval '${/minute/.test(x) ? 30 : 1800} seconds'`), ahead = (days) => s(`(${T}::date + ${days})`)
const s = (sql) => ({ sql }), v = (x) => (x === null ? 'null' : x?.sql ? x.sql : typeof x === 'string' ? `'${x.replaceAll("'", "''")}'` : String(x))
const ins = (t, ...rows) => rows.map((r) => { const o = { created_at: s(T), updated_at: s(T), ...r }; return `insert into ${t} (${Object.keys(o).join(', ')}) values (${Object.values(o).map(v).join(', ')})` }).join(';\n')
const { panel, crm } = JSON.parse(readFileSync(resolve(POC, 't12/data/constants.json'), 'utf8'))
/** ملفُّ حالة النسخ: يقرؤه الطرفان من مكانه نفسِه، ويُحذف بعد كلّ حالة */
const STATUS = resolve(POC, 'laravel-ref/storage/app/backup-status.txt'), file = (text) => async () => { mkdirSync(resolve(STATUS, '..'), { recursive: true }); text === null ? rmSync(STATUS, { force: true }) : writeFileSync(STATUS, text) }
const utc = (hours) => new Date(Date.now() - hours * 3600000 - 1800000).toISOString().slice(0, 19).replace('T', ' ')
const DOOR = { super: '/super-admin', psales: '/super-admin/crm' }
const failed = await world(async (ids) => {
  const L = [], uid = (k) => ids.users[`${k}@poc.test`], feed = (who) => json(get(`${DOOR[who]}/notifications/feed`)), history = (who) => json(get(`${DOOR[who]}/notifications/history`))
  const add = (name, who, before, more = {}) => { const { steps = [feed(who)], status = null, ...rest } = more; L.push({ name: `${name} ${who}`, before: [quiet, before, laid].flat(), steps: [file(status), ...enter(who), ...steps, file(null)], ...rest }) }
  const act = (who, what, form = {}) => json({ ...post(`${DOOR[who]}/notifications/${what}`), form: undefined, json: form })
  /** ما لا يظهر إلّا في أوّل ستّة: يُقرأ ثمّ يُخفى ثمّ يُقرأ ما تحته */
  const walk = (who, pages) => Array.from({ length: pages }, () => [{ ...feed(who), keep: 'seen' }, (ctx) => ({ sql: `insert into dismissed_notifications (user_id, notif_key, created_at, updated_at) select ${uid(who)}, k, ${T}, ${T} from unnest($1::text[]) k`, params: [(ctx.seen.json?.items ?? []).map((x) => x.key)] })]).flat()
  const all = (pages) => ({ steps: walk('super', pages), expect: ({ laravel }) => { const n = Math.min(...laravel.replies.map((r) => r.json?.count ?? Infinity)); return n > 6 ? `صفوفٌ لم تُقرأ: ${n}` : null } })
  const seen = (n) => ({ expect: ({ laravel }) => { const c = laravel.replies.at(-1).json?.count; return c === n ? null : `العدد ${c} لا ${n}` } })
  const quiet = "delete from support_reads; delete from support_attachments; delete from support_messages; delete from support_conversations; update subscriptions set ends_at = null; update businesses set registration_source = null; delete from dismissed_notifications"
  // بحثُ Laravel بلا ORDER BY يخرج بترتيب الصفوف على القرص: يُعاد رصفُها برقمها في الجانبين
  const laid = ['users', 'businesses'].map((t) => `cluster ${t} using ${t}_pkey`)
  const en = (who) => `update users set locale = 'en' where id = ${uid(who)}`
  // ───── الدعم ─────
  const chat = (n, o = {}) => ins('support_conversations', { reference: `S-${n}`, business_id: 1 + (n % 2), subject: 'س', category: 'أخرى', status: panel.supportLive[n % panel.supportLive.length], last_message_at: ago(`${n + 1} hours`), ...o })
  const conv = (n) => s(`(select id from support_conversations where reference = 'S-${n}')`), message = (n, o = {}) => ins('support_messages', { conversation_id: conv(n), sender_scope: 'business', body: 'x', is_internal: false, ...o })
  const read = (n, who) => ins('support_reads', { conversation_id: conv(n), user_id: uid(who), last_read_message_id: s(`(select max(id) from support_messages where conversation_id = ${conv(n).sql})`) })
  const chats = [chat(0), message(0), chat(1, { assigned_to: uid('super'), last_message_at: ago('9 hours') }), message(1), chat(2, { assigned_to: uid('psales') }), message(2), chat(3, { status: 'مغلقة' }), message(3), chat(4), message(4, { sender_scope: 'platform' }), chat(5), message(5), read(5, 'super'), chat(6), message(6), read(6, 'super'), message(6), chat(7), message(7), read(7, 'psales'), chat(8, { last_message_at: null }), message(8), chat(9)]
  add('support/who sees which', 'super', chats); add('support/en', 'super', [...chats, en('super')])
  add('support/more than ten', 'super', Array.from({ length: 13 }, (_, i) => [chat(i), message(i)]).flat(), all(4))
  add('support/not for sales', 'psales', chats, seen(0))
  // ───── التسجيل من الموقع ─────
  const shop = (n, o = {}) => ins('businesses', { name: `محلّ ${n}`, owner_name: `صاحبُه ${n}`, status: 'نشط', is_demo: false, registration_source: panel.selfSignup, created_at: ago(`${n} hours`), ...o })
  const shops = [shop(1, { ends_at: '2027-03-09', plan_id: s('(select min(id) from plans)') }), shop(2, { owner_name: null }), shop(3, { owner_name: '0', ends_at: '2027-03-09' }), shop(4, { is_demo: true }), shop(5, { registration_source: null }), shop(180), shop(160, { plan_id: s('(select max(id) from plans)') })]
  add('signup/week', 'super', shops, seen(4)); add('signup/en', 'super', [...shops, en('super')])
  // ───── النسخُ الاحتياطيّ ─────
  const old = utc(50)
  for (const [n, text] of Object.entries({ fresh: `OK db ${utc(3)}\n`, edge: `OK db ${utc(35)}\n`, stale: `OK db ${old}\n`, 'failed after success': `FAIL upload سببٌ خاصّ\nLAST_OK ${old}\n`, 'failed, still fresh': `FAIL upload x\nLAST_OK ${utc(2)}\n`, 'never succeeded': 'FAIL dump\n', unreadable: 'LAST_OK ليس تاريخًا\n', empty: '', 'documents failed': `OK db ${utc(3)}\nDOCS FAIL copy ${old}\n`, 'documents incomplete': `OK db ${utc(3)}\r\nDOCS INCONSISTENT 2 ${old}\r\n`, 'documents good': `OK db ${utc(3)}\nDOCS OK 5 ${old}\n`, 'documents undated': `FAIL dump\nLAST_OK ${old}\nDOCS FAIL copy\n` })) add(`backup/${n}`, 'super', [], { status: text })
  add('backup/en', 'super', [en('super')], { status: `FAIL upload x\nLAST_OK ${old}\nDOCS INCONSISTENT 1 ${old}\n` })
  add('backup/not for sales', 'psales', [], { status: 'FAIL dump\n', ...seen(0) })
  // ───── مستندٌ وُقّع ─────
  const paper = (n, o = {}) => ins('platform_documents', { number: `D-${n}`, title: 'عقد', terms: '[]', client: `{"biz":"شركة ${n}","name":"اسم"}`, token: `t${n}`, status: panel.docSigned, signed_at: ago(`${n} hours`), ...o })
  add('signed/week', 'super', [paper(1), paper(2, { client: '{"name":"اسمُه"}' }), paper(3, { client: '{}' }), paper(4, { status: 'مسودة' }), paper(200), paper(5, { signed_at: null })], seen(3))
  // ───── طلباتُ الموقع ─────
  const HEAD = panel.inquiryShape.split('\n'), body = HEAD.map((l) => l.replace('_%', 'قيمة')).join('\n')
  const lead = (n, o = {}) => ins('crm_leads', { phone: `9689000000${n}`, phone_raw: `9000 000${n}`, name: `عميل ${n}`, business_name: `نشاط ${n}`, source: 'website', status: 'active', stage: crm.stages[n % crm.stages.length], ...o })
  const who = (n) => s(`(select id from crm_leads where phone = '9689000000${n}')`), note = (n, o = {}) => ins('crm_notes', { lead_id: who(n), user_id: null, user_name: panel.inquiryAuthor, body, ...o })
  const task = (n, due, o = {}) => ins('crm_tasks', { lead_id: who(n), title: 'م', due_at: due, status: 'open', priority: 'normal', ...o })
  const opened = (n, u) => ins('crm_website_inquiry_reads', { user_id: uid(u), lead_id: who(n), last_read_note_id: s(`(select max(id) from crm_notes where lead_id = ${who(n).sql})`) })
  const leads = [lead(1, { assigned_to: uid('psales') }), note(1), task(1, '2027-01-03 09:05:00'), task(1, '2027-01-02 09:05:00', { status: 'done' }), lead(2, { name: null }), note(2), lead(3, { name: null, business_name: null }), note(3), lead(4, { name: '0', business_name: '', phone_raw: null }), note(4), lead(5), note(5, { user_name: 'غيره' }), note(5, { user_id: uid('psales') }), note(5, { body: 'قصير' }), lead(6), note(6), opened(6, 'super'), opened(6, 'psales'), lead(7), note(7), opened(7, 'psales'), note(7), lead(8), note(8), opened(8, 'super')]
  for (const u of ['super', 'psales']) { add('inquiry/unread', u, leads, { steps: walk(u, 2) }); add('inquiry/en', u, [...leads, en(u)]); add('inquiry/after the mark', u, [...leads, `update settings set value = (select max(id) from crm_notes where lead_id = ${who(3).sql})::text where business_id is null and key = '${panel.unreadAfterKey}'`]) }
  add('inquiry/assignee removed', 'psales', [lead(1, { assigned_to: uid('sales_a') }), note(1), `update users set deleted_at = ${T} where id = ${uid('sales_a')}`])
  add('inquiry/new one rings again', 'psales', [lead(1), note(1)], { steps: [feed('psales'), act('psales', 'clear'), feed('psales'), { sql: note(1) }, feed('psales')] })
  // ───── أرقامُ واتساب في المتاجر ─────
  const own = "update businesses set whatsapp_enabled = true, whatsapp_own_allowed = true, whatsapp_mode = 'business_own' where id in (1, 2)"
  const line = (o = {}, b = 1) => ins('whatsapp_connections', { owner_type: 'business', business_id: b, provider: 'meta', waba_id: `W${b}`, phone_number_id: `P${b}`, display_phone_number: '+968 9000 0000', access_token: ids.secret, status: 'active', connected_at: ago('3 days'), last_error_at: ago('2 hours'), ...o })
  const row = (state, o = {}, b = 1) => ins('whatsapp_sender_adoptions', { business_id: b, whatsapp_connection_id: s(`(select min(id) from whatsapp_connections where business_id = ${b})`), phone_number_id: `P${b}`, phone: '+968 9000 0000', via: 'manual', state, created_at: ago('5 hours'), ...o })
  const link = (n, o = {}, b = 1) => ins('whatsapp_client_links', { business_id: b, token_hash: `${n}`.padEnd(64, 'h'), expires_at: s(T), connected_at: ago(`${n} days`), connected_phone: '+968 9111 1111', ...o })
  add('number/broken in two shops', 'super', [own, line({ status: 'error' }), line({ status: 'error', last_error_at: null }, 2)], seen(2))
  add('number/platform own line', 'super', [ins('whatsapp_connections', { owner_type: 'platform', business_id: null, provider: 'meta', phone_number_id: 'X', status: 'error', access_token: ids.secret })], seen(0))
  add('number/token spoiled', 'super', [own, line({ access_token: 'not encrypted' })])
  for (const code of ids.codes) add(`number/waits ${code}`, 'super', [own, line({ status: 'inactive' }), row('checking', { code, checks: '{"templates":{"n":2,"total":5,"template":"order_ready","why":"x","status":"OFF"}}' })])
  add('number/adopted', 'super', [own, line(), row('adopted', { adopted_at: ago('2 days') }), row('adopted', { adopted_at: ago('8 days') }), row('adopted', { adopted_at: ago('1 day'), phone: null }, 2), row('closed', { code: 'plan' })])
  add('number/links', 'super', [link(2), link(3, { connected_phone: null }, 2), link(8), link(1, { connected_at: null })], seen(2))
  add('number/en', 'super', [own, line({ status: 'error' }), row('checking', { code: 'plan' }), row('adopted', { adopted_at: ago('2 days') }), link(2), en('super')])
  // ───── اشتراكاتٌ تنتهي ─────
  const until = (b, d) => ins('subscriptions', { business_id: b, ends_at: ahead(d), starts_at: '2026-01-01', status: 'نشط' })
  add('subscription/thirty days', 'super', [until(1, 0), until(2, 30), until(3, 31), until(4, -1), until(5, 7)], seen(3))
  // ───── كلُّه معًا، وأبوابُه ─────
  const every = [...chats, ...shops, paper(1), ...leads, own, line({ status: 'error' }), row('checking', { code: 'plan' }), link(2), until(1, 5)], bad = { status: `FAIL upload x\nLAST_OK ${old}\nDOCS FAIL copy ${old}\n` }
  add('all/in order', 'super', every, { ...bad, ...all(6) })
  const TASK = `backup-stale-${old.slice(0, 16).replace(/\D/g, '')}`
  add('act/news and tasks', 'super', every, { ...bad, steps: [act('super', 'clear'), feed('super'), act('super', 'clear'), act('super', 'dismiss', { key: TASK }), feed('super')] })
  for (const u of ['super', 'psales']) {
    const key = `crm-inquiry-1-1`
    add('act/nothing to follow', u, [], { ...bad, steps: [...['open', 'done', 'reopen'].flatMap((w) => [act(u, w, { key: TASK }), act(u, w, {}), act(u, w, { key: 'x'.repeat(192) })]), act(u, 'snooze', { key: TASK, minutes: 60 }), act(u, 'snooze', { key: TASK, minutes: 61 }), act(u, 'snooze', { key: TASK }), history(u), act(u, 'dismiss', { key }), act(u, 'dismiss', { key }), act(u, 'dismiss'), post(`${DOOR[u]}/notifications/clear`), post(`${DOOR[u]}/notifications/dismiss`, {}), feed(u)] })
    add('act/no token', u, [], { steps: [{ ...act(u, 'clear'), csrf: false }] })
    add('act/old dismissal lapses', u, [lead(1), note(1), lead(2), note(2), ...[[1, 31], [2, 29]].map(([n, d]) => ins('dismissed_notifications', { user_id: uid(u), notif_key: s(`(select 'crm-inquiry-' || lead_id || '-' || id from crm_notes where lead_id = ${who(n).sql})`), created_at: ago(`${d} days`) }))], seen(1))
    // ───── اللغة ─────
    const speak = (locale) => post(`${DOOR[u]}/language`, { locale })
    add('language/change', u, [], { steps: [speak('en'), speak('en'), speak('fr'), speak(''), json(speak('xx')), feed(u), speak('ar'), xhr(speak('en'))] })
    add('language/same again', u, [en(u)], { steps: [{ sql: `update users set updated_at = '2026-01-01' where id = ${uid(u)}` }, speak('en')] })
  }
  add('door/sales at the manager door', 'psales', [], { steps: [get('/super-admin/notifications/feed'), json(get('/super-admin/search?q=ab')), post('/super-admin/language', { locale: 'en' }), post('/super-admin/notifications/clear')] })
  add('door/manager at the sales door', 'super', leads, { steps: [json(get('/super-admin/crm/notifications/feed')), post('/super-admin/crm/language', { locale: 'en' }), json(post('/super-admin/crm/notifications/clear'))] })
  for (const [u, ...before] of [['admin_a'], ['cashier_a', en('cashier_a')], ['admin_c']]) L.push({ name: `door/merchant ${u}`, before, steps: [...enter(u), ...['/super-admin/notifications/feed', '/super-admin/crm/notifications/feed', '/super-admin/search?q=ab'].flatMap((p) => [get(p), xhr(get(p)), json(get(p))]), post('/super-admin/crm/language', { locale: 'en' }), xhr(post('/super-admin/crm/language', { locale: 'en' })), xhr(post('/super-admin/language', { locale: 'en' }))] })
  L.push({ name: 'door/guest', steps: [get('/login'), get('/super-admin/notifications/feed'), json(get('/super-admin/crm/notifications/feed')), post('/super-admin/language', { locale: 'en' }), json(get('/super-admin/search?q=ab')), get('/app')] })
  add('door/sales suspended', 'psales', [], { steps: [{ sql: `update users set status = 'موقوف' where id = ${uid('psales')}` }, json(get('/super-admin/crm/notifications/feed'))] })
  // الجرسُ نفسُه في خصائص صفحات المنصّة (الخطّافُ في t12/panel_props.ts). الصفحاتُ وجلستُها لـT12: يُقارَن ردُّها وحدَه (PROGRESS §7)
  for (const [u, page] of [['super', '/super-admin/dashboard'], ['super', '/super-admin/businesses']]) add(`page/${page}`, u, every, { ...bad, foreign: true, steps: [get(page), xhr(get(page))] })
  add('page/en', 'super', [...every, en('super')], { ...bad, foreign: true, steps: [get('/super-admin/dashboard')] })
  // ───── البحث ─────
  const find = (q) => get('/super-admin/search?q=' + encodeURIComponent(q))
  for (const q of ['متجر', 'مالك', 'POC', 'Admin_A', 'م', '', '%%', '100%', "o'x", '  متجر ', 'لا أحد هنا']) add(`search/${q || 'empty'}`, 'super', [], { steps: [find(q)] })
  add('search/edges', 'super', [shop(1, { owner_name: null }), shop(2, { owner_name: '0' }), `update users set deleted_at = ${T}, name = 'محلّ محذوف' where id = ${uid('sales_a')}`, `update users set name = 'محلّ قائم' where id = ${uid('cashier_a')}`], { steps: [find('محلّ'), get('/super-admin/search'), get('/super-admin/search?q[]=ab')] })
  add('search/en', 'super', [en('super')], { steps: [find('poc')] })
  L.push({ name: 'support session/merchant doors only', steps: [...enter('admin_a'), patch(SID, { impersonator_id: uid('super') }), json(get('/super-admin/notifications/feed')), json(get('/super-admin/search?q=ab'))] })
  return main('platform', L, run)
}, ['seed.php', 'seed-panel.php'])
process.exit(failed ? 1 : 0)
