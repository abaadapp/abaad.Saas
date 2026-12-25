// C9 — طفراتُ ما لا تبلغه mutate_hand:   node c9/mutate_live.mjs guards|front
//   guards  لكلّ مسارٍ في اللوحة يُنزع حارسُه (الصلاحيّة، الباقة، may) وحده ⇒ يجب أن يتبدّل قرارُ فاعلٍ من فاعلي matrix.mjs
//   front   بابُ واجهة المتجر وجلستُها والأصيلُ منها: يُقلب شرطٌ ويُعاد ما بلغه من صفحات الزبون وطلباته
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
const PW = readFileSync(new URL('../secrets/test-user-password.txt', import.meta.url), 'utf8').trim()
import { PATHS } from './front_paths.mjs'
import { differ, raw } from './front.mjs'
import { hunt, live } from './mutlive.mjs'
import { judgedByC16 } from './shared_c16.mjs'
import variants from './front_variants.mjs'
import { alike, side, xsrf } from './runner.mjs'
import scenarios, { actorsOf } from './scenarios.mjs'
import { actor, fetchPage, id, L, N, OUT, POC, q, state, stub, world } from './world.mjs'
import { hostUnify } from '../auto/lib.mjs'
const spot = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return `${a.slice(Math.max(0, i - 80), i + 60)} ⇄ ${b.slice(Math.max(0, i - 20), i + 60)}` }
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
} else if (SET === 'front' || SET === 'gen') {
  // gen: المتحكّماتُ المولَّدة وما يبلغانه، بالحالات كلِّها عبر HTTP وبأمر الطلبات المدفوعة
  // يكمل mutate.mjs: ما قتلته الحالاتُ هناك لا يُعاد، وما حُكم فيه هنا قبل انقطاعٍ لا يُعاد (results/gen_live.jsonl، ويُمحى مع كلّ تشغيلٍ جديد لـmutate.mjs)
  const GEN = SET === 'gen', KEEP = resolve(OUT, 'gen_live.jsonl'), judged = new Set(GEN ? [...JSON.parse(readFileSync(resolve(OUT, 'mutants.json'), 'utf8')).dead, ...(existsSync(KEEP) ? readFileSync(KEEP, 'utf8').trim().split('\n').filter(Boolean).map((x) => JSON.parse(x).m) : [])] : [])
  if (GEN) process.env.C9_MUT_GEN = '1'
  const F = GEN ? [] : ['door', 'serve', 'session', 'conf', 'admin', 'native/books', 'native/site_texts', 'native/events'].map((f) => `website/front/${f}.ts`).concat('website/domains.ts')
  const writes = (i) => scenarios(i).filter((d) => /^(checkout|wa|pre|contact|deep)\//.test(d.name) && !d.steps.some((s) => s.parallel))
  await world([...new Set(['admin_e', 'admin_a', ...actorsOf(writes({}))])], async () => {
    // المتجرُ بما يفتح أبوابه: إيصالٌ ونطاقٌ خاصّ
    for (const s of ["delete from settings where business_id = 5 and key = 'store_paid_receipt'", "insert into settings (business_id, key, value) values (5, 'store_paid_receipt', '1')", 'update payment_gateways set active = true where business_id = 5', /* متجرٌ بسيطٌ منشور: خريطتُه وصفحاتُه */ "update businesses set site_slug = 'shop-b', storefront_theme = null where id = 2", "delete from settings where business_id = 2 and key = 'store_on'", "insert into settings (business_id, key, value) values (2, 'store_on', '1')"]) await q(s)
    await kept(); await state.createBaseline(); await stub([])
    const pdf = (r) => (/pdf/.test(r.headers['content-type'] ?? '') ? r.body.length : 0), same = (a, b) => a.ran || b.ran ? Boolean(a.ran && b.ran && alike(a.ran, b.ran)) : !a.broke && Math.abs(pdf(a) - pdf(b)) < 500 && a.stamps === b.stamps && a.orders === b.orders && a.row === b.row && !differ(a, b).length
    const still = (r) => { r.body = Buffer.from(r.body.toString().replace(/(<script[^>]*data-page[^>]*>)(\{.*?\})(<\/script>)/s, (all, a, j, z) => { try { return a + JSON.stringify(sorted(JSON.parse(j))) + z } catch { return all } }).replace(/(\\?"|&quot;)(v|at|now|midnight)\1:\1[\d.:T+-]{5,}\1/g, '«ساعة»').replace(/\b\d\d:\d\d:\d\d\b/g, '«h»')); return r }
    const get = (x) => ({ name: `${x.host ?? ''}${x.path}`, go: async () => { const headers = { ...x.headers }; if (x.as) headers.Cookie = Object.entries((await actor(x.as)).c).map(([k, v]) => `${k}=${v}`).join('; '); await q("delete from cache where value like 'i:%'"); await q("delete from sessions where user_agent = 'c9-front'"); const r = await raw(N, { ...x, headers }); const [s] = await q("select user_id, ip_address, length(id) l, payload from sessions where user_agent = 'c9-front' order by last_activity desc limit 1"); const p = s && JSON.parse(Buffer.from(s.payload, 'base64')); r.row = s && JSON.stringify([s.user_id, s.ip_address, s.l, Object.keys(p).sort(), p._previous, p._flash]); return x.as && !/pdf/.test(r.headers['content-type'] ?? '') ? still(r) : r } })
    // بجلسةٍ قائمة: كعكاتٌ تعود، ووميضٌ يُعمَّر
    // كعكةُ «تذكّرني» وحدها فوق جلسة زائر
    async function kept() { if (kept.c) return kept.c; const c = {}, ab = (r) => r.headers.getSetCookie().forEach((l) => { const [k, v] = l.split(';')[0].split(/=(.*)/s); c[k] = v }); ab(await fetch(L + '/login', { redirect: 'manual' })); ab(await fetch(L + '/login', { method: 'POST', redirect: 'manual', headers: { 'Cookie': Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), 'X-XSRF-TOKEN': decodeURIComponent(c['XSRF-TOKEN']), 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ email: 'admin_e@poc.test', password: PW, remember: '1' }) })); if (!Object.keys(c).some((k) => k.startsWith('remember_web'))) throw new Error('لا كعكةَ «تذكّرني»'); return (kept.c = c) }
    // ردٌّ بصفحةٍ لا بخصائص: نصُّها هو ما يُقارَن
    const shown = (r) => { for (const x of r.replies.flat()) if (x && !x.page && !x.json && x.text) x.html = x.text.replace(/nonce(="|-)[\w+/=]{16,}/g, 'nonce').replace(/\b\d\d:\d\d:\d\d\b/g, '«h»'); return r }
    const strip = (x) => JSON.parse(JSON.stringify(x, (k, v) => (['liveStamp', 'raw' /* خامُ المشغِّل وفيه الساعة */, 'ms', 'bytes', 'text', 'time', 'ago', 'now'].includes(k) ? undefined : typeof v === 'string' ? v.replace(/«now-?\d*»/g, '«now»').replace(/\b[\w-]{40}\b/g, '«r»').replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?=\+04:00)/g, '«t»') : v)))
    const sorted = (x) => (Array.isArray(x) ? x.map(sorted) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])])) : x)
    const token = async () => { const [s] = await q("select payload from sessions where user_agent = 'c9-front' order by last_activity desc limit 1"); return JSON.parse(Buffer.from(s.payload, 'base64'))._token }
    const visit = async (steps) => { await state.restoreBaseline(); const jar = {}; let r; for (const s of steps) { if (s.as) { const c = s.as === 'remember' ? (await kept()) : (await actor(s.as)).c; for (const [k, v] of Object.entries(c)) if (s.as !== 'remember' || /^remember_web/.test(k)) jar[k] = v; continue } r = await raw(N, { method: 'GET', ...s, body: s.body && (typeof s.body === 'function' ? s.body(await token()) : typeof s.body === 'string' ? s.body : JSON.stringify(s.body)), headers: { ...(s.body ? { 'Content-Type': 'application/json', 'Accept': 'application/json', 'X-XSRF-TOKEN': decodeURIComponent(jar['XSRF-TOKEN'] ?? '') } : {}), 'Cookie': Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; '), ...s.headers } }); for (const x of r.headers['set-cookie'] ?? []) { const [k, v] = x.split(';')[0].split(/=(.*)/s); jar[k] = v } } r.orders = (await q('select count(*) n from orders'))[0].n; r.stamps = JSON.stringify((await q("select key from cache where key like '%live-stamp%' order by 1")).map((x) => x.key)); const [s] = await q("select payload from sessions where user_agent = 'c9-front' order by last_activity desc limit 1"); const p = s && JSON.parse(Buffer.from(s.payload, 'base64')); r.row = s && JSON.stringify([Object.keys(p).sort(), p._previous, p._flash]); return r }
    const R = 'ribbon.abaadapp.om', home = { path: '/', host: R }, date = new Date(Date.now() + 28 * 3600e3).toISOString().slice(0, 10), buy = { items: [{ id: id.s_p1, qty: 1 }], name: 'Sara Ali', phone: '91112233', fulfil: 'delivery', area: 'الخوير', address: 'Street 5, house 9', date, pay: 'cod' }
    const S = (name, ...steps) => ({ name, go: () => visit(steps) }), P = (path, body, more = {}) => ({ path, host: R, method: 'POST', body, ...more }), html = { 'Accept': 'text/html' }
    const cases = [...PATHS(id).filter((x) => !x.theirs).map(get), get({ path: `/receipt/${id.s_order}?t=${id.s_token}`, host: R }),
      S('شراء', home, P('/checkout', buy)), S('شراءٌ ثمّ صفحته', home, P('/checkout', buy), home), S('تسعير', home, P('/quote', { items: buy.items })), S('بلا رمز', home, P('/checkout', buy, { headers: { 'X-XSRF-TOKEN': '' } })), S('رمزٌ في جسم JSON', home, P('/quote', (t) => JSON.stringify({ items: buy.items, _token: t }), { headers: { 'X-XSRF-TOKEN': '' } })), S('رمزٌ في جسم نموذج', home, P('/quote', (t) => `items[0][id]=${id.s_p1}&items[0][qty]=1&_token=${t}`, { headers: { 'X-XSRF-TOKEN': '', 'Content-Type': 'application/x-www-form-urlencoded' } })),
      ...PATHS(id).filter((x) => !x.theirs && !x.as).map((x) => ({ ...get({ ...x, headers: { ...x.headers, Accept: 'application/json' } }), name: 'JSON ' + x.path })),
      ...[['POST', { Accept: 'application/json', 'Content-Type': 'application/json' }, '{}'], ['OPTIONS', { 'Access-Control-Request-Method': 'POST' }], ['OPTIONS', {}], ['POST', { 'Content-Type': 'application/json' }, '{}']].map(([method, headers, body]) => get({ path: '/website/contact', method, headers, body })),
      ...writes(id).map((d) => ({ name: d.name, slow: true, go: async () => ({ ran: sorted(strip(shown(await side(N, d)))) }) })),
      S('تاجرٌ يشتري', { as: 'admin_e' }, home, P('/checkout', buy)), S('«تذكّرني» يشتري', home, { as: 'remember' }, P('/checkout', buy)), S('جسمٌ فاسد', home, P('/checkout', '{bad')), S('جسمٌ فارغ', home, P('/checkout', '[]')), S('جسمُ نموذج', home, P('/quote', 'items[0][id]=' + id.s_p1 + '&items[0][qty]=1', { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } })),
      S('خطأُ تحقّقٍ بصفحة', home, P('/checkout', {}, { headers: html }), home), S('عطبٌ لعميل JSON', home, P('/checkout', { ...buy, area: ['x'] })), S('لا يوجد لعميل JSON', home, { path: '/p/999999', host: R, headers: { 'Accept': 'application/json' } }), S('بـ/s/', { path: '/s/ribbon' }, { ...P('/s/ribbon/checkout', buy), host: undefined }),
      S('كرتُ هديّة', home, P('/gift-card', {})), S('HEAD', home, { path: '/shop', host: R, method: 'HEAD' }), S('زيارتان', home, { path: '/shop?cat=1', host: R }), S('AJAX', home, { path: '/shop', host: R, headers: { 'X-Requested-With': 'XMLHttpRequest' } }), S('منفذٌ في المضيف', { path: '/', host: R + ':80' }), S('مضيفٌ بحروفٍ كبيرة', { path: '/', host: 'RIBBON.abaadapp.om' }),
      S('بوّابة: دخولٌ وحساب', { path: '/my', host: R }, P('/my/session', { phone: '91112233' }), { path: '/my', host: R }), S('بوّابة: ورقةٌ ليست له', { path: '/my', host: R }, P('/my/session', { phone: '91112233' }), { path: '/my/paper/order/999999', host: R }), S('بوّابة: ورقته', { path: '/my', host: R }, P('/my/session', { phone: '91112233' }), { path: `/my/paper/order/${id.s_order}`, host: R }), S('بوّابة JSON', { path: '/my', host: R }, P('/my/session', { phone: '91112233' }), { path: '/my/paper/order/999999', host: R, headers: { 'Accept': 'application/json' } }),
      ...['/admin/marketing/whatsapp', '/admin/marketing/whatsapp?page=2', `/admin/marketing/whatsapp/campaigns/${id.wc0}`, `/admin/marketing/whatsapp/campaigns/999999`, '/admin/website/legal/privacy/preview', '/admin/store/preview'].map((path) => get({ path, as: 'admin_a' })), ...['/admin/store/preview', '/admin/website/legal/privacy/preview', '/admin/store/preview?page=shop'].map((path) => get({ path, as: 'admin_e' }))]
    if (GEN) {
      const P = await import('./portal.mjs'); for (const [n, sql] of Object.entries(P.STATES)) cases.push({ name: 'بوّابة ' + n, go: async () => { const r = await P.walk(N, sql); await state.restoreBaseline(); return { ran: r.map((x) => [x.status, x.headers.location, x.headers['cache-control'], (x.headers['set-cookie'] ?? []).map((c) => c.replace(/=[^;]*/, '').replace(/expires=[^;]+|Max-Age=\d+/gi, '')), x.body.toString().replace(/nonce="\w{24}"/g, 'nonce').replace(/\b[A-Za-z0-9]{40}\b/g, '«ر»').replace(/\b\d\d:\d\d:\d\d\b/g, '«h»')]) } } })
      const W = '/admin/marketing/whatsapp'
      for (const p of [`${W}/log`, ...['filter=failed', 'filter=sent', 'filter=waiting', 'filter=zzz&source=x&kind=y', 'q=INV&page=2', 'q=968', 'source=orders&per_page=5', 'kind=replies', 'kind=notices', 'page=2'].map((x) => `${W}/log?${x}`), W, `${W}?campaigns=2`]) for (const as of ['admin_a', 'admin_e', 'c9_market']) cases.push({ ...get({ path: p, as }), name: `${p} ${as}` })
      const put = (v) => [...(v.sql ? v.sql.split(/;\s*/) : []), ...Object.entries(v.post ?? {}).flatMap(([key, val]) => [`delete from settings where business_id = 5 and key = '${key}'`, `insert into settings (business_id, key, value) values (5, '${key}', '${String(val === true ? '1' : val === false ? '0' : (val ?? '')).replace(/'/g, "''")}')`])]
      for (const v of variants(id)) for (const path of ['/sitemap.xml', '/sitemap-1.xml', ...(v.host && !/^shop-b/.test(v.host) ? ['/', '/shop', '/about'] : [])]) { const c = get({ path, host: v.host ?? R }); cases.push({ name: `${v.name} ${path}`, go: async () => { await state.restoreBaseline(); for (const s of put(v)) await q(s); const r = await c.go(); await state.restoreBaseline(); return r } }) }
    }
    await live(F, async (h) => { const r = await hunt(h, cases, same, { limit: GEN ? Number(process.env.C9_LIMIT ?? 120) : 9999, only: process.argv[3], skip: (m) => judged.has(m) || (GEN && judgedByC16(h.LIST[m])), keep: GEN ? KEEP : null, note: (x, a, b) => console.log('  · ' + x + (a?.ran ? ' ' + spot(JSON.stringify(b.ran), JSON.stringify(a.ran)) : a ? ' ' + [differ(a, b).join('؛ '), a.row === b.row ? '' : `${b.row} ⇄ ${a.row}`, a.stamps === b.stamps ? '' : 'الختم'].join(' ') : '')) }); await state.restoreBaseline(); done(`INFO  [c9] طفراتُ ${SET === 'gen' ? 'المولَّد حيًّا' : 'باب الواجهة'} — ${r.killed}/${r.hit} قُتلت · ${r.alive.length} نجت · ${r.missed.length} لم تُبلَغ · ${r.cases} حالة (${r.shaky} غيرُ ثابتة)`, r) }, [], { gen: GEN })
  })
} else { console.log('guards | front'); code = 2 }
process.exit(code)
