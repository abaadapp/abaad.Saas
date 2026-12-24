// يقيس مصدر فرق Max-Age المتقطّع في T4B K-csrf (7199 مقابل 7200): 400 طلبًا إلى كلّ خادم بالجلسة نفسها ويعدّ قيم Max-Age وExpires−Date.
// الاستنتاج المطلوب إثباته: Node ثابت (7200 دائمًا)، وLaravel يعطي أحيانًا 7199 — لأنّ Symfony يحسب Max-Age = expire − time() لحظة كتابة الرأس
// بينما expire حُسب لحظة إنشاء الكعكة؛ فإن تخلّلتهما نقطة ثانية داخل طلب Laravel نفسه نقص واحدًا. الفرق ليس بين الطلبين بل داخل طلب Laravel.
import { login, L, N } from '../t2/lib.mjs'
const jar = await login('admin_a')
const ver = JSON.parse((await (await fetch(L + '/login')).text()).match(/data-page="app" type="application\/json">(.*?)<\/script>/s)[1]).version
const ask = async (base) => {
  const r = await fetch(base + '/admin/branches', { headers: { Cookie: jar.ck(), Accept: 'text/html, application/xhtml+xml', 'X-Inertia': 'true', 'X-Requested-With': 'XMLHttpRequest', 'X-Inertia-Version': base === L ? ver : '1' }, redirect: 'manual' })
  const c = r.headers.getSetCookie().find((x) => x.startsWith('XSRF-TOKEN=')) ?? ''
  const p = Object.fromEntries(c.split(';').slice(1).map((x) => x.trim().split('=')))
  return { maxAge: Number(p['Max-Age']), life: Math.round((Date.parse(p.expires ?? p.Expires) - Date.parse(r.headers.get('date'))) / 1000) }
}
const N_REQ = Number(process.argv[2] ?? 400), tally = { laravel: {}, node: {}, laravelLife: {}, nodeLife: {} }
for (let i = 0; i < N_REQ; i++) for (const [name, base] of [['laravel', L], ['node', N]]) { const x = await ask(base); tally[name][x.maxAge] = (tally[name][x.maxAge] ?? 0) + 1; tally[name + 'Life'][x.life] = (tally[name + 'Life'][x.life] ?? 0) + 1 }
console.log(JSON.stringify(tally))
const nodeStable = Object.keys(tally.node).length === 1
console.log(`Node Max-Age ثابت: ${nodeStable}؛ Laravel: ${JSON.stringify(tally.laravel)}`)
process.exit(nodeStable ? 0 : 1)
