// C10 — أبوابُ الدخول أمام Laravel الحيّ، زائرًا بلا جلسة: ‎node c10/auth.mjs [--only=re] [--verbose]‎
import { createHmac } from 'node:crypto'
import { Client, encrypt, ENV, PASSWORD, REMEMBER, run, SID, supportFingerprint } from './runner.mjs'
import { main, world } from './world.mjs'
const login = (who, more = {}) => ({ method: 'POST', path: '/login', form: { email: who.includes('@') ? who : `${who}@poc.test`, password: PASSWORD, ...more } })
const sessionHash = (id) => createHmac('sha256', createHmac('sha256', ENV.APP_KEY).update('abaad-till-ticket').digest()).update(id).digest('hex')
const page = { path: '/' }, xhr = (s) => ({ ...s, xhr: true }), post = (path, form, more) => ({ method: 'POST', path, form, ...more })
const get = (path, more) => ({ path, ...more })
const failed = await world(async (ids) => {
  const D = 'd'.repeat(64)
  const till = (id, token) => ({ cookies: { pos_device: encrypt('pos_device', `${id}|${token}`) } })
  const uid = (k) => ids.users[`${k}@poc.test`]
  const L = []
  const cached = (o) => `insert into cache (key, value, expiration) select '${ids.prefix}' || k, v, extract(epoch from now())::int + 1000 from (values ${Object.entries(o).map(([k, n]) => `('${k}', 'i:${n};'), ('${k}:timer', 'i:' || extract(epoch from now() + interval '900 seconds')::int || ';')`).join(', ')}) x(k, v)`
  const add = (name, steps, more = {}) => L.push({ name, steps, ...more })
  // ───── شاشة الدخول ─────
  add('login/page', [page])
  add('login/page /login + xhr', [get('/login'), xhr(page), get('/login?x=1&a=ب')])
  add('login/page en', [page, post('/language', { locale: 'en' }), page, xhr(page)])
  add('login/platform locale en', [page], { before: "insert into settings (business_id, key, value) values (null, 'locale', 'en')" })
  add('login/device active', [till(ids.device, D), page])
  add('login/device wrong token', [till(ids.device, 'x'), page])
  add('login/device revoked', [till(ids.dead, 'e'.repeat(64)), page])
  add('login/device legacy', [{ cookies: { pos_business: encrypt('pos_business', '2') } }, page])
  add('login/device legacy unknown', [{ cookies: { pos_business: encrypt('pos_business', '999') } }, page])
  add('login/device tampered', [{ cookies: { pos_device: encrypt('pos_business', `${ids.device}|${D}`) } }, page])
  add('login/foreign device flash + registration closed', [page, get('/')], { before: "insert into settings (business_id, key, value) values (null, 'self_signup', '0')" })
  // ───── الدخول ─────
  for (const who of ['admin_a', 'manager_a', 'accountant_a', 'inventory_a', 'sales_a', 'delivery_a', 'cashier_a', 'manual_a', 'manualempty_a', 'super', 'psales', 'bound_a', 'admin_b', 'admin_e']) add(`attempt/${who}`, [page, login(who), get('/')])
  add('attempt/suspended', [page, login('suspended_a'), page])
  add('attempt/removed', [page, login('removed_a'), page])
  add('attempt/disabled shop', [page, login('admin_d'), page])
  add('attempt/expired shop', [page, login('admin_c'), get('/subscription-expired'), xhr(get('/subscription-expired'))])
  add('attempt/remember', [page, login('admin_a', { remember: '1' })])
  add('attempt/remember keeps token', [page, login('admin_a', { remember: 'on' })], { before: `update users set remember_token = repeat('k', 60) where id = ${uid('admin_a')}` })
  add('attempt/installed admin', [page, login('admin_a', { installed: '1' })])
  add('attempt/installed super', [page, login('super', { installed: '1' })])
  add('attempt/capital email', [page, login('Admin_A@POC.test')])
  add('attempt/spaces', [page, login('  admin_a@poc.test ')])
  add('attempt/wrong password', [page, post('/login', { email: 'admin_a@poc.test', password: 'nope' }), page])
  add('attempt/unknown email', [page, post('/login', { email: 'nobody@poc.test', password: 'nope' }), xhr(page)])
  add('attempt/json 422', [page, post('/login', { email: 'admin_a@poc.test', password: 'nope' }, { headers: { Accept: 'application/json' } })])
  add('attempt/empty', [page, post('/login', {}), page])
  add('attempt/bad email', [page, post('/login', { email: 'nope', password: 'x' }), page])
  add('attempt/json body inertia', [page, xhr({ method: 'POST', path: '/login', json: { email: 'admin_a@poc.test', password: PASSWORD, remember: true } })])
  add('attempt/no csrf', [page, { ...login('admin_a'), csrf: false }])
  add('attempt/no csrf same-origin', [page, { ...login('admin_a'), csrf: false, headers: { 'Sec-Fetch-Site': 'same-origin' } }])
  add('attempt/cross-site header', [page, { ...login('admin_a'), csrf: false, headers: { 'Sec-Fetch-Site': 'cross-site' } }, { ...login('admin_a'), csrf: false, headers: { 'Sec-Fetch-Site': 'same-site' } }])
  add('attempt/hour limit', [page, login('admin_a'), ...Array(2).fill(post('/login', { email: 'admin_a@poc.test', password: 'nope' }))], { before: cached({ 'login-hour:admin_a@poc.test|127.0.0.1': 20 }) })
  add('session/login rotates the id, twice in a row', [page, async ({ client, others }) => { others.old = Object.assign(new Client(), { c: { ...client.c } }); return null }, login('admin_a'), { path: '/subscription-expired', client: 'old' }])
  add('attempt/_token field', [page, async ({ client }) => ({ ...login('admin_a', { _token: client.open('XSRF-TOKEN') }), csrf: false })])
  add('attempt/X-CSRF-TOKEN', [page, async ({ client }) => ({ ...login('admin_a'), csrf: false, headers: { 'X-CSRF-TOKEN': client.open('XSRF-TOKEN') } })])
  add('attempt/intended', [get('/subscription-expired?b=2&a=1'), login('admin_c'), get('/subscription-expired')])
  add('attempt/throttle 5 per minute', [page, ...Array(6).fill(post('/login', { email: 'Admin_a@poc.test', password: 'nope' })), login('Admin_a')])
  add('attempt/clears limits', [page, ...Array(3).fill(post('/login', { email: 'admin_a@poc.test', password: 'nope' })), login('admin_a')])
  add('attempt/account limit', [page, login('admin_a')], { before: cached({ 'login-account:admin_a@poc.test': 50 }) })
  add('attempt/rehash cost 10', [page, login('sales_a')], { before: `update users set password = '${ids.weak}' where id = ${uid('sales_a')}` })
  add('attempt/device known', [till(ids.device, D), page, login('admin_a')])
  add('attempt/while logged in', [page, login('admin_a'), login('admin_b')])
  // ───── تثبيتُ الجلسة ودورتُها ─────
  add('session/unknown id is not adopted', [{ cookies: { [SID]: encrypt(SID, 'Z'.repeat(40)) } }, page])
  add('session/malformed id', [{ cookies: { [SID]: encrypt(SID, 'short') } }, page])
  add('session/expired', [page, { sql: 'update sessions set last_activity = last_activity - 7300 where last_activity > extract(epoch from now()) - 600' }, page], { aged: true })
  add('session/expired after login', [page, login('admin_a'), { sql: 'update sessions set last_activity = last_activity - 7300 where last_activity > extract(epoch from now()) - 600' }, get('/')], { aged: true })
  add('session/corrupt payload', [page, { sql: "update sessions set payload = 'bm90IGpzb24='" }, page])
  // ───── تذكّرني ─────
  const remember = (id, token, hash = 'h') => ({ cookies: { [REMEMBER]: encrypt(REMEMBER, `${id}|${token}|${hash}`) } })
  const tok = `update users set remember_token = repeat('k', 60) where id in (${uid('admin_a')}, ${uid('admin_d')}, ${uid('suspended_a')})`
  add('remember/opens a session', [remember(uid('admin_a'), 'k'.repeat(60)), get('/subscription-expired')], { before: tok })
  add('remember/on login page', [remember(uid('admin_a'), 'k'.repeat(60)), page, page], { before: tok })
  add('remember/wrong token', [remember(uid('admin_a'), 'j'.repeat(60)), get('/subscription-expired')], { before: tok })
  add('remember/two segments', [{ cookies: { [REMEMBER]: encrypt(REMEMBER, `${uid('admin_a')}|${'k'.repeat(60)}`) } }, page], { before: tok })
  add('remember/logout forgets', [page, login('admin_a', { remember: '1' }), post('/logout', {}), page])
  // ───── الخروج ─────
  add('logout/post', [page, login('admin_a'), post('/logout', {}), page])
  const ticket = async ({ client, q }) => ({ sql: `update pos_till_tickets set session_hash = $1 where id = (select max(id) from pos_till_tickets)`, params: [sessionHash(client.open(SID))] })
  add('logout/till tickets of this session', [page, login('admin_a'), ticket, post('/logout', {})])
  add('logout/get idle', [page, login('cashier_a'), get('/logout?to=pin'), xhr(page)])
  add('logout/super', [page, login('super'), get('/logout'), page])
  add('logout/guest', [page, get('/logout')])
  add('logout/no session', [get('/logout')])
  add('logout/keeps no locale', [page, post('/language', { locale: 'en' }), login('admin_a'), post('/logout', {}), page])
  // ───── نسيان الجهاز واللغة والتجربة ─────
  add('forget-device/guest', [till(ids.device, D), page, post('/forget-device', {}), page])
  add('forget-device/admin', [till(ids.device, D), page, login('admin_a'), post('/forget-device', {})])
  add('forget-device/inventory', [page, login('inventory_a'), post('/forget-device', {})])
  add('language/invalid', [page, post('/language', { locale: 'fr' }), page])
  add('language/missing + json', [page, post('/language', {}, { headers: { Accept: 'application/json' } })])
  add('language/logged in', [page, login('admin_a'), post('/language', { locale: 'en' }, { referer: '/admin/goals' })])
  add('language/no referer', [page, post('/language', { locale: 'en' }, { referer: null })])
  const demo = `update users set email = 'admin@abadpos.com' where id = ${uid('admin_a')}; update users set email = 'super@abadpos.com' where id = ${uid('super')}; update users set email = 'cashier@abadpos.com' where id = ${uid('suspended_a')}`
  add('demo/admin', [get('/demo-login/admin'), get('/')], { before: demo })
  add('demo/super', [get('/demo-login/super-admin')], { before: demo })
  add('demo/suspended', [get('/demo-login/pos'), page], { before: demo })
  add('demo/unknown role', [get('/demo-login/other'), page])
  add('demo/missing account', [get('/demo-login/admin'), page])
  // ───── الاشتراك المنتهي وجلسة الدعم ─────
  add('expired/guest', [get('/subscription-expired')])
  add('expired/guest xhr + json', [xhr(get('/subscription-expired')), get('/subscription-expired', { headers: { Accept: 'application/json' } })])
  add('expired/active admin', [page, login('admin_a'), get('/subscription-expired')])
  add('expired/super', [page, login('super'), get('/subscription-expired')])
  const support = (shop, data) => async ({ client }) => ({ sql: `update sessions set payload = encode(convert_to((convert_from(decode(payload, 'base64'), 'UTF8')::jsonb || $2::jsonb)::text, 'UTF8'), 'base64') where id = $1`, params: [client.open(SID), JSON.stringify(data)] })
  const fp = supportFingerprint(uid('super'), 'k'.repeat(60)), superTok = `update users set remember_token = repeat('k', 60) where id = ${uid('super')}`
  const back = 'http://127.0.0.1:' + (process.env.ABAAD_LARAVEL_PORT ?? 8000) + '/super-admin/users?page=2'
  add('support/stop', [page, login('admin_a'), support(1, { impersonator_id: uid('super'), impersonator_fp: fp, impersonate_return: back, locale: 'en', current_branch: 3 }), post('/stop-impersonating', {})], { before: superTok })
  add('support/stop no return', [page, login('admin_a'), support(1, { impersonator_id: uid('super'), impersonator_fp: fp }), post('/stop-impersonating', {})], { before: superTok })
  add('support/stop stale fingerprint', [page, login('admin_a'), support(1, { impersonator_id: uid('super'), impersonator_fp: 'x'.repeat(64) }), post('/stop-impersonating', {}), page], { before: superTok })
  add('support/stop suspended admin', [page, login('admin_a'), support(1, { impersonator_id: uid('super'), impersonator_fp: fp }), { sql: `update users set status = 'موقوف' where id = ${uid('super')}` }, post('/stop-impersonating', {}), page], { before: superTok })
  add('support/stop not a super', [page, login('admin_a'), support(1, { impersonator_id: uid('admin_b'), impersonator_fp: supportFingerprint(uid('admin_b'), 'k'.repeat(60)) }), post('/stop-impersonating', {}), page], { before: `update users set remember_token = repeat('k', 60) where id = ${uid('admin_b')}` })
  add('support/stop without impersonation', [page, login('admin_a'), post('/stop-impersonating', {}), page])
  add('support/stop guest', [page, post('/stop-impersonating', {})])
  add('support/logout writes impersonator', [page, login('admin_a'), support(1, { impersonator_id: uid('super'), impersonator_fp: fp }), post('/logout', {}), page], { before: superTok })
  add('support/expired page limit', [page, login('admin_c'), support(3, { impersonator_id: uid('super'), impersonator_fp: fp }), get('/subscription-expired')], { before: superTok })
  // ───── التسجيل ─────
  const shop = { name: ' سالم ', phone: '٩١٢٣٤٥٦٧', type: 'كافيه', shop: ' مقهى الاختبار ', team_size: 'أنا فقط', address: ' مسقط ', email: 'New.Owner@Example.test', password: 'secret123' }
  add('register/page', [get('/register'), xhr(get('/register'))])
  add('register/page en', [page, post('/language', { locale: 'en' }), get('/register')])
  add('register/closed switch', [get('/register'), page, post('/register', shop)], { before: "insert into settings (business_id, key, value) values (null, 'self_signup', '0')" })
  add('register/not launched', [get('/register'), post('/register', shop, { referer: '/register' }), get('/register')], { before: "update settings set value = '0' where business_id is null and key = 'new_merchant_addon_pricing_enabled'" })
  add('register/no basic plan', [get('/register'), post('/register', shop, { referer: '/register' })], { before: "update plans set code = 'gone' where code = 'basic'" })
  for (const [name, sql] of [['no policy price', 'delete from plan_policy_prices'], ['no capabilities', "update plans set capabilities = null where code = 'basic'"], ['pos included', "update subscription_addon_plans set mode = 'included'"], ['pos not for sale', "update subscription_addons set for_sale = false where capability = 'pos'"], ['pos not for new', "update subscription_addons set for_new_merchants = false where capability = 'pos'"], ['unpriced addon', "update subscription_addons set yearly_price = 0 where capability = 'whatsapp'"]]) add(`register/blocked: ${name}`, [get('/register'), post('/register', shop, { referer: '/register' })], { before: sql })
  add('register/success', [get('/register'), post('/register', shop, { referer: '/register' }), get('/')])
  add('register/success minimal', [get('/register'), post('/register', { ...shop, type: 'بقالة', team_size: '', address: '' }, { referer: '/register' })])
  add('register/chemicals xhr', [get('/register'), xhr({ method: 'POST', path: '/register', json: { ...shop, type: 'مواد كيميائية', team_size: null }, referer: '/register' })])
  add('register/sector missing', [get('/register'), post('/register', shop, { referer: '/register' })], { before: "update plans set sector_id = null; update businesses set sector_id = null; delete from sectors" })
  add('register/invalid', [get('/register'), post('/register', { ...shop, name: 'س', phone: '1', type: 'غيره', email: 'admin_a@poc.test', password: 'short' }, { referer: '/register' }), get('/register')])
  add('register/throttle', [get('/register'), ...Array(6).fill(post('/register', {}, { referer: '/register' })), get('/register')])
  add('register/logged in', [page, login('admin_a'), get('/register'), post('/register', shop)])
  // ───── الاستعادة بالرمز ─────
  const start = (email) => post('/recovery/start', { email }, { referer: '/forgot-password', keep: 'door' })
  // الرمزُ من الرابط كما يحمله المتصفّح: في القاعدة بصمتُه وحدها
  const token = (ctx) => /\/recovery\/verify\/([A-Za-z0-9]{48})$/.exec(ctx.door?.location ?? '')?.[1] ?? 'x'.repeat(48)
  // رمزٌ معروف: تُستبدل بصمتُه بعد الإرسال ببصمة «123456» من Laravel
  const known = { sql: `update password_recovery_otps set otp_hash = '${ids.code}'` }
  const turn = { sql: "delete from cache where key like '%:turn'" } // مضت المهلة
  const step = (path, form = {}) => async (ctx) => post(path, { challenge: token(ctx), ...form }, { referer: '/recovery/verify/x' })
  const open = (path) => async (ctx) => get(path + token(ctx))
  add('recovery/forgot page', [get('/forgot-password'), xhr(get('/forgot-password'))])
  for (const who of ['sales_a', 'inventory_a', 'accountant_a', 'suspended_a', 'admin_a', 'removed_a', 'nobody']) add(`recovery/start ${who}`, [get('/forgot-password'), start(`${who === 'sales_a' ? 'SALES_a' : who}@poc.test`), who.match(/sales|inventory/) ? open('/recovery/verify/') : get('/forgot-password')])
  add('recovery/start en mail', [page, post('/language', { locale: 'en' }), start('sales_a@poc.test'), open('/recovery/verify/')])
  add('recovery/start empty', [get('/forgot-password'), start(''), get('/forgot-password')])
  add('recovery/start throttle', [page, ...Array(6).fill(start('nobody@poc.test')), get('/forgot-password')])
  add('recovery/restart closes the old challenge', [page, start('sales_a@poc.test'), start('sales_a@poc.test')])
  add('recovery/verify unknown', [get('/recovery/verify/' + 'a'.repeat(48)), get('/forgot-password')])
  add('recovery/check wrong', [page, start('sales_a@poc.test'), known, step('/recovery/verify', { code: '000000' }), open('/recovery/verify/')])
  add('recovery/check burns after 5', [page, start('sales_a@poc.test'), known, ...Array(5).fill(step('/recovery/verify', { code: '000000' })), step('/recovery/verify', { code: '123456' })])
  add('recovery/check throttle 10', [page, start('sales_a@poc.test'), known, ...Array(11).fill(step('/recovery/verify', { code: '1' }))])
  add('recovery/check expired otp', [page, start('sales_a@poc.test'), known, { sql: "update password_recovery_otps set expires_at = expires_at - interval '11 minutes'" }, step('/recovery/verify', { code: '123456' })])
  add('recovery/check expired challenge', [page, start('sales_a@poc.test'), known, { sql: "update password_recovery_challenges set expires_at = expires_at - interval '31 minutes'" }, step('/recovery/verify', { code: '123456' }), open('/recovery/verify/')])
  add('recovery/check missing', [page, post('/recovery/verify', { challenge: '', code: '' }), post('/recovery/verify', { challenge: 'zzz', code: '1234567890123' })])
  add('recovery/password before the code', [page, start('sales_a@poc.test'), open('/recovery/password/'), step('/recovery/password', { password: 'newpass12', password_confirmation: 'newpass12' })])
  const verified = [page, start('sales_a@poc.test'), known, step('/recovery/verify', { code: ' 123456 ' })], set = step('/recovery/password', { password: 'newpass12', password_confirmation: 'newpass12' })
  add('recovery/full', [...verified, open('/recovery/password/'), set, page, post('/login', { email: 'sales_a@poc.test', password: 'newpass12' })])
  add('recovery/used twice', [...verified, set, set, open('/recovery/password/')])
  add('recovery/authorization expired', [...verified, { sql: "update password_recovery_challenges set authorized_at = authorized_at - interval '16 minutes'" }, open('/recovery/password/'), set])
  add('recovery/bad password', [...verified, step('/recovery/password', { password: 'short', password_confirmation: 'other' }), open('/recovery/password/')])
  add('recovery/verifies pending email', [page, start('inventory_a@poc.test'), known, step('/recovery/verify', { code: '123456' })])
  add('recovery/closes every session', [{ ...page, client: 'desk' }, { ...login('sales_a'), client: 'desk' }, ...verified, set, { path: '/subscription-expired', client: 'desk' }])
  add('recovery/while logged in', [page, login('sales_a'), ...verified.slice(1), set, { path: '/subscription-expired' }, page])
  add('recovery/resend cooldown', [page, start('sales_a@poc.test'), step('/recovery/resend'), open('/recovery/verify/')])
  add('recovery/resend', [page, start('sales_a@poc.test'), turn, step('/recovery/resend'), open('/recovery/verify/')])
  add('recovery/resend after burn', [page, start('inventory_a@poc.test'), turn, { sql: 'update password_recovery_otps set used_at = now()' }, step('/recovery/resend')])
  add('recovery/resend no target', [page, start('sales_a@poc.test'), turn, { sql: `update password_recovery_otps set used_at = now(); update users set recovery_email = null` }, step('/recovery/resend')])
  add('recovery/resend unknown', [page, post('/recovery/resend', { challenge: 'q'.repeat(48) }), post('/recovery/resend', {})])
  add('recovery/resend throttle', [page, start('sales_a@poc.test'), ...Array(6).fill(0).flatMap(() => [turn, step('/recovery/resend')])])
  // الرمزُ لا يبقى نصًّا في القاعدة بعد أيّ خطوة: لا في جدوله ولا في الذاكرة ولا في الجلسة؛ وما فيها لا يفتح بابًا
  // كلُّ خطوةٍ إلى الاستعادة 404؛ وصفحةُ الدخول وحدها تُفتح
  const closed = ({ replies }) => { const s = replies.map((r) => r.status); return s.filter((x) => x === 404).length >= s.length - 2 && s.includes(404) ? null : 'البابُ لم يُقفل: ' + s.join() }
  const nowhere = (find) => async ({ q, replies }) => {
    const secret = replies.map((r) => find.exec(r.location ?? '')?.[1]).find(Boolean)
    if (!secret) return closed({ replies }) // البابُ مقفلٌ بالسياسة (PasswordPolicy): لا رمزَ يصدر أصلًا
    const rows = await q("select 'sessions' t, convert_from(decode(payload, 'base64'), 'UTF8') v from sessions union all select 'cache', value from cache union all select 'challenges', token from password_recovery_challenges")
    const at = rows.filter((r) => r.v.includes(secret)).map((r) => r.t)
    return rows.length < 3 ? 'لا صفوف' : at.length ? 'نصًّا في ' + at.join() : null
  }
  const TOKEN = /\/recovery\/verify\/([A-Za-z0-9]{48})$/, bare = (path, form) => async (ctx) => post(path, { challenge: token(ctx), ...form }, { referer: null })
  add('recovery/token nowhere: verify page', [page, start('sales_a@poc.test'), open('/recovery/verify/')], { invariant: nowhere(TOKEN) })
  add('recovery/token nowhere: refused code', [page, start('sales_a@poc.test'), known, open('/recovery/verify/'), step('/recovery/verify', { code: '000000' })], { invariant: nowhere(TOKEN) })
  add('recovery/token nowhere: password page and a refused password', [...verified, open('/recovery/password/'), step('/recovery/password', { password: 'short', password_confirmation: 'other' })], { invariant: nowhere(TOKEN) })
  add('recovery/without a referer returns to login', [page, start('sales_a@poc.test'), known, open('/recovery/verify/'), bare('/recovery/verify', { code: '000000' }), page, bare('/recovery/resend', {})])
  // محاولةٌ مأذونةٌ ورمزُها من قبل الإقفال: لا تفتح شيئًا، ولا تمسّ كلمةً
  const live = "insert into password_recovery_challenges (token, user_id, business_id, state, authorized_at, expires_at, created_at, updated_at) values (encode(sha256(repeat('k', 48)::bytea), 'hex'), " + uid('sales_a') + ", 1, 'authorized', now() at time zone 'Asia/Muscat', now() at time zone 'Asia/Muscat' + interval '1 hour', now(), now())"
  add('recovery/an authorized attempt from before opens nothing', [page, get('/recovery/password/' + 'k'.repeat(48)), post('/recovery/password', { challenge: 'k'.repeat(48), password: 'newpass12', password_confirmation: 'newpass12' }), post('/login', { email: 'sales_a@poc.test', password: 'newpass12' })], { before: live, invariant: async ({ replies }) => (replies[1].status === 404 && replies[2].status === 404 ? null : 'فُتح') })
  // من لا حسابَ له يمشي الطريقَ نفسَه: شاشةُ الرمز، والرفضُ، والمهلة، والإعادة، ثمّ الانتهاء
  const door = (path, form) => (ctx) => { const t = /[A-Za-z0-9]{48}$/.exec(ctx.door.location ?? '')?.[0] ?? 'x'.repeat(48); return form ? post(path, { challenge: t, ...form }, { referer: '/recovery/verify/x' }) : get(path + t) }
  for (const who of ['nobody', 'sales_a', 'admin_a', 'suspended_a']) add(`recovery/walk ${who}`, [page, { ...start(`${who}@poc.test`), keep: 'door' }, door('/recovery/verify/'), ...Array(6).fill(door('/recovery/verify', { code: '000000' })), door('/recovery/resend', {}), turn, door('/recovery/resend', {}), door('/recovery/password/'), { sql: "delete from cache where key like '%recovery:door:%'" }, door('/recovery/verify/'), door('/recovery/verify', { code: '000000' }), door('/recovery/resend', {})])
  // تخميناتٌ معًا: خمسٌ تُعدّ أيًّا كان ترتيبُها، والسادسةُ لا تُقبل ولو صحّت؛ والرمزُ الصحيح مرّتين يفتح مرّة
  const guesses = (n, code) => async (ctx) => { const one = post('/recovery/verify', { challenge: token(ctx), code }, { referer: '/recovery/verify/x' }); return { parallel: Array(n).fill(one) } }
  add('recovery/parallel guesses find a closed door', [page, start('sales_a@poc.test'), guesses(10, '000000')], { invariant: async ({ q, replies }) => closed({ replies }) ?? ((await q('select 1 from password_recovery_otps')).length ? 'كُتب رمز' : null) })
  // ───── الاستعادة بالرابط ─────
  const ask = (email) => post('/forgot-password', { email }, { referer: '/forgot-password' })
  for (const who of ['admin_a@poc.test', 'ADMIN_a@poc.test', 'suspended_a@poc.test', 'admin_c@poc.test', 'shop_a@abaadapp.om', 'shop_b@abaadapp.om', 'nobody@poc.test', 'super@poc.test']) add(`link/ask ${who}`, [get('/forgot-password'), ask(who), get('/forgot-password')])
  add('link/ask en', [page, post('/language', { locale: 'en' }), ask('admin_a@poc.test')])
  add('link/ask twice', [page, ask('admin_a@poc.test'), ask('admin_a@poc.test')])
  add('link/throttle 3', [page, ...Array(4).fill(ask('nobody@poc.test')), get('/forgot-password')])
  add('link/ask invalid', [page, ask('nope'), ask('')])
  add('link/form', [get('/reset-password/' + 'a'.repeat(64) + '?email=a%2Bb%40poc.test'), get('/reset-password/' + 'a'.repeat(64))])
  add('link/form then a refusal without a referer', [get('/reset-password/' + 'ab'.repeat(32) + '?email=admin_a%40poc.test'), post('/reset-password', { token: 'ab'.repeat(32), email: 'admin_a@poc.test', password: 'x', password_confirmation: 'y' }, { referer: null })], { invariant: async ({ q }) => ((await q("select 1 from sessions where convert_from(decode(payload, 'base64'), 'UTF8') like '%' || repeat('ab', 32) || '%'")).length ? 'رمزُ الرابط في الجلسة' : null) })
  const record = `insert into password_reset_tokens (email, token, created_at) values ('admin_a@poc.test', '${ids.code}', date_trunc('second', now() at time zone 'Asia/Muscat'))`
  const put = (form) => post('/reset-password', { token: '123456', email: 'admin_a@poc.test', password: 'newpass12', password_confirmation: 'newpass12', ...form }, { referer: '/reset-password/x' })
  add('link/reset', [page, put(), page, post('/login', { email: 'admin_a@poc.test', password: 'newpass12' })], { before: record })
  add('link/reset once', [page, put(), put()], { before: record })
  add('link/reset wrong token', [page, put({ token: '654321' })], { before: record })
  add('link/reset wrong email', [page, put({ email: 'admin_b@poc.test' }), put({ email: 'nobody@poc.test' }), put({ email: 'Admin_a@poc.test' })], { before: record })
  add('link/reset expired', [page, put()], { before: record.replace("'Asia/Muscat')", "'Asia/Muscat') - interval '61 minutes'") })
  add('link/reset invalid', [page, put({ password: 'short', password_confirmation: 'x', token: '' })], { before: record })
  add('link/reset ends other sessions', [{ ...page, client: 'desk' }, { ...login('admin_a'), client: 'desk' }, page, put(), { path: '/subscription-expired', client: 'desk' }], { before: record })
  const held = (id, data) => `insert into sessions (id, user_id, ip_address, user_agent, payload, last_activity) values ('${id.repeat(40)}', ${uid('admin_b')}, '1.1.1.1', 'x', '${Buffer.from(JSON.stringify(data)).toString('base64')}', extract(epoch from now())::int)`
  add('link/support sessions end with their admin', [page, put({ email: 'super@poc.test' })], { before: [record.replace('admin_a@', 'super@'), held('u', { _token: 't', impersonator_id: uid('super') }), held('v', { _token: 't' }), held('w', { impersonator_id: String(uid('psales')) })] })
  // ───── الصحّة ─────
  add('health', [get('/health')])
  return main('auth', L, run)
})
process.exit(failed ? 1 : 0)
