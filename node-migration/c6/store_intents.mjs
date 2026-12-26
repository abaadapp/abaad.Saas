// C6 — إشعارُ Paymob لدفع طلب المتجر الإلكترونيّ، في عالم C9 (بذورُه ومشغّلُه وبديلُ Paymob عنده): زبونٌ يفتح البطاقة ثمّ يصل الإشعار. كلُّ جدولٍ وعمود وختمُ المتجر.
//   node c6/store_intents.mjs [جزء من الاسم | --mutants]      يحتاج خطّافات C9 (c9/hooks.py) وبديلَه (c9/stub.mjs)
import { createHmac } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { OUT, POC } from './lib.mjs'
import { mutate } from './node.mjs'
import { FIELDS } from './scenarios.mjs'
import { id, q, world } from '../c9/world.mjs'
// خطوةُ C9 نصٌّ ثابت، وتوقيعُ الإشعار من النيّة التي أنشأها ما قبله: يُضاف إليها ما يُحسب وقتَه
const source = readFileSync(resolve(POC, 'c9/runner.mjs'), 'utf8'), anchor = 'async function send(baseUrl, step, dflt, prev = []) {'
const secret = 'const SECRET = { payload:'
if (!source.includes(anchor) || !source.includes(secret) || /SECRET = \{[^\n]*\bdescription:/.test(source)) throw new Error('تبدّل c9/runner.mjs')
const SHOWN = "async function shown(...a) { const r = await fetchPage(...a); if (r.json) r.json = JSON.parse(JSON.stringify(r.json).replaceAll('http://127.0.0.1:' + (process.env.C9_STUB_PORT ?? 8980) + '/oman.paymob.com', 'https://oman.paymob.com')); return r }\n"
const file = resolve(OUT, 'buyer.mjs')
writeFileSync(file, source.replace(anchor, SHOWN + anchor + '\n  if (step.make) step = { ...step, ...(await step.make()) }')
  // ومرجعُ النيّة عشوائيٌّ في نصّ السجلّ كما هو في عموده
  .replace(secret, "const SECRET = { description: (v) => v?.replace(/web-(\\d+)-[a-z0-9]{18}/g, 'web-$1-«r»') ?? v, payload:")
  // عنوانُ صفحة الدفع في Laravel المرجعيّ عنوانُ البديل (run.sh): يُقرأ كما يكتبه الإنتاج
  .replace('return fetchPage(', 'return shown(')
  .replaceAll('import.meta.dirname', JSON.stringify(resolve(POC, 'c9')))
  .replace(/(from |import\()'(\.\.?\/)/g, (_, a, b) => `${a}'${b === './' ? '../../c9/' : '../../'}`) + '\nexport { send }\n')
const { run, print, send } = await import(file)
const want = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? '', SECRET = 'hm_synthetic' // بذرةُ C9 (seed.d/30-front.php)
/** إشعارُ آخر نيّة؛ `more` يبدّل حقولَه و`sign: false` توقيعٌ لا يطابق */
const notice = (more = {}, { sign = true, which = 0, seeded = false } = {}) => ({
  as: null, csrf: false,
  make: async () => {
    const i = (await q('select * from store_payment_intents where (reference ~ $1) = $3 order by id desc offset $2 limit 1', ['seed', which, seeded]))[0]
    const obj = { id: 9001, amount_cents: Math.round(Number(i.amount) * 1000), currency: i.currency, created_at: '2026-12-23T10:00:00.000000', error_occured: false, has_parent_transaction: false, integration_id: 1, is_3d_secure: true, is_auth: false, is_capture: false, is_refunded: false, is_standalone_payment: true, is_voided: false,
      owner: 5, pending: false, success: true, order: { id: 777, merchant_order_id: i.reference }, source_data: { pan: '2346', sub_type: 'MasterCard', type: 'card' }, data: { message: 'Approved' }, ...more }
    const flat = FIELDS.map((f) => f.split('.').reduce((v, k) => v?.[k], obj)).map((v) => (v === undefined || v === null ? '' : String(v))).join('')
    return { path: '/webhooks/paymob?hmac=' + (sign ? createHmac('sha512', SECRET).update(flat).digest('hex') : 'bad'), body: { type: 'TRANSACTION', obj }, headers: { Accept: 'application/json' } }
  },
})
const scenarios = () => {
  const S = [], day = new Date(Date.now() + 4 * 3600e3 + 86400e3).toISOString().slice(0, 10), gate = 'update payment_gateways set active = true where business_id = 5'
  const buy = (more = {}) => ({ method: 'POST', path: '/s/ribbon/checkout', headers: { Accept: 'application/json' }, body: { items: [{ id: id.s_p1, qty: 2 }], name: 'Sara Ali', phone: '91112233', fulfil: 'delivery', area: 'الخوير', address: 'Street 5, house 9', date: day, pay: 'card', ...more } })
  const add = (name, steps, more = {}) => S.push({ name, as: 'visitor', steps: [steps].flat(), stub: [1, 2, 3].map(() => ({ url: '/v1/intention/', status: 201, json: { client_secret: 'cs_1', intention_order_id: 777 } })), ...more, before: [gate, ...[more.before ?? []].flat()] })
  add('مدفوعٌ فيُنشأ الطلب', [buy(), notice()], { must: 'orders' })
  add('الإشعارُ مرّتين', [buy(), notice(), notice()], { must: 'orders' })
  add('إشعاران معًا', [buy(), { parallel: [notice(), notice()] }], { must: 'orders' })
  add('بكوبونٍ لمرّة', [buy({ promo: 'ONCE' }), notice()], { must: 'orders' })
  add('مردودةٌ تُحرّر الكوبون', [buy({ promo: 'ONCE' }), notice({ success: false, data: { message: 'رصيدٌ غير كافٍ' } })])
  add('معلَّقةٌ ثمّ تثبت', [buy(), notice({ pending: true }), notice()], { must: 'orders' })
  add('معلَّقةٌ تنتظر', [buy({ promo: 'ONCE' }), notice({ pending: true })])
  add('معلَّقةٌ بلا نجاح', [buy(), notice({ pending: true, success: false })])
  add('أُلغيت قبل تسويتها', [buy({ promo: 'ONCE' }), notice({ is_voided: true })])
  add('استُرجعت كلُّها وبعضُها', [buy(), notice(), notice({ is_refunded: true }), notice({ is_refunded: true, amount_cents: 100 })], { must: 'orders' })
  add('مبلغٌ لا يطابق', [buy({ promo: 'ONCE' }), notice({ amount_cents: 1 })])
  add('عملةٌ لا تطابق', [buy(), notice({ currency: 'USD' })])
  add('عملةٌ بحروفٍ صغيرة', [buy(), notice({ currency: 'omr' })], { must: 'orders' })
  add('توقيعٌ لا يطابق', [buy(), notice({}, { sign: false })])
  add('البوّابةُ أُطفئت بعد الدفع', [buy(), { sql: 'update payment_gateways set active = false where business_id = 5' }, notice()])
  add('سببٌ طويل', [buy(), notice({ success: false, data: { message: 'x'.repeat(480) } })])
  add('عمليّةٌ أخرى على نيّةٍ دُفعت', [buy(), notice(), notice({ id: 9002 })], { must: 'orders' })
  add('الرقمُ نفسُه على نيّتين', [buy(), notice(), buy({ phone: '92223344' }), notice()], { must: 'orders' })
  // عطبٌ في القاعدة وقتَ إنشاء الطلب: المالُ خُتم والطلبُ لم يُكتب، فيعيده الإشعارُ نفسُه وحده وفي نصف ساعة
  const broken = { sql: 'alter table orders add constraint c6_broken check (false) not valid' }, mended = { sql: 'alter table orders drop constraint c6_broken' }
  const plain = { sql: "update store_payment_intents set error = left(error, 15)" } // نصُّ خطأ القاعدة بعد رمزه تكتبه مكتبتان
  add('عطبٌ ثمّ يُعاد بالرقم نفسه', [buy(), broken, notice(), mended, notice({ id: 9002 }), notice()], { must: 'orders' })
  add('عطبٌ ثمّ رقمٌ آخر لا يُعيد', [buy(), broken, notice(), mended, notice({ id: 9002 }), plain])
  add('عطبٌ ومضت نصفُ الساعة', [buy(), broken, notice(), mended, { sql: "update store_payment_intents set paid_at = paid_at - interval '31 minutes' where reference !~ 'seed'" }, notice(), plain])
  add('مبذورةٌ رُدّت: ختمُ المتاجر', notice({ success: false }, { seeded: true }))
  add('نفد بعد الدفع ثمّ يُعاد الإشعار', [buy(), { sql: 'update products set quantity = 0 where business_id = 5; update branch_stocks set quantity = 0 where business_id = 5' }, notice(), notice()])
  // ── الردُّ لا يُنشئ طلبًا (abaadapp/abaad.Saas#493): سبق دفعتَه، أو وحده، أو تكرّر، أو بأجزاء — والمبلغُ من النيّة نفسِها
  const later = { has_parent_transaction: true, created_at: '2026-12-23T10:30:00.000000' }, back = (more = {}) => notice({ id: 9100, ...later, ...more }), part = (cents, no = 9101) => back({ id: no, amount_cents: cents })
  const marked = notice({ is_refunded: true }), voided = notice({ is_voided: true })
  for (const [name, steps, must] of [['كاملٌ وحده', [back()]], ['كاملٌ مكرّر وحده', [back(), back(), back()]], ['جزئيٌّ وحده', [part(1005)]], ['جزآن وحدهما', [part(1005), part(2000, 9102), part(1005)]], ['والوسمُ بلا دفعة', [back(), marked, back()]],
    ['ثمّ الدفعة', [back(), notice(), notice(), back()]], ['موسومةٌ ثمّ الدفعة', [marked, notice()]], ['ملغاةٌ ثمّ الدفعة', [voided, notice()]], ['فالوسمُ فالدفعة', [back(), marked, notice(), marked]],
    ['بعد الطلب', [notice(), back(), back(), notice()], 1], ['بعد الطلب ووسمُه', [notice(), marked, back(), marked], 1], ['جزئيٌّ بعد الطلب ثمّ وسمُه', [notice(), part(1005), marked], 1], ['وسمُه ثمّ جزئيّ', [notice(), marked, part(1005)], 1], ['إلغاءٌ بعد الطلب', [notice(), voided, voided], 1],
    ['جزئيٌّ ثمّ الدفعة', [part(1005), notice(), part(1005)], 1], ['وسمٌ وجزئيٌّ ثمّ الدفعة', [marked, part(1005), notice()], 1], ['موسومةٌ فدفعةٌ فجزئيّ', [marked, notice(), part(1005)]], ['وسمُ عمليّةٍ أخرى ثمّ الدفعة', [notice({ id: 9300, is_refunded: true }), notice()], 1], ['وسمُ عمليّةٍ أخرى بعدها', [notice(), notice({ id: 9300, is_refunded: true })], 1],
    ['محاولةٌ قبلها أُلغيت', [back({ id: 9201, created_at: '2026-12-23T09:50:00.000000' }), notice({ id: 9200, is_voided: true }), notice(), back({ id: 9201, created_at: '2026-12-23T09:50:00.000000' })], 1], ['محاولةٌ قبلها يُعرف ردُّها بعدها', [notice(), back({ id: 9201, created_at: '2026-12-23T09:50:00.000000' }), notice({ id: 9200, is_voided: true }), back()], 1], ['وقتُه لا يُقرأ', [back({ created_at: 'zz' }), notice()]], ['بلا رقم عمليّة', [back({ id: '' }), back({ id: null })]], ['لم يتمّ ثمّ الدفعة', [back({ success: false }), back({ pending: true }), back({ amount_cents: 0 }), back({ currency: 'USD' }), back({ id: '' }), notice()], 1]])
    add(`ردٌّ ${name}`, [buy(), ...steps], must ? { must: 'orders' } : {})
  add('ردٌّ كاملٌ يُحرّر الكوبون وجزئيٌّ يُبقيه', [buy({ promo: 'ONCE' }), back(), buy({ promo: 'ONCE', phone: '92223344' }), part(1005), notice()], { must: 'orders' })
  add('ردٌّ على ما ينتظر إعادةَ إنشائه', [buy(), broken, notice(), mended, plain, back(), notice()])
  add('ردٌّ جزئيٌّ على ما ينتظر إعادةَ إنشائه', [buy(), broken, notice(), mended, part(1005), notice()], { must: 'orders' })
  add('ردُّ محاولةٍ قبلها على ما ينتظر إعادةَ إنشائه', [buy(), broken, notice(), mended, back({ id: 9201, created_at: '2026-12-23T09:50:00.000000' }), notice()], { must: 'orders' })
  add('ردٌّ ثمّ الأمرُ المجدول', [buy(), broken, notice(), mended, back(), { run: 'fulfil' }, plain])
  add('ردُّ محاولةٍ قبلها ثمّ الأمرُ المجدول', [buy(), broken, notice(), mended, back({ id: 9201, created_at: '2026-12-23T09:50:00.000000' }), { run: 'fulfil' }], { must: 'orders' })
  add('ردٌّ طلبناه نحن يعود', [buy(), { sql: "update store_payment_intents set status = 'paid', provider_transaction_id = '9001', paid_at = now(), refund_status = 'sent', refund_error = 'تبدّل المبلغ', provider_refund_id = '9100', refunded_at = '2026-12-23 11:00' where reference !~ 'seed'" }, back(), back()])
  add('التقاطُ دفعةٍ محجوزة', [buy(), notice({ has_parent_transaction: true, is_capture: true })], { must: 'orders' })
  return S
}
/** الدفعةُ وردُّها معًا موزّعين على النظامين وقاعدةٍ واحدة: لا طلبان، ولا مالٌ عاد ولم يُقل، ولا رفٌّ بلا طلبه */
async function together(rounds) {
  const { L, N, state, stub } = await import('../c9/world.mjs'), defs = scenarios()[0], bad = []
  const count = async () => (await q("select (select count(*) from orders where business_id = 5)::int o, (select coalesce(sum(quantity), 0) from products where business_id = 5)::float s, (select count(*) from journal_entries where business_id = 5 and source = 'مبيعات')::int e"))[0]
  for (let r = 1; r <= rounds; r++) {
    await state.restoreBaseline(); for (const sql of defs.before) await q(sql); await stub(defs.stub)
    await q("delete from cache where key like '%:timer' or value ~ '^i:'")
    const was = await count(), bought = (await send(r % 2 ? L : N, defs.steps[0], 'visitor')).status, some = r % 4 === 0, child = notice({ id: 9100, has_parent_transaction: true, created_at: '2026-12-23T10:30:00.000000', ...(some ? { amount_cents: 1005 } : {}) })
    const steps = [notice(), child, notice({ is_refunded: true }), ...(r % 3 ? [] : [notice(), child])], ready = await Promise.all(steps.map(async (x) => ({ ...x, ...(await x.make()), make: null })))
    const got = await Promise.all(ready.map((x, i) => send((r >> (i % 3)) & 1 ? L : N, x).then((a) => a.status))), is = await count()
    const [i] = await q("select status, provider_transaction_id t, refund_status r, order_id o, gateway_returns g from store_payment_intents where reference !~ 'seed' order by id desc limit 1"), kept = Object.keys(typeof i.g === 'string' ? JSON.parse(i.g) : (i.g ?? {})).sort().join()
    const made = is.o - was.o, faults = [bought !== 200 && `الشراء ${bought}`, i.status !== 'paid' && i.status, i.t !== '9001' && `ثبتت بـ${i.t}`, kept !== '9001,9100,payment' && `حُفظ ${kept}`, made > 1 && 'طلبان', made !== (i.o === null ? 0 : 1) && 'طلبٌ بلا نيّته', is.e - was.e !== made && 'قيدٌ بلا طلبه', (made ? is.s >= was.s : is.s !== was.s) && `الرفّ ${was.s}→${is.s}`,
      i.r !== 'sent' && !(some && i.o === null) && `الردُّ لم يُقل (${i.r})`].filter(Boolean)
    if (faults.length) bad.push(r)
    console.log(`${faults.length ? 'FAIL' : 'PASS'}  الدفعةُ وردُّها ووسمُها معًا على نظامين — ${r}${some ? ' (جزئيّ)' : ''} [${got}] ${made ? 'طلبٌ منبَّهٌ عليه' : 'لا طلب'} ${faults.join('؛ ')}`)
  }
  return bad.length
}
const F = 'store_intents.ts', MUTANTS = [
  [F, 'gateway && verified(o, hmac, R.s(gateway.getAttribute(\'hmac_secret\')))', 'gateway', 'توقيعٌ'], [F, 'if (gateway && verified', 'if (verified', 'البوّابةُ'], [F, 'if (pending && success) return // معلَّقةٌ بانتظار التأكيد', '', 'معلَّقةٌ تنتظر'],
  [F, 'if (!success || pending || voided || back)', 'if (pending || voided || back)', 'مردودةٌ'], [F, '|| voided || back) {', '|| back) {', 'أُلغيت'], [F, '|| voided || back) {', '|| voided) {', 'استُرجعت'], [F, 'if (back || voided) return', 'if (back) return', 'ملغاةٌ'], [F, 'if (back || voided) return', 'if (voided) return', 'استُرجعت'], [F, 'R.fromJs(o), back)', 'R.fromJs(o), !back)', 'ردٌّ'],
  [F, "flag(o, 'has_parent_transaction') && ", '', 'مدفوعٌ'], [F, " && !flag(o, 'is_capture')", '', 'التقاطُ'], [F, 'known === null || ', '', 'بلا رقم'], [F, "text(o, 'id') !== R.s(known)", 'false', 'بعد الطلب'], [F, "await IntentRefunds.before(intent, String(get(o, 'created_at') ?? ''))", '', 'محاولةٌ قبلها'],
  [F, 'back)\n    return CouponLimits.releaseReservation(intent)', 'back)', 'مردودةٌ'], [F, "'المبلغُ أو العملةُ لا يطابقان ما طُلب')\n    return CouponLimits.releaseReservation(intent)", "'المبلغُ أو العملةُ لا يطابقان ما طُلب')\n    return", 'مبلغٌ'],
  [F, 'got !== wanted ||', '', 'مبلغٌ'], [F, "text(o, 'currency').toUpperCase() !== R.s(intent.getAttribute('currency')).toUpperCase()", 'false', 'عملةٌ'], [F, "text(o, 'currency').toUpperCase()", "text(o, 'currency')", 'عملةٌ'],
  [F, "      .whereNull('provider_transaction_id')\n", '', 'عمليّةٌ'], [F, "if (!(await Intent.query().where('provider_transaction_id', transaction).exists())) throw e", 'throw e', 'الرقمُ'], [F, "['status', Intent.PAID], ", '', 'مدفوعٌ'],
  [F, "intent.getAttribute('provider_transaction_id') !== transaction ||", '', 'رقمٌ آخر'], [F, '|| !R.t(await PaidIntents.isRetryable(intent))', '', 'نصفُ'], [F, 'if (claimed === 0) {', 'if (claimed === 0) return\n  if (false) {', 'بالرقم نفسه'], [F, 'await PaidIntents.fulfil(intent)', '', 'مدفوعٌ'], [F, 'await stamp(x.wrote!, 0)', '', 'مبذورةٌ'],
  ['paymob_webhook.ts', 'if (await storeNotice(ctx, request, o, hmac)) return ok()', '', 'مدفوعٌ'],
]
/** وكلُّ شرطٍ في IntentRefunds المولَّد يُقلب */
const WHOLE = '../website/front/generated/classes/IntentRefunds.ts', body = readFileSync(resolve(POC, 'server/app/invoices', WHOLE), 'utf8')
for (const m of body.matchAll(/^if \((.*)\) \{$/gm)) if (body.split(m[0]).length === 2) MUTANTS.push([WHOLE, m[0], `if (!(${m[1]})) {`, 'ردٌّ,ردُّ,أُلغيت,استُرجعت'])
for (const [from, to] of [['(R.cmp($back, $whole) < 0), true', '(R.cmp($back, $whole) <= 0), true'], ['"lt", [Carbon', '"gt", [Carbon']]) if (body.split(from).length === 2) MUTANTS.push([WHOLE, from, to, 'ردٌّ,ردُّ,أُلغيت,استُرجعت'])
let failed = 0, n = 0
// ‎--each‎: كلُّ شرطٍ في store_intents.ts وIntent المولَّد برقمه على خادمٍ حيّ (bash c6/mutate_all.sh store) — لا يُشغَّل مباشرةً
if (process.argv.includes('--each')) {
  const { restart } = await import('./node.mjs'), { appendFileSync } = await import('node:fs'), LIST = JSON.parse(readFileSync(resolve(OUT, 'all-mutants.json'), 'utf8')), DONE = resolve(OUT, 'all-store-0.jsonl')
  process.env.NODE_OPTIONS = `--import ${POC}/c6/mut_preload.mjs`
  const arm = async (m) => (await fetch(`http://127.0.0.1:${process.env.C6_MUT_PORT}/${m}`, { signal: AbortSignal.timeout(4000) })).json()
  if (!(await restart())) throw new Error('الخادمُ لم يُقلع')
  await world(['visitor'], async () => {
    const hit = new Map(), all = scenarios()
    for (const [i, def] of all.entries()) { await arm(-1); const r = await run(def); if (!r.ok) throw new Error('لا يشهد: ' + def.name); for (const m of await arm(-1)) (hit.get(m) ?? hit.set(m, []).get(m)).push(i) }
    writeFileSync(resolve(OUT, 'all-store-reach.json'), JSON.stringify(Object.fromEntries([...hit].map(([m, xs]) => [m, xs.length]))))
    for (const m of Object.keys(LIST).map(Number).filter((k) => /store_intents|paymob_webhook/.test(LIST[k]) && hit.has(k))) {
      let by = null
      for (const i of hit.get(m)) { await arm(m); const r = await run(all[i]).catch(() => ({ ok: false })); await arm(-1); if (!r.ok && (await run(all[i])).ok) { by = all[i].name; break } }
      appendFileSync(DONE, JSON.stringify({ m, at: LIST[m], by, reached: hit.get(m).length }) + '\n')
    }
  })
  process.exit(0)
}
if (process.argv.includes('--mutants')) {
  await world(['visitor'], async () => (failed = await mutate(MUTANTS, async (scope) => { for (const def of scenarios().filter((d) => scope.split(',').some((w) => d.name.includes(w)))) if (!(await run(def)).ok) return def.name; return false })))
  process.exit(failed ? 1 : 0)
}
await world(['visitor'], async () => {
  if (process.argv.includes('--together')) return void ([n, failed] = [16, await together(16)])
  for (const def of scenarios().filter((d) => d.name.includes(want))) { const r = await run(def); n++; if (!r.ok) failed++; print(r) }
})
console.log(`${failed ? 'FAIL' : 'PASS'}  [c6] إشعارُ دفع طلب المتجر — ${n} سيناريو، ${failed} مختلف`)
process.exit(failed ? 1 : 0)
