// C10 — صفحاتُ اللوحة وأزرارُها أمام Laravel الحيّ، بجلساتٍ حقيقيّة: ‎node c10/panel.mjs [--only=re] [--verbose]‎
import { PASSWORD, run, SID, supportFingerprint } from './runner.mjs'
import { main, world } from './world.mjs'
export const login = (who) => ({ method: 'POST', path: '/login', form: { email: `${who}@poc.test`, password: PASSWORD }, on: 'laravel' })
export const enter = (who) => [{ path: '/login', on: 'laravel' }, login(who)]
const post = (path, form = {}, more = {}) => ({ method: 'POST', path, form, referer: '/admin/dashboard', ...more }), get = (path, more) => ({ path, ...more }), xhr = (s) => ({ ...s, xhr: true }), json = (s) => ({ ...s, headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest', ...s.headers } })
const ROLES = ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'manual_a', 'manualempty_a', 'super', 'psales', 'admin_b', 'admin_c', 'admin_e']
const failed = await world(async (ids) => {
  const L = [], add = (name, steps, more = {}) => L.push({ name, steps, ...more }), uid = (k) => ids.users[`${k}@poc.test`], [a, b, c, d] = ids.conv
  // كلُّ دورٍ على كلّ باب: الفتحُ والمنعُ سواء
  const READS = ['/admin/setup', '/admin/help', `/admin/help/${a}`, '/admin/search?q=زبون', '/admin/live/stamp', '/admin/currency/usd/switch']
  for (const who of ROLES) add(`roles/${who}`, [...enter(who), ...READS.map((p) => get(p)), xhr(get('/admin/setup')), post('/admin/setup/confirm'), post('/admin/goals', { monthly_target: '1,200.5' }), post('/admin/dashboard/phone-review/dismiss'), post('/admin/help', { subject: 'سؤال', category: 'المالية', body: 'نصّ' }), json(get('/admin/help'))])
  add('roles/guest', [...READS.map((p) => get(p)), json(get('/admin/help')), xhr(get('/admin/setup')), post('/admin/goals', {}, { csrf: false })])
  add('roles/guest writes', [get('/login'), post('/admin/goals', { monthly_target: 5 }), json(post('/admin/goals', { monthly_target: 5 })), xhr({ method: 'PUT', path: '/admin/goals', json: {} })].slice(0, 3))
  add('roles/suspended while in', [...enter('sales_a'), { sql: `update users set status = 'موقوف', remember_token = repeat('k', 60) where id = ${uid('sales_a')}` }, get('/admin/help'), get('/login')])
  add('roles/suspended json', [...enter('sales_a'), { sql: `update users set status = 'موقوف' where id = ${uid('sales_a')}` }, json(get('/admin/help')), get('/login')])
  add('roles/deleted while in', [...enter('sales_a'), { sql: `update users set deleted_at = now() where id = ${uid('sales_a')}` }, get('/admin/help')])
  add('roles/shop disabled while in', [...enter('admin_a'), { sql: "update businesses set status = 'معطل' where id = 1" }, get('/admin/help'), get('/login')])
  add('roles/shop awaiting payment', [...enter('admin_a'), { sql: "update businesses set status = 'بانتظار السداد' where id = 1" }, get('/admin/help'), get('/login')])
  add('roles/expired', [...enter('admin_c'), get('/admin/help'), json(get('/admin/help'))])
  add('roles/maintenance', [...enter('admin_a'), get('/admin/help'), json(get('/admin/help')), get('/subscription-expired')], { before: "insert into settings (business_id, key, value) values (null, 'maintenance_mode', '1')" })
  add('roles/maintenance super', [...enter('super'), get('/admin/help')], { before: "insert into settings (business_id, key, value) values (null, 'maintenance_mode', '1')" })
  add('roles/remember cookie only', [{ path: '/login', on: 'laravel' }, { ...login('admin_a'), form: { email: 'admin_a@poc.test', password: PASSWORD, remember: '1' } }, { cookies: { [SID]: null } }, get('/admin/help'), get('/admin/help')])
  // جلسةُ الدعم
  const support = async ({ client }) => ({ sql: `update sessions set payload = encode(convert_to((convert_from(decode(payload, 'base64'), 'UTF8')::jsonb || $2::jsonb)::text, 'UTF8'), 'base64') where id = $1`, params: [client.open(SID), JSON.stringify({ impersonator_id: uid('super'), impersonator_fp: supportFingerprint(uid('super'), 'k'.repeat(60)) })] })
  const token = { before: `update users set remember_token = repeat('k', 60) where id = ${uid('super')}` }
  add('support/reads and writes', [...enter('admin_a'), support, get('/admin/help'), post('/admin/goals', { monthly_target: 7 }), post('/admin/goals', { monthly_target: 'x' }), json(post('/admin/goals', { monthly_target: 7 }))], token)
  add('support/view only', [...enter('admin_a'), support, { sql: "update businesses set status = 'معطل' where id = 1" }, get('/admin/setup'), post('/admin/goals', { monthly_target: 7 }), json(post('/admin/goals', { monthly_target: 7 }))], token)
  add('support/admin suspended', [...enter('admin_a'), support, { sql: `update users set status = 'موقوف' where id = ${uid('super')}` }, get('/admin/setup'), get('/login')], token)
  add('support/denied section', [...enter('cashier_a'), support, get('/admin/setup'), post('/admin/goals', { monthly_target: 7 })], token)
  // التهيئة
  for (const [n, sql] of [['placeholder', "update businesses set name = 'متجري', phone = null, address = '', logo = null where id = 1"], ['confirmed before', "update businesses set name = 'متجري', identity_confirmed_at = now() where id = 1"], ['full', "update businesses set name = ' متجر الورد ', phone = '9', address = 'مسقط', logo = 'logos/a.png' where id = 1; insert into settings (business_id, key, value) values (1, 'vat_number', 'OM1')"], ['vat off', "delete from settings where business_id = 1 and key = 'vat_enabled'; insert into settings (business_id, key, value) values (1, 'vat_enabled', '0')"], ['vat by age', "delete from settings where business_id = 1 and key = 'vat_enabled'; update businesses set created_at = '2026-10-24 23:59:59', logo = 'https://x.test/a.png' where id = 1"], ['vat by age new', "delete from settings where business_id = 1 and key = 'vat_enabled'; update businesses set created_at = '2026-10-25 00:00:00' where id = 1"]])
    add(`setup/${n}`, [...enter('admin_a'), get('/admin/setup'), post('/admin/setup/confirm'), get('/admin/setup')], { before: sql })
  add('setup/en', [...enter('admin_a'), get('/admin/setup'), post('/admin/setup/confirm')], { before: `update users set locale = 'en' where id = ${uid('admin_a')}; update businesses set name = 'My store' where id = 1` })
  // الهدف والعملة
  for (const v of ['500', '٧٥٠٫٢٥', '1,234.5678', '0', '-1', 'abc', '', '1e3', '12.340']) add(`goals/${v || 'empty'}`, [...enter('admin_a'), post('/admin/goals', { monthly_target: v })])
  add('goals/json number + same again', [...enter('admin_a'), xhr({ method: 'POST', path: '/admin/goals', json: { monthly_target: 12.5 }, referer: '/admin/dashboard' }), xhr({ method: 'POST', path: '/admin/goals', json: { monthly_target: 12.5 }, referer: '/admin/dashboard' })])
  const usd = "insert into currencies (business_id, code, name, symbol, rate, is_base, active) values (1, 'USD', 'دولار', '$', 2.6, false, true), (1, 'AED', 'درهم', null, 9.5, false, false)"
  add('currency/switch then money', [...enter('admin_a'), get('/admin/currency/usd/switch', { referer: '/admin/setup' }), post('/admin/goals', { monthly_target: 10 }), get('/admin/currency/base/switch'), post('/admin/goals', { monthly_target: 10 })], { before: usd })
  add('currency/inactive', [...enter('admin_a'), get('/admin/currency/aed/switch', { referer: null }), post('/admin/goals', { monthly_target: 10 })], { before: usd })
  add('phone review', [...enter('admin_a'), post('/admin/dashboard/phone-review/dismiss')])
  add('live/stamps', [...enter('admin_a'), get('/admin/live/stamp'), post('/admin/goals', { monthly_target: 3 }), get('/admin/live/stamp')])
  add('live/throttle 240', [...enter('admin_a'), async ({ q }) => ({ sql: `insert into cache (key, value, expiration) select $1 || k, v, extract(epoch from now())::int + 60 from (values (encode(sha1x.h, 'hex'), 'i:239;'), (encode(sha1x.h, 'hex') || ':timer', 'i:' || extract(epoch from now() + interval '60 seconds')::int || ';')) x(k, v)`.replaceAll("encode(sha1x.h, 'hex')", `'${(await import('node:crypto')).createHash('sha1').update(String(uid('admin_a'))).digest('hex')}'`), params: [ids.prefix] }), json(get('/admin/live/stamp')), json(get('/admin/live/stamp')), get('/admin/live/stamp')])
  // الأرشيف
  const ask = (type, period, more) => post('/admin/archives', { type, period }, { referer: '/admin/settings?section=backup', ...more })
  for (const [t, p] of [['monthly', '2026-11-15'], ['monthly', '2026-10-02'], ['monthly', '2026-05-31'], ['monthly', '2026-04-01'], ['monthly', '2099-01-01'], ['weekly', '2026-12-16'], ['weekly', '2026-12-13'], ['weekly', '2025-12-31'], ['weekly', '2026-09-30'], ['weekly', '2099-01-01'], ['daily', '2026-13-01'], ['', '']]) add(`archives/ask ${t} ${p}`, [...enter('admin_a'), ask(t, p)])
  add('archives/ask en twice', [...enter('admin_a'), ask('weekly', '2026-08-03'), ask('weekly', '2026-08-09')], { before: `update users set locale = 'en' where id = ${uid('admin_a')}` })
  for (const [n, sql] of [['manual off', "('archive_manual_enabled', '0')"], ['off', "('archive_enabled', 'no')"], ['weekly off', "('archive_weekly_enabled', '0')"]]) add(`archives/${n}`, [...enter('admin_a'), ask('weekly', '2026-08-03'), ask('monthly', '2026-02-03')], { before: `insert into settings (key, value) values ${sql}` })
  add('archives/ask not allowed', [...enter('sales_a'), ask('monthly', '2026-02-03'), get(`/admin/archives/${ids.arch[0]}/download`)])
  add('archives/throttle shared with the live stamp', [...enter('admin_a'), ...Array(10).fill(json(get('/admin/live/stamp'))), ask('monthly', '2026-02-03'), json(ask('monthly', '2026-02-03'))])
  for (const [i, id] of ids.arch.entries()) add(`archives/download ${i}`, [...enter('admin_a'), get(`/admin/archives/${id}/download`)])
  add('archives/download guard', [...enter('admin_a'), get(`/admin/archives/${ids.arch[0]}/download?expected_business_id=1`), get(`/admin/archives/${ids.arch[0]}/download?expected_business_id=2`), json(get(`/admin/archives/${ids.arch[0]}/download?expected_business_id=x`))])
  add('archives/download guard en', [...enter('admin_a'), get(`/admin/archives/${ids.arch[0]}/download?expected_business_id=0`)], { before: `update users set locale = 'en' where id = ${uid('admin_a')}` })
  add('archives/download other shop', [...enter('admin_b'), get(`/admin/archives/${ids.arch[0]}/download`)])
  add('archives/wages withheld', [...enter('manual_a'), get(`/admin/archives/${ids.arch[1]}/download`), get(`/admin/archives/${ids.arch[0]}/download`), get(`/admin/archives/${ids.arch[2]}/download`)], { before: `update users set permissions = '["settings","business.export"]', permissions_known = '2027-01' where id = ${uid('manual_a')}` })
  // البحث
  for (const q of ['زبون', 'ز', '100%', '%%', '9111', 'منتج', 'a', '', '0001', '-', "o'x", ' زبون  ']) add(`search/${q || 'empty'}`, [...enter('admin_a'), get('/admin/search?q=' + encodeURIComponent(q))])
  for (const who of ['cashier_a', 'inventory_a', 'accountant_a', 'admin_b']) add(`search/by ${who}`, [...enter(who), ...['زبون', '00', '1'.repeat(2), '20', 'a1'].map((q) => get('/admin/search?q=' + encodeURIComponent(q)))])
  add('roles/guest put xhr', [get('/login'), xhr({ method: 'PUT', path: '/profile', json: { name: 'x' } }), get('/login')])
  add('search/held orders and documents', [...enter('accountant_a'), get('/admin/search?q=C10-77'), get('/admin/search?q=77')], { before: `insert into orders (business_id, number, customer_name, total, subtotal, status, is_held, ordered_at, created_at, updated_at) values (1, 'C10-77', null, 1, 1, 'مكتمل', false, now(), now(), now()), (1, 'C10-771', 'معلّق', 1, 1, 'مكتمل', true, now(), now(), now()); insert into expenses (business_id, reference, amount, category, spent_at, payroll_key, created_at, updated_at) values (1, 'EXP-77', 1, 'أخرى', now(), null, now(), now()), (1, 'PAY-77', 1, 'رواتب', now(), 'pay:77', now(), now())` })
  add('search/payroll hidden', [...enter('manual_a'), get('/admin/search?q=77')], { before: `update users set permissions = '["expenses","dashboard"]' where id = ${uid('manual_a')}; insert into expenses (business_id, reference, amount, category, spent_at, payroll_key, created_at, updated_at) values (1, 'EXP-77', 1, 'أخرى', now(), null, now(), now()), (1, 'PAY-77', 1, 'رواتب', now(), 'pay:77', now(), now())` })
  add('search/en array', [...enter('admin_a'), get('/admin/search?q=pro'), get('/admin/search')], { before: `update users set locale = 'en' where id = ${uid('admin_a')}` })
  // المساعدة
  add('help/pages', [...enter('admin_a'), get('/admin/help?page=2&topic=services&z=1'), xhr(get('/admin/help?page=9')), get('/admin/help?page=abc')])
  add('help/en', [...enter('admin_a'), get('/admin/help'), get(`/admin/help/${a}`), get(`/admin/help/${b}`), get(`/admin/help/${c}`)], { before: `update users set locale = 'en' where id = ${uid('admin_a')}` })
  add('help/show marks read once', [...enter('admin_a'), get(`/admin/help/${a}`), get(`/admin/help/${a}`), get('/admin/help')])
  add('help/not mine', [...enter('sales_a'), get(`/admin/help/${a}`), get(`/admin/help/${d}`), get(`/admin/help/${ids.foreign}`), json(get('/admin/help/999999')), post(`/admin/help/${a}/reply`, { body: 'x' })])
  add('help/other shop', [...enter('admin_b'), get(`/admin/help/${a}`), get(`/admin/help/${ids.foreign}`), get(`/admin/help/${a}/files/${ids.files[0]}`)])
  for (const [i, f] of ids.files.entries()) add(`help/file ${i}`, [...enter('admin_a'), get(`/admin/help/${a}/files/${f}`)])
  add('help/file wrong thread', [...enter('admin_a'), get(`/admin/help/${b}/files/${ids.files[0]}`), json(get(`/admin/help/${b}/files/${ids.files[0]}`)), json(get(`/admin/help/99999/files/${ids.files[0]}`))])
  add('help/store', [...enter('admin_a'), post('/admin/help', { subject: 'طلب', category: 'المالية', body: ' سطر\nثانٍ ' }), post('/admin/help', { subject: '', category: 'غيرها', body: '' }), get('/admin/help')])
  add('help/first of the year', [...enter('admin_b'), post('/admin/help', { subject: 'طلب', category: 'أخرى', body: 'x' })], { before: 'delete from support_reads; delete from support_attachments; delete from support_messages; delete from support_conversations' })
  for (const [n, id] of [['new', a], ['resolved', b], ['closed', c]]) add(`help/reply ${n}`, [...enter('admin_a'), post(`/admin/help/${id}/reply`, { body: 'شكرًا' }, { referer: `/admin/help/${id}` }), post(`/admin/help/${id}/reply`, { body: '' })])
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
  const files = (list) => ({ multipart: [['subject', 'بملفّات'], ['category', 'أخرى'], ['body', 'مرفقات'], ...list.map((f) => ['files[]', f])] })
  add('help/store with files', [...enter('admin_a'), { method: 'POST', path: '/admin/help', referer: '/admin/help', ...files([{ name: 'صورة.png', type: 'image/png', bytes: png }, { name: 'b.pdf', type: 'application/pdf', bytes: Buffer.from('%PDF-1.4 x') }]) }])
  add('help/store refused files', [...enter('admin_a'), { method: 'POST', path: '/admin/help', referer: '/admin/help', ...files([{ name: 'a.exe', type: 'x/y', bytes: Buffer.from('MZ') }]) }, { method: 'POST', path: `/admin/help/${a}/reply`, referer: '/admin/help', ...files(Array(4).fill({ name: 'a.png', type: 'image/png', bytes: png })) }])
  add('help/parallel references', [...enter('admin_a'), { parallel: Array(4).fill(post('/admin/help', { subject: 'معًا', category: 'أخرى', body: 'x' })) }], { invariant: async ({ q, replies }) => {
    // Laravel: القفلُ على آخر صفٍّ لا يمنع الرقمَ نفسَه، فيردّ الفهرسُ الفريد المتأخّرَ 500 (LARAVEL-DIFFERENCES C10-3)
    const made = replies.slice(2).filter((r) => r.status === 302).length, rows = (await q("select count(*)::int n, count(distinct reference)::int d from support_conversations where subject = 'معًا'"))[0]
    return replies.slice(2).every((r) => [302, 500].includes(r.status)) && made >= 1 && rows.n === made && rows.d === made ? null : JSON.stringify({ made, rows })
  } })
  return main('panel', L, run)
}, ['seed.php', 'seed-panel.php'])
process.exit(failed ? 1 : 0)
