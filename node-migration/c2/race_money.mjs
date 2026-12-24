// C2 — المالُ بعد تعديلاتٍ متزامنة على فاتورةٍ واحدة، على النظامين الحيّين: لا تكرارَ ولا فقدانَ ولا بيسةَ في الضريبة والقيود والمخزون.
//   node c2/race_money.mjs [--rounds 6] [--only نمط]     (قاعدةٌ مبذورة ببذور C2؛ تُكتب فيها فواتير)     يخرج 1 عند أيّ خلل
// كلُّ سباقٍ يُحكم بمرجعٍ لا سباقَ فيه: فاتورةٌ مطابقة على Laravel تُعاد عليها التعديلاتُ المقبولةُ نفسُها واحدًا بعد واحد، ثمّ تُقارَن الفاتورتان حقلًا حقلًا.
import { execFileSync, spawn } from 'node:child_process'
import { resolve } from 'node:path'
import { L, N, q, db, jarOf, dropJar, fetchPage, sleep } from '../auto/lib.mjs'
const opt = (f, d) => { const i = process.argv.indexOf(f); return i < 0 ? d : process.argv[i + 1] }, ROUNDS = Number(opt('--rounds', 6)), ONLY = new RegExp(opt('--only', '.'))
const PHPF = resolve(import.meta.dirname, 't3d_race.php'), KINDS = ['plain', 'coupon', 'points']
const id = async (sku) => Number((await q('select id from products where business_id = 1 and sku = $1', [sku]))[0].id), EXTRA = await id('C2-STEM'), SWAP = await id('C2-BAISA')
// ── التعديلات ──
// الفاتورةُ مدفوعة: ما نقص يُردّ نقدًا وما زاد يُحصَّل بطاقةً، في اللحظة نفسها
const R = 'تصحيحٌ في سباق', BACK = { settle: 'refunded', payment_method: 'نقدي' }, MORE = { settle: 'collected', payment_method: 'بطاقة' }, Q = (i, n) => ({ name: `بند${i}←${n}`, method: 'PUT', url: (o) => `/items/${o.items[i]}`, body: { quantity: n, reason: R, ...BACK }, kind: 'بند', item: i, after: n })
const A = (n) => ({ name: `إضافة←${n}`, method: 'PUT', url: (o) => `/items/${o.items[0]}/addons/${o.addon}`, body: { quantity: n, reason: R, ...BACK }, kind: 'إضافة', after: n })
const S = (n) => ({ name: `+صنف×${n}`, method: 'POST', url: () => '/items', body: { product_id: EXTRA, qty: n, reason: R, ...MORE }, kind: 'صنف مضاف', after: n })
const W = (i, n) => ({ name: `استبدال${i}×${n}`, method: 'POST', url: (o) => `/items/${o.items[i]}/replace`, body: { product_id: SWAP, qty: n, reason: R, ...BACK }, kind: 'صنف مستبدل', after: n })
const X = () => ({ name: 'إلغاء', method: 'DELETE', url: () => '', body: { reason: R }, cancel: true })
/** min/max: كم تعديلًا يجوز أن يُقبل؛ وما لا سببَ لرفضه يجب أن يقع كلُّه */
const MINE = ['بند', 'إضافة', 'صنف مضاف', 'صنف مستبدل']
const CASES = [['بندان معًا', [Q(0, 4), Q(1, 2)], 2, 2], ['البندُ نفسه بكمّيّتين', [Q(0, 5), Q(0, 3)], 1, 2], ['الطلبُ نفسه مرّتين', [Q(1, 3), Q(1, 3)], 1, 1], ['بندٌ وإضافتُه', [Q(1, 5), A(2)], 2, 2], ['بندٌ وصنفٌ يُضاف', [Q(2, 3), S(3)], 2, 2], ['بندٌ واستبدالُ غيره', [Q(0, 6), W(3, 4)], 2, 2], ['بندٌ وإلغاء', [Q(1, 4), X()], 1, 2], ['حذفُ بندٍ وتعديلُ آخر', [Q(2, 0), Q(3, 1)], 2, 2], ['خمسةٌ معًا', [Q(0, 3), Q(1, 6), Q(2, 1), A(1), S(2)], 5, 5]].filter(([n]) => ONLY.test(n))
const jars = []; for (let i = 0; i < 5; i++) { dropJar('admin_a'); jars.push(await jarOf('admin_a')); await sleep(1100) } // جلسةٌ لكلّ يد
/** يرسل ويقرأ ما قيل للمستخدم: نجاحٌ أو رسالةُ رفض */
async function send(base, jar, o, op) {
  const r = await fetch(`${base}/admin/orders/${o.number}${op.url(o)}`, { method: op.method, redirect: 'manual', headers: { Cookie: jar.ck(), Accept: 'text/html', 'Content-Type': 'application/json', Referer: L + '/admin/branches', 'X-XSRF-TOKEN': decodeURIComponent(jar.c['XSRF-TOKEN']) }, body: JSON.stringify(op.body) }); await r.arrayBuffer()
  const p = (await fetchPage(L, jar, '/admin/branches', { xhr: true })).page?.props, errors = Object.values(p?.errors ?? {}).flat().join(' ')
  return { status: r.status, ok: r.status < 400 && !errors && p?.flash?.toast?.type === 'success', said: errors || (p?.flash?.toast?.msg ?? '—') }
}
const stockNow = async () => Object.fromEntries((await q("select s.branch_id || ':' || s.product_id k, s.quantity::int n from branch_stocks s where s.business_id = 1 union all select 'صنف:' || id, quantity::int from products where business_id = 1")).map((r) => [r.k, r.n]))
const wallet = async () => Number((await q("select coalesce(sum(points), 0)::int n from customers where business_id = 1 and name = 'عميل السباق'"))[0].n)
const diff = (a, b) => Object.fromEntries(Object.keys({ ...a, ...b }).filter((k) => (a[k] ?? 0) !== (b[k] ?? 0)).sort().map((k) => [k, (b[k] ?? 0) - (a[k] ?? 0)]))
/** قيودُ الفاتورة وقيودُ تسوية فروقها (مصدرُها حركةُ النقد) */
const OWN = `((e.sourceable_type = 'App\\Models\\Order' and e.sourceable_id = $1) or (e.sourceable_type = 'App\\Models\\Transaction' and e.sourceable_id in (select id from transactions where order_id = $1)))`
/** حالُ الفاتورة ماليًّا، بلا معرّفاتٍ ولا أوقات */
async function state(o) {
  const [order] = await q('select status, subtotal, discount, coupon_discount, tax, total, redeemed_points, points_earned, payment_status, balance_due from orders where id = $1', [o.id])
  const items = await q('select name, quantity::int, price, total, addons_total from order_items where order_id = $1 order by name, quantity', [o.id]), adds = await q('select a.name, a.quantity::int, a.total from order_item_addons a join order_items i on i.id = a.order_item_id where i.order_id = $1 order by 1', [o.id])
  const E = `from journal_entries e join journal_lines l on l.journal_entry_id = e.id join accounts a on a.id = l.account_id where ${OWN}`
  const books = Object.fromEntries((await q(`select a.code, (sum(l.debit) - sum(l.credit))::numeric(14,3)::text v ${E} and e.posted group by 1 having sum(l.debit) <> sum(l.credit) order by 1`, [o.id])).map((r) => [r.code, r.v]))
  const live = Object.fromEntries((await q(`select source, count(*)::int n from journal_entries e where ${OWN} and reverses_id is null and reversed_at is null group by 1 order by 1`, [o.id])).map((r) => [r.source, r.n]))
  const cash = await q('select kind, type, method, sum(amount)::text amount, sum(tax_amount)::text tax, count(*)::int n from transactions where order_id = $1 and deleted_at is null group by 1, 2, 3 order by 1, 2, 3', [o.id])
  const settled = await q('select kind, value_before, value_after, count(*)::int n from order_edits where order_id = $1 and not (kind = any($2)) group by 1, 2, 3 order by 1, 2, 3', [o.id, MINE])
  const points = await q('select type, sum(points)::int points, count(*)::int n from point_transactions where order_id = $1 group by 1 order by 1', [o.id])
  return { order, items, adds, books, live, cash, settled, points }
}
let pass = 0; const bad = [], tally = {}
const check = (tag, ok, detail) => (ok ? pass++ : bad.push(`${tag}: ${typeof detail === 'string' ? detail : JSON.stringify(detail).slice(0, 700)}`))
const b = (s) => BigInt(String(s).replace('.', ''))
const [shop] = await q('select order_notes_and_edits_enabled v from businesses where id = 1'), mode = await q("select id, value from settings where business_id = 1 and key = 'tax_mode'")
const setMode = async (v) => { await q("delete from settings where business_id = 1 and key = 'tax_mode'"); if (v) await q("insert into settings (business_id, key, value) values (1, 'tax_mode', $1)", [v]) }
try {
  await q('update businesses set order_notes_and_edits_enabled = true where id = 1')
  for (const [name, base] of [['Laravel', L], ['Node', N]]) for (const vat of ['exclusive', 'inclusive']) {
    await setMode(vat); const plan = CASES.flatMap((c) => Array.from({ length: ROUNDS / 2 }, (_, i) => [c, KINDS[i % 3]])), sold = JSON.parse(execFileSync('php', [PHPF, 'batch', JSON.stringify(plan.flatMap(([, k]) => [k, k]))], { encoding: 'utf8', maxBuffer: 1e8 }))
    for (const [i, [[what, ops, min, max], kind]] of plan.entries()) {
      const [o, twin] = [sold[2 * i], sold[2 * i + 1]], tag = `${name} ${vat} ${kind} «${what}» ${o.number}`, s0 = await stockNow(), w0 = await wallet()
      const said = await Promise.all(ops.map((op, k) => send(base, jars[k], o, op))); await sleep(30)
      const s1 = await stockNow(), w1 = await wallet(), edits = (await q('select id, kind, subject, qty_after::int n, order_total_before::text t0, order_total_after::text t1 from order_edits where order_id = $1 order by id', [o.id])).filter((e) => MINE.includes(e.kind)), yes = ops.filter((_, k) => said[k].ok), got = await state(o)
      check(`${tag} بلا خطأ خادم`, said.every((x) => x.status < 400), said); check(`${tag} عددُ المقبول`, yes.length >= min && yes.length <= max, said.map((x, k) => [ops[k].name, x.ok, x.said]))
      check(`${tag} لا رفضَ بحجّة الضريبة`, !said.some((x) => /إعداد الضريبة|VAT settings/.test(x.said)), said)
      // كلُّ مقبولٍ كُتب مرّةً، ولا يُكتب مرفوض
      const queue = yes.filter((x) => !x.cancel), order = []; for (const e of edits) { const k = queue.findIndex((x) => x.kind === e.kind && x.after === e.n); if (k < 0) { order.length = 0; break } order.push(queue.splice(k, 1)[0]) }
      check(`${tag} كلُّ مقبولٍ مكتوبٌ مرّةً ولا سواه`, order.length === edits.length && !queue.length, { edits, said }); check(`${tag} سلسلةُ الإجماليّات متّصلة`, edits.every((e, k) => !k || e.t0 === edits[k - 1].t1), edits)
      // المرجع: التعديلاتُ نفسُها بترتيب وقوعها، بلا سباق
      const t0 = await stockNow(), v0 = await wallet(); for (const op of [...order, ...yes.filter((x) => x.cancel)]) { const r = await send(L, jars[0], twin, op); check(`${tag} المرجعُ يقبل ${op.name}`, r.ok, r) } ; await sleep(30)
      const ref = await state(twin); for (const part of Object.keys(got)) check(`${tag} ${part}`, JSON.stringify(got[part]) === JSON.stringify(ref[part]), { سباق: got[part], مرجع: ref[part] })
      check(`${tag} المخزون`, JSON.stringify(diff(s0, s1)) === JSON.stringify(diff(t0, await stockNow())), { سباق: diff(s0, s1), مرجع: diff(t0, await stockNow()) })
      { const v1 = await wallet(); check(`${tag} رصيدُ نقاط العميل`, w1 - w0 === v1 - v0, { سباق: w1 - w0, مرجع: v1 - v0 }) }
      // وحسابٌ مستقلّ عن النظامين: البنودُ ← المجموع ← الإجماليّ ← الدفتر
      const x = got.order, gross = got.items.reduce((n, r) => n + b(r.price) * BigInt(r.quantity) + b(r.addons_total), 0n), cancelled = x.status === 'ملغي'
      check(`${tag} المجموعُ من البنود`, vat === 'inclusive' ? b(x.subtotal) + b(x.tax) === gross : b(x.subtotal) === gross, { gross: String(gross), x }); check(`${tag} الإجماليّ`, b(x.total) === b(x.subtotal) - b(x.discount) + b(x.tax), x)
      const code = Object.fromEntries((await q("select system_key k, code from accounts where business_id = 1 and system_key = 'tax_payable'")).map((r) => [r.k, r.code]))
      check(`${tag} ضريبةُ الدفتر`, -b(got.books[code.tax_payable] ?? '0.000') === (cancelled ? 0n : b(x.tax)), { books: got.books, x }); check(`${tag} ما بقي من المال في الدفتر = إجماليُّ الفاتورة`, Object.entries(got.books).filter(([k]) => /^1[12]/.test(k)).reduce((n, [, v]) => n + b(v), 0n) === (cancelled ? 0n : b(x.total)), { books: got.books, x })
      check(`${tag} لا ذمّةَ على العميل ولا له`, !('1300' in got.books), got.books); check(`${tag} الدفترُ متوازن`, Object.values(got.books).reduce((n, v) => n + b(v), 0n) === 0n, got.books); if (cancelled) check(`${tag} الملغاةُ بلا أثر`, !Object.keys(got.books).length, got.books)
      const t = (tally[`${name} «${what}»`] ??= { سباقات: 0, مقبول: 0, مرفوض: 0 }); t.سباقات++; t.مقبول += yes.length; t.مرفوض += ops.length - yes.length
    }
  }
  // الترتيبُ المجبَر: إلغاءٌ حُمّلت فاتورتُه ثمّ انتظر قفلَها حتّى ثُبّت تعديلُ بند. لا يقع بالصدفة إلّا نادرًا (بلّغ عنه C8، ج٨-٨)
  if (ONLY.test('إلغاءٌ ينتظر تعديلًا')) for (const [name, base] of [['Laravel', L], ['Node', N]]) for (const kind of [...KINDS, 'allpoints']) {
    await setMode('exclusive'); const [o, twin] = JSON.parse(execFileSync('php', [PHPF, 'batch', JSON.stringify([kind, kind])], { encoding: 'utf8' })), tag = `${name} ${kind} «إلغاءٌ ينتظر تعديلًا» ${o.number}`
    const w0 = await wallet(), hold = spawn('php', [PHPF, 'holdorder', o.number, String(o.items[1]), '2']); let said = ''; await new Promise((ok) => hold.stdout.on('data', (x) => { said += x; if (said.includes('held')) ok() })); const done = new Promise((ok) => hold.on('close', ok)), x = await send(base, jars[1], o, X()); await done; await sleep(50)
    const w1 = await wallet(); check(`${tag} وقعا`, x.ok && said.includes('ok'), [x, said]); for (const op of [Q(1, 2), X()]) { const r = await send(L, jars[0], twin, op); check(`${tag} المرجع ${op.name}`, r.ok, r) } ; await sleep(50)
    const w2 = await wallet(), got = await state(o), ref = await state(twin); for (const part of Object.keys(got)) check(`${tag} ${part}`, JSON.stringify(got[part]) === JSON.stringify(ref[part]), { سباق: got[part], مرجع: ref[part] }); check(`${tag} رصيدُ نقاط العميل`, w1 - w0 === w2 - w1, { سباق: w1 - w0, مرجع: w2 - w1 })
  }
  const [all] = await q("select (coalesce(sum(l.debit), 0) - coalesce(sum(l.credit), 0))::text d from journal_lines l join journal_entries e on e.id = l.journal_entry_id where e.business_id = 1 and e.posted"); check('ميزانُ المتجر كلِّه', b(all.d) === 0n, all)
} finally { await q('update businesses set order_notes_and_edits_enabled = $1 where id = 1', [shop.v]); await setMode(mode[0]?.value ?? null) }
console.table(tally); for (const x of bad.slice(0, 25)) console.log('✗', x)
await db.end(); console.log(`${bad.length ? 'FAIL' : 'PASS'}  [c2-race] ${pass} فحصًا صحيحًا، ${bad.length} خللًا`); process.exit(bad.length ? 1 : 0)
