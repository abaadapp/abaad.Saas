// C9 — نموذجُ «تواصل معنا» كما يرسله متصفّحُ الموقع التعريفيّ: طلبٌ تمهيديّ ثمّ إرسالٌ من أصلٍ آخر، بلا كعكةٍ ولا رمز CSRF. الردُّ بترويساته كلِّها وما كُتب.   node c9/contact_cors.mjs
import { raw } from './front.mjs'
import { L, N as SLOT, q, state, world } from './world.mjs'
const N = process.env.C9_NODE_BASE ?? SLOT, P = '/website/contact', A = 'https://abaadapp.om', E = 'https://evil.test', J = { 'Content-Type': 'application/json', 'Accept': 'application/json' }, ask = (m) => ({ 'Access-Control-Request-Method': m, 'Access-Control-Request-Headers': 'content-type' })
const lead = JSON.stringify({ name: 'سالم', business_name: 'ورود', phone: '91234567', email: 'a@example.com', activity_type: 'retail', message: 'أريد تجربة النظام', locale: 'ar' })
const CASES = { 'تمهيديّ': ['OPTIONS', { Origin: A, ...ask('POST') }], 'تمهيديّ من أصلٍ غريب': ['OPTIONS', { Origin: E, ...ask('POST') }], 'تمهيديّ لطريقةٍ أخرى': ['OPTIONS', { Origin: A, ...ask('DELETE') }], 'إرسال': ['POST', { Origin: A, ...J }, lead], 'إرسالٌ ناقص': ['POST', { Origin: A, ...J }, '{}'], 'من أصلٍ غريب': ['POST', { Origin: E, ...J }, lead], 'بلا أصل': ['POST', J, lead], 'بجلسةٍ قائمة': ['POST', { Origin: A, ...J, Cookie: 'abad-pos-session=x; XSRF-TOKEN=y' }, lead], 'بلا Accept': ['POST', { 'Origin': A, 'Content-Type': 'application/json' }, '{}'] }
const KEEP = /^(content-type|cache-control|vary|allow|set-cookie|retry-after|x-|referrer-policy|access-control-)/, tidy = (r) => { const h = Object.fromEntries(Object.entries(r.headers).filter(([k]) => KEEP.test(k) && !/^x-(powered-by|request-id)$/.test(k)).map(([k, v]) => [k, k === 'content-type' ? String(v).toLowerCase() : String(v)])); if (r.status === 204) delete h['content-type']; /* يضيفه خادمُ PHP إلى ردٍّ بلا جسم */ return { status: r.status, headers: Object.fromEntries(Object.entries(h).sort()), body: r.body.toString() } }
let failed = 0, n = 0
await world([], async () => {
  for (const [name, [method, headers, body]] of Object.entries(CASES)) {
    const out = []; for (const base of [L, N]) { await state.restoreBaseline(); await q("delete from cache where value like 'i:%'"); const s = (await q('select count(*)::int n from sessions'))[0].n, r = tidy(await raw(base, { path: P, method, headers, body })); r.wrote = [(await q('select count(*)::int n from crm_leads'))[0].n, (await q('select count(*)::int n from crm_notes'))[0].n, (await q('select count(*)::int n from sessions'))[0].n - s].join(); out.push(r) }
    if (['x-content-type-options', 'x-frame-options', 'referrer-policy'].every((k) => !(k in out[0].headers))) out[0].headers = Object.fromEntries(Object.entries({ ...out[0].headers, 'x-content-type-options': 'nosniff', 'x-frame-options': 'SAMEORIGIN', 'referrer-policy': 'strict-origin-when-cross-origin' }).sort()) // قرارُ المالك ج٤-٩: تُطلَب في Node بقيمها
    const ok = JSON.stringify(out[0]) === JSON.stringify(out[1]); n++; if (!ok) { failed++; console.log(`  ✗ ${name}\n     L ${JSON.stringify(out[0]).slice(0, 600)}\n     N ${JSON.stringify(out[1]).slice(0, 600)}`) } else console.log(`  ✓ ${name} (${out[0].status})`)
  }
  // ولا مسارَ آخرَ يُفتح لأصلٍ آخر
  for (const path of ['/s/ribbon', '/login', '/admin/dashboard']) for (const base of [L, N]) { const r = await raw(base, { path, headers: { Origin: A } }); n++; if (r.headers['access-control-allow-origin']) { failed++; console.log(`  ✗ CORS على ${path} (${base})`) } }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c9] التواصل من الموقع التعريفيّ — ${n} حالة، ${failed} مختلفة`); process.exit(failed ? 1 : 0)
