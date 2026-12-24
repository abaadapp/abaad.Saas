// C8 — التزامنُ على المال: كلُّ زوجٍ يُرسل معًا مرّاتٍ، ونتيجتُه (كلُّ جدولٍ وحالاتُ الردود) يجب أن تساوي نتيجةَ أحد الترتيبين المتتابعين على النظام نفسِه؛
// ومعها ما لا يُكسر أبدًا: لا قبضَ فوق الفاتورة، ولا قيدان لمصدرٍ حيّ، ولا دخلَ ثانٍ، والدفترُ متوازن.   node c8/races.mjs [بادئة] [--rounds=6] [--shard=1/3] [--node: بلا Laravel]
import { loose, side } from './runner.mjs'
import { collectOf, UNBILLED } from './scenarios_money.mjs'
import { id, L, N, q, world } from './world.mjs'
const flag = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', rounds = Number(flag('rounds', 6)), [part, parts] = flag('shard', '1/1').split('/').map(Number)
const LAWS = {
  'قبضٌ فوق الفاتورة': "select i.id from customer_invoices i join customer_payment_allocations a on a.customer_invoice_id = i.id join customer_payments p on p.id = a.customer_payment_id and p.cancelled_at is null where i.id > 0 group by i.id, i.total having sum(a.amount) > i.total + 0.0005",
  'مفتاحٌ بتحصيلين': 'select request_key from customer_payments where request_key is not null group by business_id, request_key having count(*) > 1',
  'قيدان حيّان لتحصيل': "select sourceable_id from journal_entries where sourceable_type = 'App\\Models\\CustomerPayment' and reversed_at is null and reverses_id is null group by sourceable_id, source having count(*) > 1",
  'دخلان لطلب': "select order_id from transactions where order_id is not null and type = 'دخل' and kind is null and deleted_at is null group by order_id having count(*) > 1",
  'مرتجعٌ بأكثرَ من بيعته': "select r.order_id from boutique_returns r join order_items i on i.id = r.order_item_id group by r.order_id, i.id, i.quantity having sum(r.quantity) > i.quantity + coalesce(sum(r.quantity) filter (where r.source = 'quantity'), 0)",
  'بندٌ على ورقتين أو ورقتان لشهر': "select boutique_id from boutique_settlements where kind = 'settlement' and covered_to::date = current_date group by business_id, boutique_id, period having count(*) > 1",
  'فاتورتان حيّتان لطلب': "select l.order_id from customer_invoice_orders l join customer_invoices i on i.id = l.customer_invoice_id where i.status <> 'ملغاة' group by l.order_id having count(*) > 1",
  'قيدٌ غيرُ متوازن': 'select journal_entry_id from journal_lines group by 1 having abs(sum(debit) - sum(credit)) > 0.0005',
  'رقمان لتحصيل': 'select number from customer_payments group by business_id, number having count(*) > 1',
}
const pairs = () => {
  const C = collectOf(id), n = (k) => id[`n_p-${k}`] ?? id[`n_${k}`], k2 = { request_key: 'key-2' }, cancel = (k) => ({ path: `/admin/orders/${n(k)}`, method: 'DELETE', from: '/admin/orders' }), to = (k, status) => ({ path: `/admin/orders/${n(k)}/status`, method: 'POST', body: { status }, from: '/admin/orders' }), board = (k, status) => ({ path: `/admin/preparation/${n(k)}/move`, method: 'POST', body: { status }, from: '/admin/preparation' })
  return [
    ['الضغطةُ نفسُها', [C('credit'), C('credit')]], ['قابضان بمفتاحين', [C('credit'), C('credit', k2)]], ['قابضان لجزأين مطابقين', [C('credit', { amount: 1 }), C('credit', { amount: 1, ...k2 })]], ['قابضان لجزأين مختلفين', [C('credit', { amount: 2 }), C('credit', { amount: 1.5, ...k2 })]],
    ['الضغطةُ نفسُها بلا فاتورة', [C('credit'), C('credit')], UNBILLED], ['قابضان بلا فاتورة', [C('credit'), C('credit', k2)], UNBILLED],
    ['قبضٌ وحذف', [C('credit'), cancel('credit')]], ['قبضٌ وإلغاء', [C('credit', { amount: 1 }), to('credit', 'ملغي')]], ['قبضٌ وإلغاءٌ من اللوحة', [C('credit'), board('credit', 'ملغي')]], ['قبضٌ وحذفٌ بلا فاتورة', [C('credit'), cancel('credit')], UNBILLED],
    ['قبضٌ وتسليم', [C('credit'), to('credit', 'تم التسليم')]], ['قبضُ طلبين لعميلٍ واحد', [C('credit'), C('creditwalk', k2)]], ['إلغاءان من بابين', [to('credit', 'ملغي'), cancel('credit')]], ['قبضٌ وتحصيلُ فاتورته', [C('credit'), { path: '/admin/customer-payments', method: 'POST', body: { request_key: 'key-9', customer_id: id.credit_customer, customer_invoice_id: id.credit_invoice, amount: 3.15, method: 'نقدي' }, from: '/admin/orders' }]],
    // تصحيحُ الفاتورة: مخزونٌ وردٌّ ونقاطٌ وقيود
    ...((today, item) => { const o = (k, rest, method, body) => ({ path: `/admin/orders/${n(k)}/${rest}`, method, body: { reason: 'سببٌ واضح', ...body }, from: '/admin/orders' }), back = { settle: 'refunded', payment_method: 'نقدي' }, qty = (k, quantity, more = back) => o(k, `items/${item(k)}`, 'PUT', { quantity, ...more }), swap = (k, g, q) => o(k, `items/${item(k)}/replace`, 'POST', { product_id: id[`g_${g}`], qty: q, settle: 'due' }), rest = (k) => o(k, 'balance', 'POST', { payment_method: 'نقدي' }), more = (k) => o(k, 'items', 'POST', { product_id: id.g_box, qty: 1, settle: 'due' })
      return [['تصحيح: إنقاصان', [qty('s-box', 1), qty('s-box', 2)]], ['تصحيح: إنقاصٌ وحذفُ الطلب', [qty('s-box', 1), cancel('s-box')]], ['تصحيح: إنقاصٌ واستبدال', [qty('s-box', 1), swap('s-box', 'flower', 1)]], ['تصحيح: استبدالان', [swap('s-box', 'mixed', 3), swap('s-box', 'flower', 1)]], ['تصحيح: صنفٌ يُضاف وإنقاص', [more('s-box'), qty('s-box', 1)]], ['تصحيح: الباقي مرّتين', [rest('q-due'), rest('q-due')]], ['تصحيح: الباقي وإنقاص', [rest('q-due'), qty('q-due', 3)]], ['تصحيح: وسيلةٌ وإنقاص', [o('s-box', 'payment', 'PUT', { payment_method: 'بطاقة' }), qty('s-box', 1)]]].map(([name, two]) => [name, two, today])
    })(["update orders set ordered_at = date_trunc('day', now() at time zone 'Asia/Muscat') + interval '5 seconds' where client_uuid like 'c8-%'"], (k) => (id[`i_${k}`] ?? id[`i_p-${k}`])[0]),
    // قطعُ البوتيك في المتجر 5
    ...((n5, item, note, check) => { const gone = (k, body) => ({ path: `/admin/orders/${n5(k)}`, method: 'DELETE', body, from: '/admin/orders' }), post = (k, rest, body) => ({ path: `/admin/orders/${n5(k)}/${rest}`, method: 'POST', body, from: '/admin/orders' }), take = (sellable, damaged) => post('sheetgone2', 'boutique-returns', { note, sellable, damaged }), answer = (sellable, lost) => post('unsure', 'boutique-checks', { check, remaining: 3, sellable, damaged: 0, lost }), settle = { path: `/admin/products/boutiques/${id.bq_b}/settle`, method: 'POST', body: { period: new Date(Date.now() + 4 * 3600e3).toISOString().slice(0, 7) }, from: '/admin/products/boutiques' }, ON = ["update settings set value = '2026-01-01T00:00:00+04:00' where business_id = 5 and key = 'accounting_policy.boutique_line_rounding'"], cod = post('credit', 'collect-on-delivery', { amount: 102.5, method: 'نقدي', request_key: 'key-b' })
      return [['بوتيك: إلغاءان على ورقة', [gone('sheet', { lines: { [item('sheet')]: { sellable: 3 } } }), gone('sheet')]], ['بوتيك: إلغاءان لباقة', [gone('duo', { pieces: { [id['due_b-duo'][0]]: { returned: 1 } } }), gone('duo')]], ['بوتيك: استلامان', [take(3, 0), take(2, 1)]], ['بوتيك: جوابان', [answer(3, 0), answer(1, 2)]], ['بوتيك: قبضٌ وإلغاء', [cod, gone('credit')]], ['بوتيك: قطعُ الباقة مرّتين', [post('unsurepair', 'boutique-pieces', { action: 'returned', pieces: { [id['due_b-unsurepair'][0]]: 2 } }), post('unsurepair', 'boutique-pieces', { action: 'lost', pieces: { [id['due_b-unsurepair'][0]]: 1 } })]], ['بوتيك: ورقتان معًا', [settle, settle], ON], ['بوتيك: ورقةٌ وإلغاء', [settle, gone('tripstay')], ON], ['بوتيك: ورقةٌ وإنقاص', [settle, { path: `/admin/orders/${n5('tripcut')}/items/${item('tripcut')}`, method: 'PUT', body: { quantity: 1, reason: 'رُدّت', settle: 'refunded', payment_method: 'نقدي' }, from: '/admin/orders' }], [...ON, "update orders set ordered_at = date_trunc('day', now() at time zone 'Asia/Muscat') + interval '5 seconds' where client_uuid like 'c8-b-trip%'", 'update businesses set order_notes_and_edits_enabled = true where id = 5']]].map(([name, two, before]) => [name, two, before, 'admin_e', /ورقةٌ/.test(name)])
    })((k) => id[`n_b-${k}`], (k) => id[`i_b-${k}`][0], id['back_b-sheetgone2'][0], id['check_b-unsure'][0]),
  ].filter(([name], i) => name.startsWith(want) && i % parts === part - 1)
}
/** أقربُ الترتيبين وما يفترق عنه: صفًّا صفًّا */
const nearest = (orders, out) => orders.map((o, i) => { const a = JSON.parse(o)[1], b = JSON.parse(out)[1], d = []; for (const t of new Set([...Object.keys(a), ...Object.keys(b)])) for (const kind of ['inserted', 'updated', 'deleted']) { const x = a[t]?.[kind] ?? [], y = b[t]?.[kind] ?? []; for (const v of y) if (!x.includes(v)) d.push([t, `+ ${t}.${kind} ${v}`]); for (const v of x) if (!y.includes(v)) d.push([t, `- ${t}.${kind} ${v}`]) } return { i, d } }).sort((a, b) => a.d.length - b.d.length)[0]
/**
 * عيبٌ في Laravel نفسه ينتظر قرارَ المالك (ج٨-٨): الإلغاءُ يقرأ إجماليَّ الطلب ونقاطَه قبل القفل، فيسحب نقاطَ ما رُدّ من قبل. يُعدّ وحدَه وبجداوله هذه لا غيرها،
 * ويُطبع كلَّ مرّة؛ وأيُّ جدولٍ آخر (القيودُ والمخزونُ والمعاملات) يُسقط.
 */
