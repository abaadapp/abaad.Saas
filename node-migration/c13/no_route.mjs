// عنوانٌ لا يطابق مسارًا: 404 و405 وAllow وOPTIONS كما في Laravel، لعميل JSON وHTML. (الجسمُ في HTML ‏405 يُقارَن مرّةً بـAPP_DEBUG=false؛ المرجعُ هنا بصفحة التصحيح)
const L = 'http://127.0.0.1:' + (process.env.ABAAD_LARAVEL_PORT ?? process.env.LARAVEL_PORT ?? 8000), N = 'http://127.0.0.1:' + (process.env.ABAAD_NODE_PORT ?? process.env.NODE_PORT ?? 3333)
const J = { accept: 'application/json' }, X = { 'x-requested-with': 'XMLHttpRequest' }, H = { accept: 'text/html' }
const cases = []
for (const h of [J, X, H]) for (const [m, p] of [['GET', '/admin/nope/x'], ['GET', '/admin/nope/x?a=1'], ['GET', '/admin/nope/x/'], ['GET', '/nope%20a/%D8%A8'], ['GET', '/a%2Fb'], ['POST', '/nope'], ['PUT', '/super-admin/nope'], ['DELETE', '/login'], ['PATCH', '/login'], ['POST', '/admin/dashboard'], ['PUT', '/admin/orders'], ['DELETE', '/admin/orders'], ['HEAD', '/nope'], ['OPTIONS', '/login'], ['OPTIONS', '/nope'], ['POST', '/super-admin/plans/1']]) cases.push([m, p, h])
const ask = async (base, [method, p, headers]) => {
  const r = await fetch(base + p, { method, headers, redirect: 'manual' }), b = await r.text()
  let json; try { const { exception, file, line, trace, ...rest } = JSON.parse(b); json = rest } catch { /* HTML */ }
  return { status: r.status, allow: r.headers.get('allow'), type: r.headers.get('content-type'), cache: r.headers.get('cache-control'), json, html: json || r.status === 405 ? undefined : b.replace(/\s+/g, ' ') }
}
let bad = 0
for (const c of cases) { const [l, n] = await Promise.all([ask(L, c), ask(N, c)]); if (JSON.stringify(l) !== JSON.stringify(n)) { bad++; console.log('FAIL ', c[0], c[1], Object.values(c[2])[0]); for (const k of Object.keys(l)) if (JSON.stringify(l[k]) !== JSON.stringify(n[k])) console.log(`   ${k}: laravel ${String(JSON.stringify(l[k])).slice(0, 160)} | node ${String(JSON.stringify(n[k])).slice(0, 160)}`) } }
console.log(`${bad ? 'FAIL' : 'PASS'}  no route: ${cases.length} requests, ${bad} different`); process.exit(bad ? 1 : 0)
