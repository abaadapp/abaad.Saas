// C6 — إشعارُ Paymob لدفع طلب المتجر الإلكترونيّ، في عالم C9 (بذورُه ومشغّلُه وبديلُ Paymob عنده): زبونٌ يفتح البطاقة ثمّ يصل الإشعار. كلُّ جدولٍ وعمود وختمُ المتجر.
//   node c6/store_intents.mjs [جزء من الاسم]      يحتاج خطّافات C9 (c9/hooks.py) وبديلَه (c9/stub.mjs)
import { createHmac } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { OUT, POC } from './lib.mjs'
import { FIELDS } from './scenarios.mjs'
import { id, q, world } from '../c9/world.mjs'
// خطوةُ C9 نصٌّ ثابت، وتوقيعُ الإشعار من النيّة التي أنشأها ما قبله: يُضاف إليها ما يُحسب وقتَه
const source = readFileSync(resolve(POC, 'c9/runner.mjs'), 'utf8'), anchor = 'async function send(baseUrl, step, dflt, prev = []) {'
if (!source.includes(anchor)) throw new Error('تبدّل c9/runner.mjs')
const file = resolve(OUT, 'buyer.mjs')
writeFileSync(file, source.replace(anchor, anchor + '\n  if (step.make) step = { ...step, ...(await step.make()) }').replace(/(from |import\()'(\.\.?\/)/g, (_, a, b) => `${a}'${b === './' ? '../../c9/' : '../../'}`))
const { run, print } = await import(file)
const want = process.argv[2] ?? '', SECRET = 'hm_synthetic' // بذرةُ C9 (seed.d/30-front.php)
/** إشعارُ آخر نيّة؛ `more` يبدّل حقولَه و`sign: false` توقيعٌ لا يطابق */
const notice = (more = {}, { sign = true, which = 0 } = {}) => ({
  as: null, csrf: false,
  make: async () => {
    const i = (await q('select * from store_payment_intents where reference !~ $1 order by id desc offset $2 limit 1', ['seed', which]))[0]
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
  add('معلَّقةٌ بلا نجاح', [buy(), notice({ pending: true, success: false })])
  add('أُلغيت قبل تسويتها', [buy({ promo: 'ONCE' }), notice({ is_voided: true })])
  add('استُرجعت كلُّها وبعضُها', [buy(), notice(), notice({ is_refunded: true }), notice({ is_refunded: true, amount_cents: 100 })], { must: 'orders' })
  add('مبلغٌ لا يطابق', [buy({ promo: 'ONCE' }), notice({ amount_cents: 1 })])
  add('عملةٌ لا تطابق', [buy(), notice({ currency: 'USD' })])
  add('عملةٌ بحروفٍ صغيرة', [buy(), notice({ currency: ' omr ' })], { must: 'orders' })
  add('توقيعٌ لا يطابق', [buy(), notice({}, { sign: false })])
  add('البوّابةُ أُطفئت بعد الدفع', [buy(), { sql: 'update payment_gateways set active = false where business_id = 5' }, notice()])
  add('سببٌ طويل', [buy(), notice({ success: false, data: { message: 'x'.repeat(480) } })])
  add('عمليّةٌ أخرى على نيّةٍ دُفعت', [buy(), notice(), notice({ id: 9002 })], { must: 'orders' })
  add('الرقمُ نفسُه على نيّتين', [buy(), notice(), buy({ phone: '92223344' }), notice()], { must: 'orders' })
  add('نفد بعد الدفع ثمّ يُعاد الإشعار', [buy(), { sql: 'update products set quantity = 0 where business_id = 5; update branch_stocks set quantity = 0 where business_id = 5' }, notice(), notice()])
  return S
}
let failed = 0, n = 0
await world(['visitor'], async () => { for (const def of scenarios().filter((d) => d.name.includes(want))) { const r = await run(def); n++; if (!r.ok) failed++; print(r) } })
console.log(`${failed ? 'FAIL' : 'PASS'}  [c6] إشعارُ دفع طلب المتجر — ${n} سيناريو، ${failed} مختلف`)
process.exit(failed ? 1 : 0)
