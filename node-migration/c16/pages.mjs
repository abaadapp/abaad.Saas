// C16 — صفحاتُ القراءة: كلُّ مسار GET × الفاعلون × لغتان × HTML/XHR على Laravel ثمّ Node، والخصائصُ كلُّها (عدا المشتركة التي لم تُنقل: auto/known-gaps.json)، ومعها ما كُتب في القاعدة.
//   node c16/pages.mjs [جزءٌ من المسار] [--quiet]
import { readFileSync } from 'node:fs'
import { compareResponses, gaps } from '../auto/lib.mjs'
import { actor, fetchPage, id, L, N, q, state, stub, world } from './world.mjs'
import { igGraph } from './scenarios_panel.mjs'
const X = '/admin/whatsapp-inbox', I = '/admin/integrations', only = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', quiet = process.argv.includes('--quiet')
const ALL = ['admin_a', 'manager_a', 'sales_a', 'c16_view', 'c16_reply', 'c16_integ', 'c16_none', 'manualempty_a', 'admin_b', 'admin_c', 'admin_d', 'admin_e', 'super', null]
const set = (k, v, b = 'null') => [`delete from settings where key = '${k}' and business_id is not distinct from ${b}`, `insert into settings (business_id, key, value) values (${b}, '${k}', '${v}')`]
export const cases = () => {
  const p = (path, o = {}) => ({ path, as: o.as ?? ['admin_a'], ...o }), out = []
  for (const u of [X, `${X}/poll`, I, `${I}/whatsapp`, `${I}/whatsapp-business`, `${I}/whatsapp/automations`, `${I}/instagram`, `${I}/instagram/automations`]) out.push(p(u, { as: ALL }))
  // الصندوقُ بمحادثاته ومرشّحاته وصفحاته
  for (const k of ['open', 'stale', 'coex', 'own']) out.push(p(`${X}?c=${id['ch_' + k]}`, { as: ['admin_a', 'c16_view', 'c16_reply', 'admin_b'] }))
  out.push(p(`${X}?c=${id.ch_locked}`, { as: ['admin_c'] }), p(`${X}?c=${id.ch_shared}`, { as: ['admin_d'] }), p(`${X}?c=${id.ch_shstale}`, { as: ['admin_d'] }), p(`${X}?c=${id.ch_guided}`, { as: ['admin_e'] }))
  for (const s of ['q=سالم', 'q=9111', 'q=٩١١١', 'q=%25', 'q=_', 'q=%20زبون%20', 'q=Mary', 'q=zzz', 'q=', 'q=0', 'q=%27%22%3Cb%3E', 'f=unread', 'f=unread&q=زبون', 'f=x', 'page=2', 'page=0', 'page=-1', 'page=abc', 'page=99&q=زبون', 'c=abc', 'c=0', 'c=999999', 'c=1.5', 'c=%2B1', 'c=99999999999999999999', 'q[]=a', 'c[]=1', 'f[]=unread', 'page[]=1', 'x[]=1', 'q[a]=1&c=1', `c=${id.ch_open}&q=سالم&f=unread`]) out.push(p(`${X}?${s}`))
  for (const s of ['', `?before=${id.cm_open}`, `?before=${id.cm_out}`, '?before=abc', '?before=1', '?before=999999', '?before[]=1', '?before=-1', '?before=']) out.push(p(`${X}/${id.ch_open}/older${s}`, { json: true }))
  out.push(p(`${X}/${id.ch_own}/older`, { json: true }), p(`${X}/999999/older`, { json: true }), p(`${X}/${id.ch_shared}/older`, { json: true, as: ['admin_d', 'c16_none', null] }))
  for (const a of ['png', 'pdf', 'odd', 'gone', 'b']) out.push(p(`${X}/attachments/${id['at_' + a]}`, { as: ['admin_a', 'c16_view', 'c16_none'], raw: true }))
  out.push(p(`${X}/attachments/999999`, { raw: true }), p(`${X}/attachments/abc`, { raw: true }), p(`${X}/from/999999`), p(`${X}/from/abc`))
  // أحوالٌ أخرى للصفحات نفسِها
  const lab = [`${I}`, `${I}/whatsapp`, `${I}/whatsapp-business`, X]
  for (const [n, sql, as] of [
    ['واتساب موقوف', set('whatsapp_enabled', '0'), ['admin_a']], ['بلا وصلة', ['delete from whatsapp_sender_adoptions where business_id = 1', 'delete from whatsapp_connections where business_id = 1'], ['admin_a']], ['متجرُ التجربة عبر أبعاد', set('whatsapp_merchant_link_pilot', '1,3'), ['admin_a', 'admin_c']], ['التعايشُ مفتوح', [...set('whatsapp_coexistence', '1'), ...set('whatsapp_merchant_link_pilot', '1')], ['admin_a']],
    ['غيرُ مثبتة', "update whatsapp_billings set state = 'unverified', evidence = null", ['admin_c']], ['الدفعُ رُفض', "update whatsapp_billings set state = 'problem', code = 'billing_payment_refused', stopped_at = '2026-12-20 10:00:00'", ['admin_c']], ['تبدّل المالك', "update whatsapp_billings set state = 'recheck', code = 'billing_owner_changed'", ['admin_c']], ['التفويضُ ناقص', "update whatsapp_connections set link_problem = 'missing_scopes', status = 'reauthorization_required'", ['admin_a', 'admin_b', 'admin_c']], ['ينتظر رمزًا', "update whatsapp_connections set status = 'pending', last_error_code = 'needs_registration' where business_id is not null", ['admin_a', 'admin_c']], ['لم يُراجَع تطبيقُ التاجر', "update whatsapp_connections set billing_state = 'unproven', status = 'pending', last_error_code = 'billing_unproven', webhook_verified_at = null where business_id = 2", ['admin_b']],
    ['انفصل من الهاتف', `update whatsapp_connections set status = 'error', last_error_code = 'coexistence_unlinked', metadata = '{"coexistence_sync":{"started_at":"2026-12-20T10:00:00+04:00","history_progress":60,"account_event":{"event":"PARTNER_REMOVED","reason":"PRIMARY_INACTIVITY","at":"2026-12-21T10:00:00+04:00"}}}' where coexistence`, ['admin_a']], ['الرقمُ المشترك', "update businesses set whatsapp_mode = 'abaad_shared' where id = 1", ['admin_a']], ['بلا رقمٍ خاصّ', 'update businesses set whatsapp_own_allowed = false, whatsapp_shared_allowed = false where id = 1', ['admin_a']], ['رقمان والحملاتُ على التطبيق', [...set('whatsapp_number_notifications', 'api', 1), ...set('whatsapp_number_campaigns', 'business_app', 1)], ['admin_a']], ['القنواتُ مقفلة', [...set('channel_automations', 'off'), ...set('instagram_link', 'off')], ['admin_a']], ['سياسةُ الإضافات', "update businesses set pricing_policy = 'addons_v1' where id = 1", ['admin_a']], ['حزمةٌ مطلوبة', "insert into whatsapp_message_packs (business_id, messages, amount, status, created_at, updated_at) values (4, 500, 5, 'مطلوبة', now(), now())", ['admin_d']], ['رسائلُ تفشل', `update whatsapp_messages set status = 'failed', error_code = '131042', error_message = 'Payment', failed_at = created_at where business_id in (1, 3) and direction = 'outbound'`, ['admin_a', 'admin_c']],
  ]) for (const u of lab) out.push(p(u, { as, before: sql, note: n, langs: u === X ? ['ar'] : undefined }))
  for (const [n, sql] of [['بلا ربط', 'delete from instagram_connections where business_id = 1'], ['مفصول', "update instagram_connections set status = 'revoked', access_token = null, revoked_at = '2026-12-20 10:00:00' where business_id = 1"], ['يحتاج إعادة', "update instagram_connections set status = 'needs_relink', last_error = 'انتهى' where business_id = 1"], ['أذوناتٌ ناقصة', `update instagram_connections set permissions = '["instagram_basic"]', subscribed_fields = '[]' where business_id = 1`], ['انتهى رمزُه', "update instagram_connections set token_expires_at = '2026-01-01' where business_id = 1"]]) for (const u of [`${I}/instagram`, `${I}/instagram/automations`]) out.push(p(u, { before: sql, note: n }))
  return [...out, ...bell(p)]
}
// جرسُ المنصّة: كلُّ صفحةٍ مسجَّلة لها والوصلاتُ في القاعدة (كانت 501 مع أوّل وصلة)، ثمّ كلُّ خبرٍ لواتساب في الجرس على صفحةٍ واحدة
const S = '/super-admin', NOW = "(now() at time zone 'Asia/Muscat')::timestamp(0) - interval '90 seconds'" // ساعةُ التطبيق؛ ودقيقةٌ ونصفٌ كي لا يقع حدُّ الساعة بين سؤال النظامين
const bell = (p) => {
  const read = (f) => readFileSync(new URL(f, import.meta.url), 'utf8'), names = new Set([...read('../server/start/routes_t12.ts').matchAll(/^  '(super-admin\.[\w.-]+)'/gm)].map((m) => m[1])), all = JSON.parse(read('../manifest/routes.json'))
  const out = (all.routes ?? all).filter((r) => r.method === 'GET' && names.has(r.name)).map((r) => p('/' + r.uri.replace(/^\//, '').replace(/\{\w+\??\}/g, '1'), { as: ['super', 'psales'], note: 'صفحةُ منصّة', before: `update activity_logs set created_at = ${NOW} - (1 + id % 40) * interval '1 hour'` })) // «قبل 11 ثانية» في لوحة المنصّة تتبدّل بين سؤال النظامين
  const one = (note, ...before) => out.push(p(`${S}/businesses`, { as: ['super'], before, note: `جرس: ${note}` }))
  const wait = (code, checks = '[]', at = '3 hours') => `update whatsapp_sender_adoptions set state = 'checking', code = '${code}', checks = '${checks}', created_at = ${NOW} - interval '${at}' where id = ${id.adopt3}`
  const par = (code, params) => JSON.stringify([{ step: 'x', ok: false, code, params }]).replaceAll("'", "''")
  for (const c of ['auto_off', 'shop_suspended', 'platform_off', 'account_off', 'plan', 'own_not_allowed', 'link_connecting', 'link_needs_registration', 'link_billing_unproven', 'link_expired', 'link_reauthorization_required', 'link_error', 'link_x', 'billing_unverified', 'billing_payment_refused', 'billing_owner_changed', 'no_payment_method', 'owner_unknown', 'abaad_account_unknown', 'number_payment', 'number_unknown', 'webhook_missing', 'webhook_elsewhere', 'routed_away', 'app_deaf', 'queue_busy', 'send_131042', 'send_190', 'send_133010', 'send_131031', 'send_368', 'send_10', 'unreachable', 'missing_scopes', 'zzz', '']) one(`ينتظر ${c || '«فارغ»'}`, wait(c))
  for (const [c, x] of [['number_off', { status: 'FLAGGED' }], ['number_blocked', { why: 'سببٌ <b>' }], ['number_blocked', {}], ['templates_pending', { n: 2, total: 7 }], ['template_rejected', { template: 'order_x' }], ['template_refused', { template: 'order_x', why: 'bad' }], ['template_mismatch', { template: 'order_x' }]]) one(`ينتظر ${c} ${JSON.stringify(x)}`, wait(c, par(c, x)))
  one('ينتظر منذ دقائق', wait('plan', '[]', '40 minutes')); one('ينتظر منذ ساعةٍ تمامًا تقريبًا', wait('plan', '[]', '61 minutes'))
  one('ينتظر بلا رمز', wait('plan').replace("code = 'plan'", 'code = null'))
  const on = (set) => `update whatsapp_sender_adoptions set ${set} where id = ${id.adopt1}`
  one('اعتُمد اليوم', on(`adopted_at = ${NOW} - interval '5 minutes'`)); one('اعتُمد قبل ستّة أيّام', on(`adopted_at = ${NOW} - interval '6 days'`)); one('اعتُمد قبل ثمانية', on(`adopted_at = ${NOW} - interval '8 days'`)); one('اعتُمد بلا هاتف', on('phone = null'))
  one('أُخفي خبرُه', `insert into dismissed_notifications (user_id, notif_key, created_at, updated_at) select id, 'wa-sender-on-${id.adopt1}', now(), now() from users where email = 'super@poc.test'`)
  const own = (set, w = 'business_id = 1') => `update whatsapp_connections set ${set} where ${w}`
  one('معطّل: تفويضٌ ناقص', own("link_problem = 'missing_scopes', status = 'reauthorization_required'")); one('معطّل: خطأ', own("status = 'error', last_error_code = 'coexistence_unlinked'")); one('معطّل: انتهى الرمز', own("token_expires_at = '2026-01-01'")); one('معطّل: ينتظر رمزًا', own("status = 'pending', last_error_code = 'needs_registration'")); one('معطّل: كلُّ الأرقام', own(`status = 'error', last_error_code = '190', last_error_at = ${NOW} - interval '2 days'`, 'business_id is not null'))
  one('رمزٌ تالف', own("access_token = 'broken'", 'business_id is not null')); one('واتساب موقوف', ...set('whatsapp_enabled', '0')); one('الرقمُ المشترك', "update businesses set whatsapp_mode = 'abaad_shared' where id in (1, 2, 3)")
  one('الدفعُ رُفض', "update whatsapp_billings set state = 'problem', code = 'billing_payment_refused', stopped_at = '2026-12-20 10:00:00'")
  one('رسائلُ تفشل', "update whatsapp_messages set status = 'failed', error_code = '131042', error_message = 'Payment', failed_at = created_at where business_id in (1, 2, 3) and direction = 'outbound'")
  one('اسمُ متجرٍ فيه وسوم', "update businesses set name = '<b>\"أ&ب' where id in (1, 3)", wait('plan')); one('بلا وصلة', 'delete from whatsapp_sender_adoptions', 'delete from whatsapp_connections')
  one('أكثرُ من الحدّ', `insert into whatsapp_sender_adoptions (business_id, whatsapp_connection_id, phone_number_id, phone, via, state, adopted_at, created_at, updated_at) select 1, whatsapp_connection_id, phone_number_id, 'رقم ' || g, via, 'adopted', adopted_at, created_at, updated_at from whatsapp_sender_adoptions, generate_series(1, 9) g where id = ${id.adopt1}`)
  const link = (n, at, phone, b = 1) => `insert into whatsapp_client_links (business_id, token_hash, expires_at, attempts, connected_at, connected_phone, created_at, updated_at) select ${b}, md5('c16-bell-' || g) || md5('x' || g), now() + interval '1 day', 1, ${NOW} - interval '${at}' - g * interval '1 minute', ${phone}, now(), now() from generate_series(1, ${n}) g`
  one('رابطٌ أُكمل', link(1, '2 hours', "'+968 6000 0001'")); one('رابطٌ بلا هاتف', link(1, '3 days', 'null', 2)); one('رابطٌ قديم', link(1, '8 days', "'1'")); one('روابطُ فوق الحدّ', link(12, '1 hour', "'+968 ' || g"))
  return out
}
const gp = gaps(), NOISE = gp.db_noise.map((x) => x.table)
const soft = (d) => { const t = (x) => Date.parse(JSON.parse(x)); try { return /^"\d{4}-\d\d-\d\dT/.test(d.laravel) && Math.abs(t(d.laravel) - t(d.node)) < 20000 } catch { return false } }
let n = 0, failed = 0
const seen = {}
export const users = [...new Set(ALL.filter(Boolean)), 'psales']
if (process.argv[1] === import.meta.filename) {
await world(users, async () => {
  await stub(igGraph())
  for (const c of cases().filter((c) => `${c.path} ${c.note ?? ''}`.includes(only))) {
    for (const lang of c.langs ?? ['ar', 'en']) {
      await state.restoreBaseline()
      for (const s of [c.before ?? []].flat()) await q(s)
      await q("delete from settings where key = 'locale'"); await q("insert into settings (business_id, key, value) values (null, 'locale', $1)", [lang])
      const rest = await state.dumpState(NOISE), touch = async () => JSON.stringify(Object.keys(await state.deltaOf(rest, await state.dumpState(NOISE))).sort())
      for (const who of c.as) for (const xhr of c.raw || c.json ? [false] : [false, true]) {
        const jar = who === null ? null : await actor(who), headers = c.json ? { Accept: 'application/json' } : {}
        // الأثرُ (ختمُ المقروء) يُمحى بين النظامين فيُقارَن كلٌّ من نقطةٍ واحدة
        const once = async (base) => { await q("delete from cache where key like '%whatsapp-inbox-%'"); await q('delete from whatsapp_chat_reads'); const r = await fetchPage(base, jar, c.path, { xhr, headers }); return { r, wrote: c.path.includes('c=') ? await touch() : '' } }
        const l = await once(L), k = await once(N)
        for (const r of [l.r, k.r]) if (r.status >= 400 && r.json) r.json = { message: r.json.message }
        if (k.r.json) k.r.json = JSON.parse(JSON.stringify(k.r.json).replaceAll(new URL(N).host, new URL(L).host))
        for (const r of [l.r, k.r]) if (r.status >= 500) { r.text = ''; r.bytes = 0; if (r.json) r.json = {}; if (r.page) r.page = null }
        const d = compareResponses(l.r, k.r, gp).diffs.filter((x) => !soft(x))
        if (c.raw && l.r.status === 200 && (l.r.text !== k.r.text || l.r.headers['content-disposition'] !== k.r.headers['content-disposition'])) d.push({ path: 'الملفّ', laravel: l.r.headers['content-disposition'], node: k.r.headers['content-disposition'] })
        // صفحاتُ المنصّة لـT12: ردُّ AdonisJS يزيد «; charset=utf-8» على JSON ويكتب التحويلَ text/plain — ليست من مساراتي، وهي مذكورةٌ في PROGRESS-C16 §9
        if (!c.path.startsWith(S) && (l.r.headers['content-type'] || null) !== (k.r.headers['content-type'] || null)) d.push({ path: 'نوعُ المحتوى', laravel: l.r.headers['content-type'], node: k.r.headers['content-type'] })
        if (l.wrote !== k.wrote) d.push({ path: 'ما كُتب', laravel: l.wrote, node: k.wrote })
        n++; seen[l.r.status] = (seen[l.r.status] ?? 0) + 1
        if (d.length) { failed++; console.log(`FAIL  ${c.path} ${c.note ?? ''} [${who} ${lang} ${xhr ? 'xhr' : 'html'}] L=${l.r.status} N=${k.r.status}`); for (const x of d.slice(0, 4)) console.log(`   ✗ ${x.path}: L=${String(x.laravel).slice(0, 220)} N=${String(x.node).slice(0, 220)}`) } else if (!quiet) console.log(`PASS  ${c.path} ${c.note ?? ''} [${who} ${lang}]`)
      }
    }
  }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c16] الصفحات ${only} — ${n} طلبًا، ${failed} مختلفًا، حالاتُ Laravel ${JSON.stringify(seen)}`)
process.exit(failed ? 1 : 0)
}
