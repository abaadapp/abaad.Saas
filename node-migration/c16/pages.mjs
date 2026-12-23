// C16 — صفحاتُ القراءة: كلُّ مسار GET × الفاعلون × لغتان × HTML/XHR على Laravel ثمّ Node، والخصائصُ كلُّها (عدا المشتركة التي لم تُنقل: auto/known-gaps.json)، ومعها ما كُتب في القاعدة.
//   node c16/pages.mjs [جزءٌ من المسار] [--quiet]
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
  return out
}
const gp = gaps(), NOISE = gp.db_noise.map((x) => x.table)
const soft = (d) => { const t = (x) => Date.parse(JSON.parse(x)); try { return /^"\d{4}-\d\d-\d\dT/.test(d.laravel) && Math.abs(t(d.laravel) - t(d.node)) < 20000 } catch { return false } }
let n = 0, failed = 0
const seen = {}
export const users = [...new Set(ALL.filter(Boolean))]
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
        if ((l.r.headers['content-type'] || null) !== (k.r.headers['content-type'] || null)) d.push({ path: 'نوعُ المحتوى', laravel: l.r.headers['content-type'], node: k.r.headers['content-type'] })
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
