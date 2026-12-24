// C14 — محادثاتُ المنصّة: دعمُ المتاجر (7 مسارات) ومحادثاتُ المبيعات (6). الصلاحيّةُ أوّلًا: من يقرأ أيَّ محادثةٍ وأيَّ ملفّ. واتساب والمساعدُ بديلٌ محلّيّ.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { POC } from '../../c16/world.mjs'
const S = '/super-admin/conversations', C = '/super-admin/crm/conversations', J = { Accept: 'application/json' }
const at = (h) => `((now() at time zone 'Asia/Muscat')::timestamp(0) - interval '${h}')`, T = "'2026-12-10 09:30:00'"
const q = (v) => (v === null ? 'null' : typeof v === 'number' || typeof v === 'boolean' ? String(v) : /^\(\(now|^\(select/.test(v) ? v : `'${String(v).replaceAll("'", "''")}'`)
const ins = (t, o) => `insert into ${t} (${Object.keys(o).join(', ')}) values (${Object.values(o).map(q).join(', ')})`
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'), PDF = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n')
// ملفّاتُ المرفقات على قرص المرجع، يقرؤها النظامان
const DISK = resolve(POC, 'laravel-ref/storage/app/private/c14-conv')
export const plant = () => { mkdirSync(DISK, { recursive: true }); writeFileSync(resolve(DISK, 'a.png'), PNG); writeFileSync(resolve(DISK, 'b.pdf'), PDF); writeFileSync(resolve(DISK, 'c.bin'), Buffer.from([0, 1, 2, 255])) }
export const uproot = () => rmSync(DISK, { recursive: true, force: true })

const U = (key) => `(select id from users where email = '${key}@poc.test')`
const conv = (id, o = {}) => ins('support_conversations', { id, reference: `SUP-C14-${id}`, business_id: 1, opened_by: U('admin_a'), subject: `موضوع ${id}`, category: 'أخرى', channel: 'in_app', status: 'open', priority: 'normal', last_message_at: `2026-12-${10 + (id % 10)} 10:00:00`, created_at: '2026-12-01 08:00:00', updated_at: '2026-12-01 08:00:00', ...o })
const say = (id, conversation_id, o = {}) => ins('support_messages', { id, conversation_id, sender_id: U('admin_a'), sender_scope: 'business', body: `رسالة ${id}`, is_internal: false, created_at: '2026-12-10 09:30:00', updated_at: '2026-12-10 09:30:00', ...o })
const pin = (t, id, message_id, o = {}) => ins(t, { id, message_id, disk: 'local', path: 'c14-conv/a.png', name: 'صورة.png', mime: 'image/png', size: 70, created_at: '2026-12-10 09:30:00', updated_at: '2026-12-10 09:30:00', ...o })
const lead = (id, o = {}) => ins('crm_leads', { id, phone: `9689${7000000 + id}`, phone_raw: `+968 9${7000000 + id}`, name: `عميل ${id}`, source: 'whatsapp', status: 'active', stage: 'new', first_contact_at: '2026-12-05 08:00:00', last_contact_at: `2026-12-${10 + (id % 10)} 10:00:00`, created_at: '2026-12-05 08:00:00', updated_at: '2026-12-05 08:00:00', ...o })
const msg = (id, lead_id, direction, body, o = {}) => ins('crm_messages', { id, lead_id, direction, body, created_at: '2026-12-10 09:30:00', updated_at: '2026-12-10 09:30:00', ...o })
const OUT = { sender_id: U('super'), sender_scope: 'platform' }
/** رقمُ الدعم (دعمُ أبعاد) ورقمُ المبيعات من بذر C16: يُفتحان */
const lineOn = ["update whatsapp_connections set status = 'active' where purpose = 'crm_sales'"], lineOff = ["update whatsapp_connections set status = 'inactive' where owner_type = 'platform'"]
export const base = [
  conv(8001, { status: 'new' }), say(8101, 8001), say(8102, 8001, { body: 'ملاحظةٌ داخليّة', is_internal: true, ...OUT }), say(8103, 8001, { body: null, sender_id: null, sender_scope: 'system', event: 'assigned', event_meta: '{"to":"س","by":"ص"}', is_internal: true }),
  conv(8002, { business_id: 2, opened_by: U('admin_b'), channel: 'whatsapp', status: 'waiting_abaad', priority: 'urgent', contact_phone: '96891110002', whatsapp_window_at: at('2 hours'), subject: 'سؤالٌ عن الفاتورة', assigned_to: U('super') }), say(8104, 8002, { sender_id: U('admin_b'), external_message_id: 'wamid.C14.1' }), say(8105, 8002, { ...OUT, body: 'أهلًا', delivery: 'sent' }), say(8106, 8002, { ...OUT, body: 'تعذّر', delivery: 'failed', delivery_error: 'سببٌ' }), say(8107, 8002, { ...OUT, body: 'سرّ', is_internal: true }),
  conv(8003, { status: 'resolved', resolved_at: '2026-12-11 08:00:00', channel: 'whatsapp', contact_phone: '96891110003', whatsapp_window_at: at('30 hours') }), say(8108, 8003, { body: 'x'.repeat(120) }),
  conv(8004, { status: 'closed', closed_at: '2026-12-11 08:00:00', business_id: 3, opened_by: null, priority: 'low' }), conv(8005, { status: 'waiting_customer', channel: 'email', priority: 'high', subject: '100% _خصم' }), say(8109, 8005, OUT), conv(8006, { channel: 'whatsapp', contact_phone: null }), say(8110, 8006),
  ...['assigned', 'status', 'priority', 'resolved', 'closed', 'reopened', 'moved_to_crm', 'x'].map((event, i) => say(8120 + i, 8005, { body: null, sender_id: null, sender_scope: 'system', event, event_meta: event === 'assigned' ? '{"to":null}' : '{"from":"open","to":"urgent"}', is_internal: i % 2 === 0 })),
  pin('support_attachments', 8201, 8101), pin('support_attachments', 8202, 8102, { path: 'c14-conv/b.pdf', name: 'ملفٌّ "س"؛ 1.pdf', mime: 'application/pdf' }), pin('support_attachments', 8203, 8104, { path: 'c14-conv/none.png' }), pin('support_attachments', 8204, 8104, { path: 'c14-conv/c.bin', name: 'a%b ج.bin', mime: 'application/octet-stream' }), pin('support_attachments', 8205, 8104, { path: 'c14-conv/a.png', name: 'a/b.png' }),
  lead(8301, { whatsapp_window_at: at('1 hour'), business_name: 'ورد الخوض', wilayat: 'السيب', branches_count: 3, current_system: 'دفتر', stage: 'interested', assigned_to: U('psales') }), msg(8401, 8301, 'in', 'السلام عليكم كم السعر؟', { external_message_id: 'wamid.C14.c1' }), msg(8402, 8301, 'out', 'وعليكم السلام', { sender_name: 'موظّف', delivery: 'sent' }), msg(8403, 8301, 'in', 'عندي ثلاثة فروع وأريد تجربة اليوم'), msg(8404, 8301, 'in', ''), msg(8405, 8301, 'in', 'متى نبدأ؟', { media_type: 'image' }),
  lead(8302, { whatsapp_window_at: at('25 hours'), name: null, phone_raw: null, assigned_to: U('super'), stage: 'trial', next_follow_up_at: '2026-12-20 09:00:00', notes_summary: 'مهتمّ' }), msg(8406, 8302, 'in', 'غالٍ جدًّا، النظام الثاني أرخص'),
  lead(8303, { name: 'Mary_100%', stage: 'lost', status: 'lost' }), msg(8407, 8303, 'out', 'نتابع معك', { delivery: 'failed', delivery_error: 'رُفض' }), lead(8304), lead(8305, { converted_business_id: 2, stage: 'won', status: 'converted', whatsapp_window_at: at('3 hours') }), msg(8408, 8305, 'in', 'شكرًا'), msg(8409, 8305, 'out', 'العفو', { delivery: 'partial' }),
  pin('crm_attachments', 8501, 8405), pin('crm_attachments', 8502, 8401, { path: 'c14-conv/b.pdf', name: 'عرض سعر.pdf', mime: 'application/pdf' }), pin('crm_attachments', 8503, 8406, { path: 'c14-conv/none.pdf' }),
  ...['support_conversations', 'support_messages', 'support_attachments', 'crm_leads', 'crm_messages', 'crm_attachments'].map((t) => `select setval(pg_get_serial_sequence('${t}', 'id'), 9000)`),
]
const setting = (key, value) => [`delete from settings where business_id is null and key = '${key}'`, `insert into settings (business_id, key, value) values (null, '${key}', '${value}')`]
const en = "update users set locale = 'en'"
export const GOOD = [{ url: '/ai', json: { content: [{ type: 'text', text: ' أهلًا، ' }, { type: 'tool_use', id: 'x' }, { type: 'text', text: 'نرتّب لك تجربة. ' }] } }]
const refusal = { url: '/messages', status: 400, json: { error: { message: 'Re-engagement message', code: 131047, type: 'OAuthException' } } }

export default () => {
  const out = [], add = (name, as, steps, x = {}) => { const { before = [], ...more } = x; out.push({ name: `conv ${name}`, as, before: [...base, ...[before].flat()], steps: [steps].flat(), ...more }) }
  const get = (path, x = {}) => ({ method: 'GET', path, from: S, ...x }), post = (path, body = {}, x = {}) => ({ path, body, from: S, ...x }), up = (path, parts) => ({ path, from: S, multipart: parts })
  const file = (name = 'a.png', bytes = PNG, type = 'image/png') => ({ name, bytes, type })
  // ── من يدخل: كلُّ مسارٍ × كلُّ فاعل × صفحةٌ وJSON
  const every = [get(S), get(`${S}?conversation=8001`), post(`${S}/8001/reply`, { body: 'رد' }), post(`${S}/8001/assign`, { user_id: null }), post(`${S}/8001/status`, { status: 'open' }), post(`${S}/8001/priority`, { priority: 'low' }), post(`${S}/8002/to-crm`), get(`${S}/8001/files/8201`), get(`${S}/8001/files/8202`),
    get(C), get(`${C}?lead=8301`), post(`${C}/8301/reply`, { body: 'رد' }), get(`${C}/8301/files/8501`), post(`${C}/start`, { phone: '91234567' }), post(`${C}/8301/suggest`), post(`${C}/8301/feedback`, { verdict: 'up', suggestion: 'س' })]
  for (const who of ['super', 'psales', 'admin_a', 'manager_a', 'cashier_a', null, 'support:admin_a']) every.forEach((step, i) => { const verb = step.path.replace(/^\/super-admin\//, '').replace(/[?/]8\d+/g, '#'); add(`باب ${who ?? 'زائر'} ${i} ${verb}`, who, step, { stub: GOOD, before: lineOn }); add(`باب ${who ?? 'زائر'} ${i} ${verb} JSON`, who, { ...step, headers: J, xhr: false }, { stub: GOOD, before: lineOn }) })
  add('باب بلا رمز CSRF', 'super', [post(`${S}/8001/reply`, { body: 'رد' }, { csrf: false }), post(`${C}/8301/reply`, { body: 'رد' }, { csrf: false })])
  // الموقوفُ تُنهى جلستُه عند Laravel؛ وNode لا يهدمها: يردّ الكتابةَ 409 بلا أثر ويحيل القراءةَ إلى Laravel (T4C)
  const off = "update users set status = 'موقوف' where email = 'psales@poc.test'"
  add('باب موظّفُ المبيعات موقوفٌ يكتب', 'psales', post(`${C}/8301/reply`, { body: 'رد' }), { before: [off, ...lineOn], node: 409 })
  add('باب موظّفُ المبيعات موقوفٌ يقرأ', 'psales', get(`${C}?lead=8301`, { xhr: false }), { before: off, node: 302 })
  add('باب موظّفُ المبيعات والصيانة', 'psales', [get(C, { xhr: false }), { sql: setting('maintenance_mode', '1').join('; ') }, get(C, { xhr: false }), post(`${C}/8301/reply`, { body: 'رد' }, { headers: J, xhr: false })])
  // ── الملفّات: لا يُقرأ إلّا من محادثته
  for (const [n, p] of [['من محادثةٍ أخرى', '8002/files/8201'], ['محادثةٌ لا توجد', '9999/files/8201'], ['ملفٌّ لا يوجد', '8001/files/9999'], ['غاب عن القرص', '8002/files/8203'], ['بلا نوعٍ معروف', '8002/files/8204'], ['اسمٌ فيه شرطة', '8002/files/8205'], ['حروف', '8001/files/x'], ['حروفٌ في المحادثة', 'x/files/8201']]) add(`ملفُّ الدعم ${n}`, 'super', [get(`${S}/${p}`, { xhr: false }), ...(p[0] === 'x' ? [] : [get(`${S}/${p}`, { headers: J, xhr: false })]), get(`${S}/${p}`)]) // مسارٌ لا يطابقه الموجّه: صفحةُ JSON منه لمعالج الأخطاء المشترك
  for (const who of ['super', 'psales']) for (const [n, p] of [['صورة', '8301/files/8501'], ['ملفّ', '8301/files/8502'], ['من عميلٍ آخر', '8302/files/8501'], ['لا يوجد', '8301/files/9999'], ['غاب', '8302/files/8503'], ['حروف', '8301/files/x']]) add(`ملفُّ المبيعات ${n} ${who}`, who, [get(`${C}/${p}`, { xhr: false }), get(`${C}/${p}`, { headers: J, xhr: false })])
  add('ملفُّ الدعم صورةٌ وملفّ', 'super', [get(`${S}/8001/files/8201`, { xhr: false }), get(`${S}/8001/files/8202`, { xhr: false })])
  // ── قراءةُ الدعم
  const list = ['', 'status=unread', ...['new', 'open', 'waiting_customer', 'waiting_abaad', 'resolved', 'closed', 'x', 'all', ''].map((s) => `status=${s}`), 'assignment=mine', 'assignment=unassigned', 'assignment=x', 'q=C14-8002', 'q=الفاتورة', 'q=%20رسالة%20', 'q=%25', 'q=_', 'q=100%25', 'q=zzz', 'q=0', 'page=2', 'page=99', 'page=x', 'status=open&assignment=unassigned&q=موضوع', 'x[]=1']
  for (const s of list) add(`قائمةُ الدعم ?${s}`, 'super', get(`${S}?${s}`))
  add('قائمةُ الدعم بالإنجليزيّة', 'super', [get(S), get(`${S}?conversation=8002`), get(`${S}?conversation=8005`)], { before: en })
  add('قائمةُ الدعم بصفحتين', 'super', [get(S), get(`${S}?page=2`), get(`${S}?page=2&status=open`)], { before: Array.from({ length: 20 }, (_, i) => conv(8600 + i, { reference: `R-${i}`, last_message_at: `2026-11-${10 + i} 10:00:00` })) })
  for (const n of [8001, 8002, 8003, 8004, 8005, 8006, 9999, 'x', '8001x', 0, -1]) add(`محادثةُ الدعم ${n}`, 'super', [get(`${S}?conversation=${n}`), get(S)])
  add('محادثةُ الدعم ورقمُها مفصول', 'super', get(`${S}?conversation=8002`), { before: lineOff })
  add('مقروءةٌ ثمّ رسالةٌ جديدة', 'super', [get(`${S}?conversation=8001`), get(`${S}?status=unread`), { sql: say(8190, 8001) }, get(`${S}?status=unread`)])
  // ── ردُّ الدعم
  const R = (n) => `${S}/${n}/reply`
  for (const n of [8001, 8002, 8003, 8004, 8005, 8006]) add(`ردُّ الدعم ${n}`, 'super', post(R(n), { body: ' شكرًا لتواصلك ' }), { must: 'support_messages' })
  for (const n of [8001, 8002]) for (const v of [true, '1', 0]) add(`ردُّ الدعم ${n} داخليّ ${v}`, 'super', post(R(n), { body: 'ملاحظة', internal: v }))
  for (const [n, body] of [['فارغ', {}], ['طويل', { body: 'x'.repeat(5001) }], ['حدُّه', { body: 'س'.repeat(5000) }], ['مصفوفة', { body: ['a'], internal: 'x' }], ['ملفٌّ نصّ', { body: 'a', files: ['x'] }]]) add(`ردُّ الدعم ${n}`, 'super', [post(R(8001), body), post(R(8001), body, { headers: J, xhr: false })], { before: en })
  for (const [n, parts] of [['صورة', { body: 'مرفق', 'files[0]': file() }], ['ثلاثة', { body: 'مرفق', 'files[0]': file(), 'files[1]': file('ب.pdf', PDF, 'application/pdf'), 'files[2]': file('c.png') }], ['أربعة', { body: 'م', ...Object.fromEntries([0, 1, 2, 3].map((i) => [`files[${i}]`, file()])) }], ['نوعٌ مرفوض', { body: 'م', 'files[0]': file('a.txt', Buffer.from('نصّ'), 'text/plain') }], ['نصٌّ باسم صورة', { body: 'م', 'files[0]': file('a.png', Buffer.from('نصّ')) }], ['داخليّ', { body: 'م', internal: '1', 'files[0]': file() }]])
    for (const c of [8001, 8002]) add(`ردُّ الدعم ${c} بمرفق ${n}`, 'super', up(R(c), parts))
  for (const [n, x] of [['Meta ترفض', { stub: [refusal] }], ['الشبكةُ انقطعت', { stub: [{ url: '/messages', down: true }] }], ['الرقمُ مفصول', { before: lineOff }], ['خرج النصُّ ولم يخرج المرفق', { stub: [{ url: '/media', status: 400, json: { error: { message: 'bad', code: 100 } } }], file: true }]]) add(`ردُّ الدعم عبر واتساب ${n}`, 'super', x.file ? up(R(8002), { body: 'مرفق', 'files[0]': file() }) : post(R(8002), { body: 'رد' }), x)
  add('ردّان متتاليان', 'super', [post(R(8001), { body: 'أوّل' }), post(R(8001), { body: 'ثانٍ' }), get(`${S}?conversation=8001`)])
  add('ردٌّ على ما لا يوجد', 'super', [post(R(9999), { body: 'x' }), post(R('x'), { body: 'x' }, { xhr: false })])
  // ── التعيينُ والحالُ والأولويّة
  const other = "insert into users (id, name, email, password, role, status, created_at, updated_at) values (8900, 'مديرٌ ثانٍ', 'super2@poc.test', 'x', 'super_admin', 'نشط', now(), now())"
  for (const n of [8001, 8002]) for (const [k, v] of [['لمديرٍ ثانٍ', 8900], ['نصًّا', '8900'], ['لموظّف مبيعات', '«psales»'], ['لتاجر', '«admin_a»'], ['يُرفع', null], ['فارغ', ''], ['لا يوجد', 99999], ['حروف', 'x'], ['صفر', 0]]) add(`تعيين ${n} ${k}`, 'super', post(`${S}/${n}/assign`, { user_id: v }, { fill: { '«psales»': "select id v from users where email = 'psales@poc.test'", '«admin_a»': "select id v from users where email = 'admin_a@poc.test'" } }), { before: other })
  add('تعيينٌ بلا حقل', 'super', post(`${S}/8001/assign`, {}), { known: 'Laravel 500: الحقلُ غائب ففهرسُ $data[user_id] غيرُ معرَّف؛ والمولَّدُ يقرؤه null فيرفع التعيين. الشاشةُ ترسله دائمًا (LARAVEL-DIFFERENCES ج١٤-٩)' })
  for (const n of [8001, 8003, 8004]) for (const st of ['new', 'open', 'waiting_customer', 'waiting_abaad', 'resolved', 'closed']) add(`حال ${n} ${st}`, 'super', post(`${S}/${n}/status`, { status: st }))
  for (const p of ['low', 'normal', 'high', 'urgent']) add(`أولويّة ${p}`, 'super', post(`${S}/8001/priority`, { priority: p }))
  add('حالٌ وأولويّةٌ بخطأ', 'super', ['status', 'priority'].flatMap((k) => [post(`${S}/8001/${k}`, {}, { headers: J, xhr: false }), post(`${S}/8001/${k}`, { [k]: 'x' }), post(`${S}/8001/${k}`, { [k]: ['open'] }), post(`${S}/9999/${k}`, { [k]: 'open' })]), { before: en })
  // ── النقلُ إلى المبيعات
  const M = (n) => post(`${S}/${n}/to-crm`)
  for (const n of [8001, 8002, 8003, 8006, 9999]) add(`نقل ${n}`, 'super', M(n))
  add('نقلٌ مرّتين', 'super', [M(8002), M(8002)], { must: 'crm_messages' })
  add('نقلٌ إلى عميلٍ قائم ورسالتُه عندنا', 'super', M(8002), { before: [lead(8310, { phone: '96891110002' }), msg(8490, 8310, 'in', 'سبقت', { external_message_id: 'wamid.C14.1' })] })
  add('نقلٌ بلا نافذة', 'super', M(8002), { before: 'update support_conversations set whatsapp_window_at = null where id = 8002' })
  add('نقلٌ برقمٍ فاسد', 'super', M(8002), { before: "update support_conversations set contact_phone = '12' where id = 8002" })
  add('نقلٌ بلا رسائل', 'super', M(8002), { before: ['delete from support_attachments where message_id in (select id from support_messages where conversation_id = 8002)', 'delete from support_messages where conversation_id = 8002'] })
  // ── قراءةُ المبيعات
  for (const s of ['', ...['new', 'interested', 'trial', 'lost', 'won', 'x'].map((x) => `stage=${x}`), ...['mine', 'unassigned', 'window', 'x'].map((x) => `assignment=${x}`), 'q=ورد', 'q=MARY', 'q=%25', 'q=_', 'q=97008301', 'q=%2B968 97008301', 'q=٩٧٠٠٨٣٠١', 'q=9700-8301', 'q=%2B968-9700-8301', 'q=zzz', 'page=2', 'per_page=1']) for (const who of s === '' || s.startsWith('assignment') ? ['super', 'psales'] : ['super']) add(`قائمةُ المبيعات ?${s} ${who}`, who, get(`${C}?${s}`))
  for (const n of [8301, 8302, 8303, 8304, 8305, 9999, 'x']) for (const who of ['super', 'psales']) add(`محادثةُ المبيعات ${n} ${who}`, who, [get(`${C}?lead=${n}`), get(C)], { before: lineOn })
  add('المبيعاتُ بالإنجليزيّة', 'super', [8301, 8302, 8305].map((n) => get(`${C}?lead=${n}`)), { before: [...lineOn, en] })
  for (const [n, sql] of [['رقمُها مفصول', []], ['من رقم الإشعارات', setting('crm_whatsapp_shared', '1')], ['المساعدُ مطفأ', setting('crm_ai_mode', 'disabled')], ['وضعٌ مجهول', setting('crm_ai_mode', 'zz')]]) for (const who of ['super', 'psales']) add(`محادثةُ المبيعات و${n} ${who}`, who, get(`${C}?lead=8301`), { before: sql })
  const signals = ['كم سعر الباقة؟', 'السعر غالي', 'أريد تجربة مجانية', 'أبغى أشترك اليوم', 'عندي فرعين', 'نستخدم نظام ثاني', 'ما فهمت كيف يشتغل', 'مشكلة في الدعم', 'أريد أكلم إنسان', 'مو مهتم', 'اتصلوا بي بكرة', 'hello how much?', 'I want a demo', 'too expensive', 'واتساب ومتجر إلكتروني', '👍', '']
  signals.forEach((s, i) => add(`إشاراتُ العميل ${i}`, 'super', get(`${C}?lead=8304`), { before: [msg(8460, 8304, 'in', s), ...(i % 3 ? [] : [msg(8461, 8304, 'out', 'رددنا'), `update crm_leads set stage = 'quotation', branches_count = 2, business_name = 'متجر' where id = 8304`])] }))
  // كلُّ بابٍ في معجم الإشارات بعبارةٍ منه، ثمّ كلُّها معًا بلغتين؛ وأوّلُ اقتباسٍ هو الباقي
  const words = { السعر: 'بكم الباقة', تجربة: 'أبي أجرب النظام', اشتراك: 'كيف أشترك', موعد: 'نلتقي بكرة', غالٍ: 'والله غالي', منافس: 'عندي نظام من قبل', ناقصة: 'ما يدعم الفروع', صعب: 'صعب على الموظفين', نقل: 'كيف أنقل الأصناف', لاحقًا: 'مشغول الحين', شريك: 'أستشير زوجتي', إنسان: 'أبي أكلم أحد', إنجليزيّة: 'HOW MUCH is it? too much, not now' }
  Object.entries(words).forEach(([k, v]) => add(`معجمُ الإشارات ${k}`, 'super', get(`${C}?lead=8304`), { before: msg(8460, 8304, 'in', v) }))
  const all = [...Object.values(words), 'شكوى: بكم؟ وغالي وصعب'].map((v, i) => msg(8460 + i, 8304, 'in', v))
  add('معجمُ الإشارات كلُّه', 'super', get(`${C}?lead=8304`), { before: all }); add('معجمُ الإشارات كلُّه بالإنجليزيّة', 'super', get(`${C}?lead=8304`), { before: [...all, en] })
  // ── ردُّ المبيعات
  const W = (n) => `${C}/${n}/reply`
  for (const who of ['super', 'psales']) {
    for (const n of [8301, 8302, 8303, 8304, 8305, 9999]) add(`ردُّ المبيعات ${n} ${who}`, who, post(W(n), { body: ' أهلًا بك ' }), { before: lineOn })
    for (const [n, x] of [['بلا رقم', {}], ['من رقم الإشعارات', { before: setting('crm_whatsapp_shared', '1') }], ['Meta ترفض', { before: lineOn, stub: [refusal] }], ['الشبكةُ انقطعت', { before: lineOn, stub: [{ url: '/messages', down: true }] }]]) add(`ردُّ المبيعات ${n} ${who}`, who, post(W(8301), { body: 'رد' }), x)
    for (const [n, body] of [['فارغ', {}], ['طويل', { body: 'x'.repeat(4001) }], ['من المساعد', { body: 'رد', ai_model: 'anthropic:x', ai_edited: true }], ['عُدّل', { body: 'رد', ai_edited: false }], ['نموذجٌ فارغ', { body: 'رد', ai_model: '' }], ['نموذجٌ طويل', { body: 'رد', ai_model: 'x'.repeat(61), ai_edited: 'x' }], ['ملفٌّ نصّ', { body: 'رد', files: ['x'] }]]) add(`ردُّ المبيعات ${n} ${who}`, who, [post(W(8301), body), post(W(8301), body, { headers: J, xhr: false })], { before: lineOn })
    add(`ردُّ المبيعات بمرفق ${who}`, who, up(W(8301), { body: 'مرفق', 'files[0]': file(), 'files[1]': file('ع.pdf', PDF, 'application/pdf') }), { before: lineOn })
  }
  add('ردُّ المبيعات ولم يخرج المرفق', 'super', up(W(8301), { body: 'مرفق', 'files[0]': file() }), { before: lineOn, stub: [{ url: '/media', status: 400, json: { error: { message: 'bad', code: 100 } } }] })
  // ── البدءُ والمساعدُ والحكم
  for (const [n, body] of [['جديد', { phone: '91234567', name: ' سالم ' }], ['بلا اسم', { phone: '+968 9123-4567' }], ['قائم', { phone: '97008301', name: 'آخر' }], ['عربيّةُ الأرقام', { phone: '٩١٢٣٤٥٦٧' }], ['فاسد', { phone: '12' }], ['فارغ', {}], ['طويل', { phone: '9'.repeat(41), name: 'x'.repeat(151) }], ['خليجيّ', { phone: '971501234567' }]]) add(`بدء ${n}`, 'super', [post(`${C}/start`, body), post(`${C}/start`, body, { headers: J, xhr: false })])
  const A = (n, body = {}, x) => post(`${C}/${n}/suggest`, body, x), ai = (rule) => ({ before: lineOn, stub: [{ url: '/ai', ...rule }] })
  add('اقتراح', 'super', [A(8301), get(`${C}?lead=8301`)], { before: lineOn, stub: GOOD }); add('اقتراحٌ بتوجيه', 'super', A(8301, { steer: ' اذكر التجربة ' }), { before: lineOn, stub: GOOD }); add('اقتراحٌ لصاحب متجر', 'super', A(8305), { before: lineOn, stub: GOOD })
  for (const [n, x] of [['المزوّدُ يردّ خطأ', ai({ status: 529, json: {} })], ['بلا نصّ', ai({ json: { content: [{ type: 'text', text: '  ' }] } })], ['بلا محتوى', ai({ json: {} })], ['انقطع', ai({ down: true })], ['مطفأ', { before: [...lineOn, ...setting('crm_ai_mode', 'disabled')] }], ['بلا رقم', {}]]) add(`اقتراحٌ و${n}`, 'super', A(8301), x)
  add('اقتراحٌ والنافذةُ مغلقة', 'super', [A(8302), A(8303), A(9999)], { before: lineOn }); add('اقتراحٌ ولم يكتب العميل', 'super', A(8304), { before: [...lineOn, msg(8470, 8304, 'out', 'نحن'), `update crm_leads set whatsapp_window_at = ${at('1 hour')} where id = 8304`], stub: GOOD })
  add('اقتراحٌ بتوجيهٍ طويل', 'super', [A(8301, { steer: 'x'.repeat(301) }), A(8301, { steer: ['x'] }, { headers: J, xhr: false })], { before: lineOn })
  add('اقتراحٌ من عشرين رسالة', 'super', A(8301), { before: [...lineOn, ...Array.from({ length: 24 }, (_, i) => msg(8700 + i, 8301, i % 5 < 2 ? 'out' : 'in', `${'م'.repeat(i === 20 ? 2100 : 3)} ${i}`))], stub: GOOD })
  add('اقتراحٌ وآخرُ ما كُتب منّا', 'super', A(8301), { before: [...lineOn, msg(8700, 8301, 'out', 'أ'), msg(8701, 8301, 'out', 'ب')], stub: GOOD })
  const F = (body, x) => post(`${C}/8301/feedback`, body, x)
  for (const [n, body] of [['موافقة', { verdict: 'up', suggestion: 'نصّ', model: 'anthropic:x' }], ['اعتراض', { verdict: 'down', reason: 'too_long', suggestion: 'نصّ' }], ['فارغ', {}], ['خطأ', { verdict: 'x', reason: 'x', suggestion: 'x'.repeat(8001), model: 'x'.repeat(61) }]]) add(`حكم ${n}`, 'super', [F(body), F(body, { headers: J, xhr: false })])
  add('حكمٌ على ما لا يوجد', 'super', post(`${C}/9999/feedback`, { verdict: 'up', suggestion: 'x' }))
  // ── معًا
  const pair = (step) => ({ parallel: [step, step] })
  add('معًا: ردّان على محادثة', 'super', pair(post(R(8001), { body: 'رد' })), { anyOrder: true }); add('معًا: بدءان برقمٍ واحد', 'super', pair(post(`${C}/start`, { phone: '91234567' })), { anyOrder: true }); add('معًا: ردّا مبيعات', 'super', pair(post(W(8301), { body: 'رد' })), { anyOrder: true, before: lineOn })
  return out
}
