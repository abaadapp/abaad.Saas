// التحويلُ والرجوع بمفتاح nginx واحد: جلسةٌ واحدة مفتوحة، وبيعٌ في كلّ مرحلة، وطلباتٌ لا تنقطع أثناء التبديل
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const at = 'http://127.0.0.1:8701', w = readFileSync(process.env.HOME + '/work/satest3/abaad-node-test/config/test-password.txt', 'utf8').trim()
const psql = (s) => execFileSync(process.env.PSQL, ['-h', '127.0.0.1', '-p', '54400', '-U', 'abaad_poc', '-d', 'abaad_node_test3', '-Atc', s], { encoding: 'utf8' }).trim()
class V { c = {}; async go(p, o = {}) { const r = await fetch(at + p, { redirect: 'manual', ...o, headers: { 'cookie': Object.entries(this.c).map(([k, v]) => `${k}=${v}`).join('; '), ...(this.c['XSRF-TOKEN'] ? { 'x-xsrf-token': decodeURIComponent(this.c['XSRF-TOKEN']) } : {}), ...(o.headers ?? {}) } }); for (const x of r.headers.getSetCookie()) { const [k, ...v] = x.split(';')[0].split('='); this.c[k] = v.join('=') } return { s: r.status, by: r.headers.get('x-backend'), to: r.headers.get('location'), body: Buffer.from(await r.arrayBuffer()) } }
  post(p, b) { return this.go(p, { method: 'POST', headers: { 'content-type': 'application/json', 'accept': 'application/json' }, body: JSON.stringify(b) }) } }
const boss = new V(), till = new V(); for (const [v, e] of [[boss, 'admin_a@poc.test'], [till, 'cashier_a@poc.test']]) { await v.go('/login'); const r = await v.post('/login', { email: e, password: w }); if (r.s >= 400) throw new Error('login ' + r.s + r.body.toString().slice(0, 200)) }
const start = Number(psql('select coalesce(max(id),0) from orders')), good = JSON.parse(psql("select json_agg(x) from (select p.id, p.name from products p join branch_stocks b on b.product_id = p.id where p.business_id = 1 and b.quantity > 100 and p.active limit 3) x")); let bad = 0
const say = (ok, t) => { if (!ok) bad++; console.log(`${ok ? '✓' : '✗'} ${t}`) }
const stage = async (name) => {
  const a = await boss.go('/admin/orders'), b = await till.go('/pos'), s = await boss.go('/admin/settings'), no = await till.go('/admin/employees')
  say(a.s === 200 && a.by === name && s.s === 200 && b.s < 400, `${name}: الجلسةُ نفسُها بلا دخولٍ جديد (الطلبات ${a.s}، الصندوق ${b.s}، الإعدادات ${s.s})`); say(no.s === 403, `${name}: الكاشير ممنوعٌ من الموظّفين (${no.s})`)
  const uuid = crypto.randomUUID(), sale = { items: [{ id: good[0].id, name: good[0].name, qty: 2 }], payment_method: 'نقدي', client_uuid: uuid }
  const r = await boss.post('/pos/checkout', sale), again = await boss.post('/pos/checkout', sale); say(r.s === 200 && again.s === 200, `${name}: بيعٌ (${r.s}) وإعادتُه بالمعرّف نفسه (${again.s})`); if (r.s !== 200) console.log(r.body.toString().slice(0, 200))
  last.push(uuid); return a }
const stock = () => Number(psql(`select sum(quantity) from branch_stocks where product_id = ${good[0].id}`)), before = stock(), from = Number(psql('select coalesce(max(id),0) from inventory_movements'))
const last = [], swap = async (to, ok = 200) => { let n = 0; const errs = {}, who = {}; let run = true; const v = new V(); Object.assign(v.c, boss.c); const loop = Promise.all([1, 2, 3].map(async () => { while (run) { const r = await v.go('/admin/orders').catch((e) => ({ s: e.cause?.code ?? e.message })); n++; who[r.by] = (who[r.by] ?? 0) + 1; if (r.s !== ok) errs[r.s] = (errs[r.s] ?? 0) + 1 } }))
  await new Promise((z) => setTimeout(z, 700)); const t = Date.now(); execFileSync('bash', [process.env.HOME + '/work/satest3/ngx/to.sh', to]); const took = Date.now() - t; await new Promise((z) => setTimeout(z, 1500)); run = false; await loop
  say(!Object.keys(errs).length, `التبديلُ إلى ${to} في ${took} م.ث وتحته ${n} طلبًا (${JSON.stringify(who)})، أخطاء ${JSON.stringify(errs)}`) }
execFileSync('bash', [process.env.HOME + '/work/satest3/ngx/to.sh', 'laravel']); await new Promise((z) => setTimeout(z, 1000))
for (let i = 1; i <= 2; i++) { console.log(`— الدورة ${i}`); await stage('laravel'); await swap('node'); await stage('node'); const p = await boss.go('/admin/inventory/export-pdf?expected_business_id=1'); say(p.s === 200 && p.body.subarray(0, 4).toString() === '%PDF', `node: ورقةُ PDF (${p.s})`); await swap('laravel') } await stage('laravel')
const mine = `(select id from orders where id > ${start})`
say(psql(`select count(*) || '/' || count(distinct client_uuid) || '/' || count(distinct number) from orders where id > ${start}`) === '5/5/5', `خمسُ بيعات، بلا تكرارٍ ولا رقمٍ مكرّر: ${psql(`select string_agg(number, ' ' order by id) from orders where id > ${start}`)}`)
say(psql(`select count(*) from (select l.journal_entry_id from journal_lines l join journal_entries e on e.id = l.journal_entry_id group by 1 having abs(sum(debit - credit)) > 0.0005) z`) === '0', 'كلُّ القيود متوازنة')
const shape = psql(`select string_agg(distinct t, ' | ') from (select (select string_agg(a.system_key || ':' || l.debit || '/' || l.credit, ',' order by a.system_key, l.debit) from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id where e.sourceable_id = o.id and e.sourceable_type like '%Order') t from orders o where o.id > ${start}) x`); say(!shape.includes(' | '), `قيدُ البيعة نفسُه في النظامين: ${shape.slice(0, 160)}`)
const now = stock(), moves = psql(`select string_agg(quantity || ' ' || type, ', ' order by id) from inventory_movements where id > ${from}`)
say(before - now === 10 && psql(`select count(*) from inventory_movements where id > ${from}`) === '5', `المخزون: ${before} ← ${now} (خمسُ بيعاتٍ بقطعتين)، وخمسُ حركات: ${moves}`)
say(psql(`select (p.quantity = (select sum(quantity) from branch_stocks b where b.product_id = p.id))::text from products p where id = ${good[0].id}`) === 'true', 'رصيدُ الصنف يساوي مجموعَ فروعه')
await boss.post('/logout', {}); await swap('node', 302); const out = await boss.go('/admin/orders'); say(out.s === 302 && new URL(out.to, at).pathname === '/', `خروجٌ من Laravel يراه Node (${out.s} ${out.to})`); execFileSync('bash', [process.env.HOME + '/work/satest3/ngx/to.sh', 'laravel'])
console.log(bad ? `FAIL ${bad}` : 'PASS  تمرينُ التحويل والرجوع')
