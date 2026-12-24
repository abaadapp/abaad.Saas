// C9 — طفراتُ ما لا تبلغه mutate_hand:   node c9/mutate_live.mjs guards|front
//   guards  لكلّ مسارٍ في اللوحة يُنزع حارسُه (الصلاحيّة، الباقة، may) وحده ⇒ يجب أن يتبدّل قرارُ فاعلٍ من فاعلي matrix.mjs
//   front   بابُ واجهة المتجر وجلستُها والأصيلُ منها: يُقلب شرطٌ ويُعاد ما بلغه من صفحات الزبون وطلباته
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PATHS } from './front_paths.mjs'
import { differ, raw } from './front.mjs'
import { hunt, live } from './mutlive.mjs'
import { xsrf } from './runner.mjs'
import { actor, fetchPage, id, L, N, OUT, POC, q, state, stub, world } from './world.mjs'
import { hostUnify } from '../auto/lib.mjs'
const SET = process.argv[2], t0 = Date.now(), done = (name, o) => { writeFileSync(resolve(OUT, `mutants_live_${SET}.json`), JSON.stringify(o, null, 1)); console.log(name + ` · ${((Date.now() - t0) / 1000).toFixed(0)}ث`) }
let code = 0
if (SET === 'guards') {
  const WHO = ['admin_a', 'manager_a', 'accountant_a', 'cashier_a', 'manualempty_a', 'admin_b', 'admin_c', 'admin_e', 'c9_market', 'c9_web', 'c9_conf', 'c9_integ', 'c9_none', 'c9_plain']
  const names = new Set([...readFileSync(resolve(POC, 'server/start/routes_c9.ts'), 'utf8').matchAll(/^ {2}'(admin\.[\w.-]+)'/gm)].map((m) => m[1])).add('admin.store.preview')
  const rows = JSON.parse(readFileSync(resolve(POC, 'manifest/routes.json'), 'utf8')).routes.filter((r) => names.has(r.name))
  const fill = (u) => u.replace(/\{(\w+)\??\}/g, (_, p) => ({ kind: 'privacy', campaign: id.wc1, template: id.wt3, branch: id.b1, review: id.r1, page: id.page_about, section: 1, version: 1, id: 1 })[p] ?? 1)
  const probe = new Set(WHO); const known = async (w) => { try { return await actor(w) } catch { probe.delete(w) } }
  await world(['admin_a'], async () => {
    for (const w of WHO) await known(w); await state.createBaseline()
    const act = async (r) => { const out = {}; for (const w of probe) { const jar = await actor(w), get = r.method === 'GET', x = await fetchPage(N, jar, fill(r.uri), { xhr: true, method: r.method, body: get ? undefined : '{}', headers: { Referer: L + '/admin/dashboard', ...(get ? {} : { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf(jar) }) } }); out[w] = `${x.status}${x.location ? '→' + hostUnify(x.location).replace(/\?.*$/, '') : ''}${x.status >= 400 ? JSON.stringify(x.json ?? x.page ?? x.text) : ''}` } return out }
    await live([], async ({ drop }) => {
      const alive = []; let n = 0
      for (const r of rows) {
        const kinds = ['perm', ...(r.middleware.some((m) => m.startsWith('may:')) ? ['may'] : []), 'plan']
        const world0 = async (k) => { await state.restoreBaseline(); if (k === 'plan') await q("update plans set capabilities = '[]'") } // الباقةُ لا تَمنع إلّا إن نقصت
        await stub([]); await drop(''); 
        for (const k of kinds) { await drop(''); await world0(k); const base = await act(r); await world0(k); await drop(`${r.name}|${k}`); const got = await act(r); n++; if (!Object.keys(base).some((w) => base[w] !== got[w])) alive.push(`${k} ${r.method} ${r.name}`) }
        await drop('')
      }
      done(`${alive.length ? 'INFO' : 'PASS'}  [c9] حرّاسُ المسارات — ${n - alive.length}/${n} نزعُها يُكتشف`, { alive, actors: [...probe] })
    }, [['settings/http.ts', 'const refused = refusal(user, route, t)\n', "const refused = (globalThis as any).__c9drop === route + '|perm' ? null : refusal(user, route, t)\n"],
      ['website/base.ts', "const key = featureFor(c.http.route!.name!)\n", "const key = (globalThis as any).__c9drop === c.http.route!.name! + '|plan' ? null : featureFor(c.http.route!.name!)\n"],
      ['website/base.ts', "const action = actionOf(c.http.route!.name!)\n", "const action = (globalThis as any).__c9drop === c.http.route!.name! + '|may' ? undefined : actionOf(c.http.route!.name!)\n"]])
  })
} else if (SET === 'front') {
  const F = ['door', 'serve', 'session', 'conf', 'admin', 'native/pdf', 'native/qr', 'native/hijri', 'native/books', 'native/site_texts', 'native/events'].map((f) => `website/front/${f}.ts`)
  await world(['admin_e', 'admin_a'], async () => {
    // المتجرُ بما يفتح أبوابه: إيصالٌ ونطاقٌ خاصّ
    for (const s of ["delete from settings where business_id = 5 and key = 'store_paid_receipt'", "insert into settings (business_id, key, value) values (5, 'store_paid_receipt', '1')", 'update payment_gateways set active = true where business_id = 5']) await q(s)
    await state.createBaseline(); await stub([])
    const same = (a, b) => !a.broke && a.orders === b.orders && a.row === b.row && !differ(a, b).length
    const get = (x) => ({ name: `${x.host ?? ''}${x.path}`, go: async () => { const headers = { ...x.headers }; if (x.as) headers.Cookie = Object.entries((await actor(x.as)).c).map(([k, v]) => `${k}=${v}`).join('; '); await q("delete from cache where value like 'i:%'"); await q("delete from sessions where user_agent = 'c9-front'"); const r = await raw(N, { ...x, headers }); const [s] = await q("select user_id, ip_address, length(id) l, payload from sessions where user_agent = 'c9-front' order by last_activity desc limit 1"); const p = s && JSON.parse(Buffer.from(s.payload, 'base64')); r.row = s && JSON.stringify([s.user_id, s.ip_address, s.l, Object.keys(p).sort(), p._previous, p._flash]); return r } })
    // بجلسةٍ قائمة: كعكاتٌ تعود، ووميضٌ يُعمَّر
    const visit = async (steps) => { await state.restoreBaseline(); const jar = {}; let r; for (const s of steps) { r = await raw(N, { method: 'GET', ...s, body: s.body && (typeof s.body === 'string' ? s.body : JSON.stringify(s.body)), headers: { ...(s.body ? { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(jar['XSRF-TOKEN'] ?? '') } : {}), 'Cookie': Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...s.headers } }); for (const x of r.headers['set-cookie'] ?? []) { const [k, v] = x.split(';')[0].split(/=(.*)/s); jar[k] = v } } r.orders = (await q('select count(*) n from orders'))[0].n; const [s] = await q("select payload from sessions where user_agent = 'c9-front' order by last_activity desc limit 1"); const p = s && JSON.parse(Buffer.from(s.payload, 'base64')); r.row = s && JSON.stringify([Object.keys(p).sort(), p._previous, p._flash]); return r }
    const R = 'ribbon.abaadapp.om', home = { path: '/', host: R }, date = new Date(Date.now() + 28 * 3600e3).toISOString().slice(0, 10), buy = { items: [{ id: id.s_p1, qty: 1 }], name: 'Sara Ali', phone: '91112233', fulfil: 'delivery', area: 'الخوير', address: 'Street 5, house 9', date, pay: 'cod' }
    const S = (name, ...steps) => ({ name, go: () => visit(steps) }), P = (path, body, more = {}) => ({ path, host: R, method: 'POST', body, ...more }), html = { 'Accept': 'text/html' }
    const cases = [...PATHS(id).filter((x) => !x.theirs).map(get), get({ path: `/receipt/${id.s_order}?t=${id.s_token}`, host: R }),
      S('شراء', home, P('/checkout', buy)), S('شراءٌ ثمّ صفحته', home, P('/checkout', buy), home), S('تسعير', home, P('/quote', { items: buy.items })), S('بلا رمز', home, P('/checkout', buy, { headers: { 'X-XSRF-TOKEN': '' } })), S('جسمٌ فاسد', home, P('/checkout', '{bad')), S('جسمٌ فارغ', home, P('/checkout', '[]')), S('جسمُ نموذج', home, P('/quote', 'items[0][id]=' + id.s_p1 + '&items[0][qty]=1', { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })),
      S('خطأُ تحقّقٍ بصفحة', home, P('/checkout', {}, { headers: html }), home), S('عطبٌ لعميل JSON', home, P('/checkout', { ...buy, area: ['x'] })), S('لا يوجد لعميل JSON', home, { path: '/p/999999', host: R, headers: { 'Accept': 'application/json' } }), S('بـ/s/', { path: '/s/ribbon' }, { ...P('/s/ribbon/checkout', buy), host: undefined }),
      S('كرتُ هديّة', home, P('/gift-card', {})), S('HEAD', home, { path: '/shop', host: R, method: 'HEAD' }), S('زيارتان', home, { path: '/shop?cat=1', host: R }), S('AJAX', home, { path: '/shop', host: R, headers: { 'X-Requested-With': 'XMLHttpRequest' } }), S('منفذٌ في المضيف', { path: '/', host: R + ':80' }), S('مضيفٌ بحروفٍ كبيرة', { path: '/', host: 'RIBBON.abaadapp.om' }),
      S('بوّابة: دخولٌ وحساب', { path: '/my', host: R }, P('/my/session', { phone: '91112233' }), { path: '/my', host: R }), S('بوّابة: ورقةٌ ليست له', { path: '/my', host: R }, P('/my/session', { phone: '91112233' }), { path: '/my/paper/order/999999', host: R }), S('بوّابة: ورقته', { path: '/my', host: R }, P('/my/session', { phone: '91112233' }), { path: `/my/paper/order/${id.s_order}`, host: R }), S('بوّابة JSON', { path: '/my', host: R }, P('/my/session', { phone: '91112233' }), { path: '/my/paper/order/999999', host: R, headers: { 'Accept': 'application/json' } }),
      ...['/admin/marketing/whatsapp', '/admin/marketing/whatsapp?page=2', `/admin/marketing/whatsapp/campaigns/${id.wc0}`, `/admin/marketing/whatsapp/campaigns/999999`, '/admin/website/legal/privacy/preview', '/admin/store/preview'].map((path) => get({ path, as: 'admin_a' })), ...['/admin/store/preview', '/admin/website/legal/privacy/preview', '/admin/store/preview?page=shop'].map((path) => get({ path, as: 'admin_e' }))]
    await live(F, async (h) => { const r = await hunt(h, cases, same, { limit: 40, note: (x) => console.log('  · ' + x) }); await state.restoreBaseline(); done(`INFO  [c9] طفراتُ باب الواجهة — ${r.killed}/${r.hit} قُتلت · ${r.alive.length} نجت · ${r.missed.length} لم تُبلَغ · ${r.cases} حالة (${r.shaky} غيرُ ثابتة)`, r) })
  })
} else { console.log('guards | front'); code = 2 }
process.exit(code)
