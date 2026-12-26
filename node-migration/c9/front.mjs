// C9 — صفحاتُ الزبون: بالمضيف وبـ/s/، لغتان، زائرٌ جديد وزائرٌ بجلسة وتاجرٌ داخل. الجسمُ بايتًا ببايت (عدا رمز CSRF)، والترويسات، والكعكات بخصائصها، وصفُّ الجلسة.
//   node c9/front.mjs [--only نمط] [--show N]
import http from 'node:http'
import { beforeTheMiddleware, EVERYWHERE } from '../auto/lib.mjs'
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { actor, db, id, L as REF, N as SLOT, OUT, payload, q, world } from './world.mjs'
import { PAGES, PATHS } from './front_paths.mjs'
import variants from './front_variants.mjs'
import { state } from './world.mjs'
/** النسخةُ المبنيّة على منفذها (c9/build.mjs) */
const N = process.env.C9_NODE_BASE ?? SLOT, L = process.env.C9_LARAVEL_BASE ?? REF, HTTPS = process.env.C9_HTTPS ? { 'X-Forwarded-Proto': 'https' } : {} /* c9/https.mjs */
const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] ?? d : d }
const VAR = process.argv.includes('--variants') ? arg('variants', '.').replace(/^--.*/, '.') : null, only = new RegExp(arg('only', '.')), SHOW = Number(arg('show', 12))
export function raw(base, { path, host, method = 'GET', headers = {}, body }) {
  const u = new URL(base)
  return new Promise((ok, no) => {
    const r = http.request({ host: u.hostname, port: u.port, path, method, headers: { Host: host ?? u.host, Accept: 'text/html', 'User-Agent': 'c9-front', ...HTTPS, ...headers } }, (res) => { const b = []; res.on('data', (c) => b.push(c)); res.on('end', () => ok({ status: res.statusCode, headers: res.headers, body: Buffer.concat(b) })) })
    r.on('error', no); if (body !== undefined) r.write(body); r.end()
  })
}
const HEAD = ['content-type', 'cache-control', 'location', 'x-content-type-options', 'x-frame-options', 'referrer-policy', 'strict-transport-security', 'vary', 'x-robots-tag', 'content-security-policy', 'x-ratelimit-limit', 'retry-after', 'access-control-allow-origin', 'last-modified', 'etag', 'link', 'content-disposition']
const cookies = (r) => (r.headers['set-cookie'] ?? []).map((c) => c.replace(/=[^;]*/, '=«v»').replace(/expires=[^;]+/i, 'expires=«t»').replace(/Max-Age=7199/i, 'max-age=7200').replace(/Max-Age=31535999/i, 'max-age=31536000').replace(/Max-Age=7775999/i, 'max-age=7776000').toLowerCase().split('; ').sort().join('; ')).sort()
/** ما يحقّ له أن يختلف: رمزُ CSRF ومنفذُ الخادم */
const norm = (b) => b.toString('latin1').replace(/(name="csrf-token" content=")\w{40}/g, '$1«t»').replace(/(nonce-|nonce=")\w{24}/g, '$1«n»').replace(/(name="_token" value=")\w{40}/g, '$1«t»').replaceAll(`127.0.0.1:${new URL(L).port}`, '«host»').replaceAll(`127.0.0.1:${new URL(N).port}`, '«host»')
const spot = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; const f = (x) => JSON.stringify(Buffer.from(x.slice(Math.max(0, i - 60), i + 140), 'latin1').toString()); return `@${i}/${a.length}·${b.length}\n     L ${f(a)}\n     N ${f(b)}` }
export function differ(a, b) {
  const out = []
  if (a.status !== b.status) out.push(`status ${a.status} ≠ ${b.status}`)
  for (const h of HEAD) { if (a.headers[h] === undefined && EVERYWHERE[h] !== undefined && b.headers[h] === EVERYWHERE[h] && beforeTheMiddleware({ status: a.status })) continue /* ترويساتُ الأمان على كلّ ردّ: فرقٌ مقصود (ج٤-٩) */; const [x, y] = [a, b].map((r) => (r.headers[h] === undefined ? undefined : norm(Buffer.from(String(r.headers[h]), 'latin1')))); if (x !== y) out.push(`${h}: ${x} ≠ ${y}`) }
  const [x, y] = [cookies(a), cookies(b)].map((c) => c.join(' | ')); if (x !== y) out.push(`cookies ${x} ≠ ${y}`)
  const debug = (x) => (a.status >= 400 && /json/.test(a.headers['content-type']) ? JSON.stringify({ message: JSON.parse(x).message }) : x) // APP_DEBUG في المرجع يزيد أثر الاستثناء
  if (/pdf/.test(a.headers['content-type'] ?? '') && /pdf/.test(b.headers['content-type'] ?? '')) { // ورقةُ mPDF وورقةُ Chromium: المقاسُ وعددُ الصفحات هنا، ومحتواها قيسَ عند C15
    const [x, y] = [a, b].map((z) => { const t = z.body.toString('latin1'); return `${(t.match(/\/Type\s*\/Page\b/g) ?? []).length} صفحة · عرض ${Math.round(Number(/\/MediaBox\s*\[\s*[\d.]+\s+[\d.]+\s+([\d.]+)/.exec(t)?.[1]))}` }); if (x !== y) out.push(`الورقة ${x} ≠ ${y}`); return out
  }
  // رمزُ CSP عشوائيٌّ لكلّ ردّ، ويجب أن يحمله كلُّ برنامجٍ في صفحته
  for (const [z, who] of [[a, 'L'], [b, 'N']]) { const key = /nonce-(\w{24})/.exec(z.headers['content-security-policy'] ?? '')?.[1]; if (key && /html/.test(z.headers['content-type'] ?? '') && [...z.body.toString('latin1').matchAll(/<script(?! type="application)([^>]*)>/g)].some((x) => !x[1].includes(key))) out.push(`${who}: برنامجٌ بلا رمز الحارس`) }
  const [p, r] = [debug(norm(a.body)), debug(norm(b.body))]; if (p !== r) out.push('body ' + spot(p, r))
  return out
}
if (process.argv[1] === import.meta.filename) {
  let n = 0, bytes = 0; const bad = [], t0 = Date.now(), status = {}
  await world(['admin_e'], async () => {
    const list = VAR ? [] : PATHS(id).filter((x) => only.test(`${x.host ?? ''}${x.path}`))
    const one = async (x) => {
      if (x.as) x.headers = { ...x.headers, Cookie: Object.entries((await actor(x.as)).c).map(([k, v]) => `${k}=${v}`).join('; ') }
      const [a, b] = await Promise.all([raw(L, x), raw(N, x)]); n++; bytes += a.body.length; status[a.status] = (status[a.status] ?? 0) + 1
      /* صفحةُ عاملٍ آخر على مضيفنا: يُقاس أنّ الباب تركها له (الحالةُ والجسم)، وترويساتُها في فحصه */ const d = x.theirs ? (a.status === b.status && a.body.equals(b.body) ? [] : [`${a.status} ≠ ${b.status}`]) : differ(a, b); if (d.length) bad.push({ at: `${x.method ?? 'GET'} ${x.host ?? ''}${x.path}${x.as ? ' as ' + x.as : ''}${x.tag ? ' «' + x.tag + '»' : ''}`, d })
    }
    const go = async (xs) => { for (let i = 0; i < xs.length; i += 6) await Promise.all(xs.slice(i, i + 6).map(one)) }
    await go(list)
    if (VAR) {
      const jar = await actor('admin_e'), head = { 'Cookie': Object.entries(jar.c).map(([k, v]) => `${k}=${v}`).join('; '), 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']), 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest', 'Accept': 'application/json' }
      const all = variants(id).filter((v) => new RegExp(VAR).test(v.name))
      for (const v of all) {
        await state.restoreBaseline()
        if (v.sql) for (const x of v.sql.split(/;\s*/)) await q(x)
        for (const [path, body] of v.post ? [['/admin/marketing/store', v.post], ['/admin/website/store/publish', {}]] : []) { const r = await raw(L, { path, method: 'POST', headers: head, body: JSON.stringify(body) }); if (r.status >= 400) { bad.push({ at: v.name, d: ['بذرةُ الشكل رُفضت: ' + r.body.toString().slice(0, 300)] }) } }
        const host = v.host ?? 'ribbon.abaadapp.om'
        await go((v.host && !v.all ? ['/', '/shop', '/about', '/contact', '/cart', '/checkout', '/sitemap.xml', ...(v.more ?? [])] : [...PAGES(id), '/sitemap.xml', ...(v.more ?? [])]).flatMap((p) => [{ host, path: p, tag: v.name }, { host, path: p + (p.includes('?') ? '&' : '?') + 'lang=en', tag: v.name }]).filter((x) => only.test(x.path)))
      }
    }
    // الأبوابُ الثلاثةُ بالمضيف: التسعيرُ والطلبُ وكرتُ الهدية، بجلسةِ زائرٍ من النظام نفسه
    if (only.test('post')) for (const [host, sql] of [['ribbon.abaadapp.om', []], ['ribbon-flowers.example.org', variants(id).find((v) => v.host === 'ribbon-flowers.example.org').sql.split('; ')], ['none.example.org', []]]) for (const [path, body] of [['/quote', { items: [{ id: id.s_p1, qty: 2 }], promo: 'WEB10' }], ['/checkout', { items: [{ id: id.s_p1, qty: 1 }], name: 'Sara Ali', phone: '91112233', fulfil: 'pickup', date: '2099-01-01', pay: 'cod' }], ['/checkout', { items: [{ id: id.s_p3, qty: 1 }], name: 'Sara Ali', phone: '91112233', fulfil: 'pickup', date: new Date(Date.now() + 86400e3).toISOString().slice(0, 10), pay: 'cod' }], ['/gift-card', {}]]) {
      const got = []
      for (const base of [L, N]) {
        await state.restoreBaseline(); for (const x of sql) await q(x)
        const first = await raw(base, { path: '/', host: 'ribbon.abaadapp.om' }), c = Object.fromEntries((first.headers['set-cookie'] ?? []).map((x) => x.split(';')[0].split(/=(.*)/s))), r = await raw(base, { path, host, method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Cookie': Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), 'X-XSRF-TOKEN': decodeURIComponent(c['XSRF-TOKEN'] ?? '') } })
        r.orders = (await q('select count(*) n from orders'))[0].n; got.push(r)
      }
      n++; const [a, b] = got, d = differ(a, b); if (a.orders !== b.orders) d.push('الطلبات'); if (d.length) bad.push({ at: `POST ${host}${path}`, d }); status[`POST ${a.status}`] = (status[`POST ${a.status}`] ?? 0) + 1
    }
    // السيل: الطلبُ الحادي عشر في الدقيقة يُردّ (429) بالمضيف وبـ/s/
    if (only.test('post')) for (const [host, path] of [['ribbon.abaadapp.om', '/checkout'], [undefined, '/s/ribbon/checkout'], ['ribbon.abaadapp.om', '/gift-card']]) {
      const got = []
      for (const base of [L, N]) {
        await state.restoreBaseline(); await q("delete from cache where key like '%' and value like 'i:%'")
        const first = await raw(base, { path: '/', host: 'ribbon.abaadapp.om' }), c = Object.fromEntries(first.headers['set-cookie'].map((x) => x.split(';')[0].split(/=(.*)/s))), out = []
        for (let i = 0; i < 22; i++) { const r = await raw(base, { path, host, method: 'POST', body: '{}', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json', 'Cookie': Object.entries(c).map(([k, v]) => `${k}=${v}`).join('; '), 'X-XSRF-TOKEN': decodeURIComponent(c['XSRF-TOKEN']) } }); out.push(`${r.status}/${r.headers['x-ratelimit-remaining']}`) }
        got.push(out.join(' '))
      }
      n++; if (got[0] !== got[1] || !/429/.test(got[0])) bad.push({ at: `سيل ${host ?? ''}${path}`, d: ['L ' + got[0] + '\n     N ' + got[1]] })
    }
    // جلسةُ الزائر الجديد: صفٌّ واحد بالشكل نفسه
    await q("delete from sessions where user_agent = 'c9-front'")
    const shapes = []; for (const base of [L, N]) { const r = await raw(base, { path: '/', host: 'ribbon.abaadapp.om' }); void r; const [s] = await q("delete from sessions where user_agent = 'c9-front' returning *"); const p = s && JSON.parse(Buffer.from(s.payload, 'base64')); shapes.push(JSON.stringify(s && { user: s.user_id, ip: s.ip_address, id: s.id.length, keys: Object.keys(p).sort(), prev: p._previous, flash: p._flash })) }
    n++; if (shapes[0] !== shapes[1]) bad.push({ at: 'session row', d: ['L ' + shapes[0] + '\n     N ' + shapes[1]] })
    await q("delete from cache where key like '%throttle%' or key ~ '[0-9a-f]{40}'")
  })
  const seen = new Map(); for (const b of bad) for (const d of b.d) { const k = String(d).replace(/\d+/g, '#').slice(0, 260); (seen.get(k) ?? seen.set(k, []).get(k)).push(b.at + ' ' + d) }
  for (const [, v] of [...seen].slice(0, SHOW)) console.log(`✗ ${v.length}× ${v[0]}`)
  writeFileSync(resolve(OUT, VAR ? 'front_variants.json' : 'front.json'), JSON.stringify(bad, null, 1))
  console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c9] صفحات الزبون — ${n} مقارنة، ${bad.length} مختلفة · ${(bytes / 1e6).toFixed(1)} مليون بايت · ${JSON.stringify(status)} · ${((Date.now() - t0) / 1000).toFixed(0)}ث`)
  void db, payload; process.exit(bad.length ? 1 : 0)
}