// [الاسم، الجداول، الترتيبُ الذي وقع فعلًا]؛ وفي الثاني أثرٌ في سجلّ التصحيح وحده: إجماليٌّ قديم بلا مال
const KNOWN = { 'تصحيح: إنقاصٌ وحذفُ الطلب': ['ج٨-٨', ['activity_logs', 'customers', 'order_edits', 'point_transactions'], 0], 'تصحيح: وسيلةٌ وإنقاص': ['ج٨-٨', ['order_edits'], 1] }
let failed = 0, seen = 0
await world(['admin_a', 'admin_e'], async () => {
  const lawful = async () => { const bad = []; for (const [name, sql] of Object.entries(LAWS)) { const rows = await q(sql); if (rows.length > (known[name] ?? 0)) bad.push(`${name}: ${JSON.stringify(rows.slice(-2))}`) } return bad }
  const known = {}; for (const [name, sql] of Object.entries(LAWS)) known[name] = (await q(sql)).length
  for (const [name, [a, b], before, as = 'admin_a', yields = false] of pairs()) {
    for (const [system, url] of [['Laravel', L], ['Node', N]].slice(process.argv.includes('--node') ? 1 : 0)) {
      const shape = (r) => JSON.stringify([r.replies.flat().map((x) => x.status).sort(), loose(r.rows)]), def = (steps) => ({ name, as, steps, before }), bad = []
      const orders = [shape(await side(url, def([a, b]))), shape(await side(url, def([b, a])))], got = [0, 0, 0, 0]
      // ورقةٌ تُصدر وبنودُها تتغيّر تحتها: يردّها Laravel بلا كتابة ليُعاد إصدارُها، فالنتيجةُ الفعلُ الآخر وحده — بكلّ صفوفه، ومعه حالةُ الردّ المرفوض
      const alone = yields ? (({ replies, rows }) => JSON.stringify([[...replies.flat().map((x) => x.status), 302].sort(), loose(rows)]))(await side(url, def([b]))) : null
      // تصحيحان للبند نفسه: الثاني يجد البندَ تغيّر بعد أن فُتح، فيُردّ بلا كتابة وبهذه الرسالة وحدها؛ فالنتيجةُ أحدُهما وحده. ورفضٌ بغيرها (إعدادُ الضريبة مثلًا) ليس مقبولًا
      const first = /^تصحيح:/.test(name) ? await side(url, def([a, b])) : null, statuses = first?.replies.flat().map((x) => x.status).sort(), lone = first ? [JSON.stringify([statuses, loose((await side(url, def([a]))).rows)]), JSON.stringify([statuses, loose((await side(url, def([b]))).rows)])] : []
      const told = (r) => Object.values(r.sessions).flatMap((x) => Object.values(x?.errors?.default?.messages ?? {}).flat()).join(' | ')
      for (let i = 0; i < (system === 'Node' ? rounds : 2); i++) {
        const reply = await side(url, def([{ parallel: i % 2 ? [b, a] : [a, b] }])), out = shape(reply), at = orders.indexOf(out) >= 0 ? orders.indexOf(out) : (alone !== null && out === alone) || (lone.includes(out) && told(reply).startsWith('تغيّر هذا البند من جهازٍ آخر')) ? 2 : -1; seen++
        if (at < 0) {
          const near = nearest(orders, out), mark = KNOWN[name]
          if (mark && near.i === mark[2] && near.d.length && near.d.every(([t]) => mark[1].includes(t))) got[3]++
          else bad.push(`نتيجةٌ ليست أيًّا من الترتيبين${told(reply) ? ` «${told(reply)}»` : ''}، أقربُها الـ${near.i ? 'ثاني' : 'أوّل'}:\n       ${near.d.map(([, x]) => x.slice(0, 520)).join('\n       ')}`)
        } else got[at]++
        bad.push(...(await lawful()))
      }
      if (bad.length) failed++
      console.log(`${bad.length ? 'FAIL' : 'PASS'}  race/${name} — ${system}: ${got[0]} بالأوّل، ${got[1]} بالثاني${got[2] ? `، ${got[2]} بواحدٍ ورُدّ الآخر` : ''}${got[3] ? `، ${got[3]} بعيب Laravel المعلوم ${KNOWN[name][0]}` : ''}`); for (const x of [...new Set(bad)].slice(0, 3)) console.log(`   ✗ ${x}`)
    }
  }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c8] التزامن — ${seen} جولةً متزامنة، ${failed} مختلف`); process.exit(failed ? 1 : 0)
