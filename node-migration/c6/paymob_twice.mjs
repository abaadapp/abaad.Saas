// C6 — دفعةُ Paymob تُسجَّل مرّةً واحدة مهما وصل إشعارُها، بحكمٍ مطلقٍ على القاعدة لا بمقارنة النظامين. كلُّ شيءٍ محلّيّ: إشعاراتٌ وهميّةٌ موقَّعةٌ بسرٍّ وهميّ، ولا يخرج نداء.
//   node c6/paymob_twice.mjs [--rounds=12] [--kills=10]
//   ١) الإشعارُ نفسُه إلى Laravel وNode معًا في اللحظة نفسها   ٢) يُقتل خادمُ Node وسطَ المعالجة ثمّ يُعاد الإشعار   ٣) إشعارٌ مع تحصيلٍ يدويّ بالباقي معًا   ٤) عمليّةٌ واحدةٌ على رابطين معًا   ٥) عمليّتان على رابطٍ واحد معًا
import { execSync } from 'node:child_process'
import { readlinkSync } from 'node:fs'
import { setTimeout as wait } from 'node:timers/promises'
import { audit } from './amounts.mjs'
import { restart } from './node.mjs'
import { xsrf } from './runner.mjs'
import { notice } from './scenarios.mjs'
import { POC } from './lib.mjs'
import { actor, fetchPage, id, L, N, q, state, world } from './world.mjs'
const arg = (n, d) => Number(process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d)
const send = (base, step) => fetchPage(base, null, step.path, { method: 'POST', body: JSON.stringify(step.body), headers: { 'Content-Type': 'application/json', Accept: 'application/json' } }).then((r) => r.status, () => 0)
const pids = () => execSync('pgrep -f "ace serve|bin/server.ts" || true', { encoding: 'utf8' }).split('\n').filter(Boolean).filter((p) => { try { return readlinkSync(`/proc/${p}/cwd`).startsWith(POC + '/') } catch { return false } })
let bad = 0, n = 0
const top = {}, TABLES = ['customer_payments', 'customer_payment_allocations', 'journal_entries', 'journal_lines', 'transactions', 'point_transactions']
const say = (name, faults, note = '') => { n++; if (faults.length) bad++; console.log(`${faults.length ? 'FAIL' : 'PASS'}  ${name}${note ? ` [${note}]` : ''}${faults.map((f) => '\n   ✗ ' + f).join('')}`) }
/** ما كُتب منذ اللقطة، ومعه حكمُ amounts.mjs على كلّ مبلغ */
async function verdict({ payments, amount = null, more = [] }) {
  const born = async (t) => (await q(`select * from ${t} where id > $1 order by id`, [top[t]]))
  const rows = Object.fromEntries(await Promise.all(TABLES.map(async (t) => [t, { inserted: await born(t), updated: [] }])))
  rows.customer_payment_links = { inserted: await q('select * from customer_payment_links where provider_transaction_id is not null'), updated: [] }
  const faults = await audit(rows), paid = rows.customer_payments.inserted.filter((p) => p.method === 'Paymob')
  if (paid.length !== payments) faults.push(`تحصيلاتُ Paymob ${paid.length} والمتوقَّع ${payments}`)
  if (new Set(paid.map((p) => p.external_reference)).size !== paid.length) faults.push('عمليّةٌ واحدةٌ بتحصيلين')
  if (amount !== null && paid.some((p) => Number(p.amount) !== amount)) faults.push(`المبلغُ ${paid.map((p) => p.amount)} والمتوقَّع ${amount}`)
  const entries = rows.journal_entries.inserted.filter((e) => e.sourceable_type === 'App\\Models\\CustomerPayment' && paid.some((p) => Number(p.id) === Number(e.sourceable_id)))
  if (entries.length !== paid.length) faults.push(`القيودُ ${entries.length} والتحصيلاتُ ${paid.length}`)
  const earned = rows.point_transactions.inserted.filter((p) => p.type === 'earn'), keys = earned.map((p) => p.source_key)
  if (new Set(keys).size !== keys.length) faults.push('نقاطٌ مُنحت مرّتين')
  for (const m of more) faults.push(...(await m(rows)))
  return faults
}
const loyal = async () => { await q("delete from settings where business_id = 1 and key in ('loyalty_enabled', 'loyalty_earn_rate')"); await q("insert into settings (business_id, key, value) values (1, 'loyalty_enabled', '1'), (1, 'loyalty_earn_rate', '5')"); await q('update plans set capabilities = \'["loyalty"]\'') }
const fresh = async () => { await state.restoreBaseline(); await loyal(); await q("delete from cache where key like '%:timer' or value ~ '^i:'") }
await world(['admin_a', 'accountant_a'], async () => {
  const link = id.link.part, amount = 100
  for (const t of TABLES) top[t] = Number((await q(`select coalesce(max(id), 0) as m from ${t}`))[0].m)
  for (let r = 1; r <= arg('rounds', 12); r++) {
    await fresh(); const step = notice(link, { id: 880000 + r }), many = 2 + (r % 5)
    const got = await Promise.all(Array.from({ length: many * 2 }, (_, i) => send(i % 2 ? L : N, step)))
    say(`${many} إلى Laravel و${many} إلى Node معًا — ${r}`, await verdict({ payments: 1, amount }), String(got))
  }
  for (let r = 1; r <= arg('kills', 10); r++) {
    await fresh(); const step = notice(link, { id: 890000 + r }), first = send(N, step)
    await wait(r * 9 - 5); for (const p of pids()) try { process.kill(Number(p), 'SIGKILL') } catch { /* انتهى */ }
    const died = await first; await wait(150)
    const middle = await q("select status, provider_transaction_id t from customer_payment_links where id = $1", [link.id]), half = await verdict({ payments: middle[0].t ? 1 : 0 })
    if (!(await restart())) throw new Error('الخادمُ لم يُقلع')
    const again = [await send(N, step), await send(N, step)]
    say(`قُتل الخادمُ بعد ${r * 9 - 5}ms ثمّ أُعيد الإشعار`, [...half.map((f) => 'بعد القتل: ' + f), ...(await verdict({ payments: 1, amount }))], `${died || 'انقطع'}؛ ${middle[0].t ? 'كُتب كلُّه' : 'لم يُكتب شيء'}؛ ثمّ ${again}`)
  }
  for (let r = 1; r <= 6; r++) {
    await fresh(); const jar = await actor(r % 2 ? 'admin_a' : 'accountant_a'), base = r % 2 ? N : L
    const cash = fetchPage(base, jar, '/admin/customer-payments', { xhr: true, method: 'POST', headers: { 'Content-Type': 'application/json', 'X-XSRF-TOKEN': xsrf(jar), Referer: L + '/admin/dashboard' }, body: JSON.stringify({ customer_id: id.customer.hotel, customer_invoice_id: id.invoice.today, amount: 210, method: 'نقدي', occurred_at: id.today, request_key: `00000000-0000-4000-8000-00000000f${100 + r}` }) }).then((x) => x.status)
    const got = await Promise.all([send(r % 2 ? L : N, notice(link, { id: 900000 + r })), cash])
    say(`إشعارٌ وتحصيلٌ نقديّ بالباقي معًا على نظامين — ${r}`, await verdict({ payments: 1, amount, more: [async () => { const [{ t }] = await q("select coalesce(sum(a.amount), 0)::float t from customer_payment_allocations a join customer_payments p on p.id = a.customer_payment_id where a.customer_invoice_id = $1 and p.cancelled_at is null", [id.invoice.today]); return t <= 210.0005 ? [] : [`خُصّص ${t} لفاتورةٍ باقيها 210`] }] }), String(got))
  }
  for (let r = 1; r <= 4; r++) {
    await fresh(); await q("update customer_payment_links set status = 'pending', provider_transaction_id = null, expires_at = '2027-06-01' where id in ($1, $2)", [link.id, id.link.free.id])
    const got = await Promise.all([send(N, notice(link, { id: 910000 + r })), send(r % 2 ? L : N, notice(id.link.free, { id: 910000 + r }))])
    say(`عمليّةٌ واحدةٌ على رابطين معًا — ${r}`, await verdict({ payments: 1 }), String(got))
  }
  for (let r = 1; r <= 4; r++) {
    await fresh(); const got = await Promise.all([send(N, notice(link, { id: 920000 + r })), send(L, notice(link, { id: 930000 + r }))])
    say(`عمليّتان مختلفتان على رابطٍ واحد معًا — ${r}`, await verdict({ payments: 1, amount, more: [async () => { const [l] = await q('select meta from customer_payment_links where id = $1', [link.id]); const m = typeof l.meta === 'string' ? JSON.parse(l.meta) : l.meta; return m?.extra_transactions?.length === 1 ? [] : ['العمليّةُ الثانية لم تُحفظ للمراجعة'] }] }), String(got))
  }
  // الدفعةُ وعمليّةُ ردِّها ووسمُها معًا، موزّعةً على النظامين: تحصيلٌ واحدٌ بعمليّة الدفعة، والردُّ بمبلغه والوسمُ لا يضيعان
  for (let r = 1; r <= 12; r++) {
    await fresh(); const no = 940000 + r, three = [notice(link, { id: no }), notice(link, { id: 950000 + r, has_parent_transaction: true }), notice(link, { id: no, is_refunded: true })]
    const got = await Promise.all([...three, ...(r % 3 ? [] : three)].map((step, i) => send(r >> (i % 3) & 1 ? L : N, step)))
    say(`الدفعةُ وردُّها ووسمُها معًا على نظامين — ${r}`, await verdict({ payments: 1, amount, more: [async (rows) => {
      const [l] = await q('select status, provider_transaction_id as t, meta from customer_payment_links where id = $1', [link.id]), m = typeof l.meta === 'string' ? JSON.parse(l.meta) : (l.meta ?? {}), faults = []
      if (l.status !== 'paid' || l.t !== String(no) || rows.customer_payments.inserted.some((p) => p.method === 'Paymob' && p.external_reference !== String(no))) faults.push(`سُجّلت بغير عمليّة الدفعة: ${l.status} ${l.t}`)
      if (JSON.stringify(m.provider_refunds) !== JSON.stringify({ [950000 + r]: 100000 }) || m.provider_refund !== 'refunded' || m.extra_transactions) faults.push('خبرُ الردّ ضاع أو تضاعف: ' + JSON.stringify(m))
      return faults
    }] }), String(got))
  }
})
console.log(`${bad ? 'FAIL' : 'PASS'}  [c6] دفعةُ Paymob مرّةً واحدة — ${n} جولة، ${bad} مخالفة`)
process.exit(bad ? 1 : 0)
