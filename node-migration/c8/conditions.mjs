// C8 — شروطُ الشيفرة المولَّدة : مواضعُها ومقلوبُها، وأيُّ سيناريو يبلغها. كلُّ أصناف generated/classes تدخل من نفسها: لا يُنسى صنفٌ لم يُكتب اسمُه
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
/** ترتيبُ البدء لا أكثر: بأيّ الأقسام يُبدأ لكلّ صنف */
const GENERATED = {
  CollectOnDelivery: 'cod/العرض,cod/ولا,cod/', CollectOnDeliveryController: 'cod/', OrderTransition: 'status/,cancel/,boutique/', OrderCorrection: 'edit/,cancel/,boutique/,cod/', BoutiqueReturns: 'boutique/', BoutiqueDues: 'edit/باقةُ بوتيك,boutique/,edit/,journey/', BilledOrderCancel: 'cod/', Ledger: 'cod/خصمٌ', CustomerInvoices: 'cod/بلا فاتورة,cod/,policy/نقاط,edit/,policy/,stock/', Books: 'edit/Paymob,edit/,journey/,cod/,cancel/',
  EarnedPointsOnReturn: 'policy/نقاط,policy/,edit/,cancel/,boutique/', WhatsAppAutomation: 'wa/', WhatsAppEvent: 'wa/', OrderDetailController: 'status/,boutique/', OrderController: 'cancel/,boutique/', PreparationController: 'prep/نقل,boutique/جوابٌ,question/', CustomerInvoicePreparations: 'prep/نقل', CouponLimits: 'cancel/', WebsiteConfirmPrint: 'status/',
  OrderEditController: 'edit/', OrderLineRemovals: 'edit/باقةُ بوتيك,edit/', TillRedemption: 'edit/',
}
const LOCKED = [['OrderCorrection', 'shelvesOf', "'isCustom'", 6], ['OrderCorrection', 'shelvesOf', 'standalone_addon_id', 7], ['OrderCorrection', 'shelvesOf', "R.prop($item, 'product_id'))", 8], ['OrderCorrection', 'shelvesOf', '$product', 9], ['OrderCorrection', 'cancel', "'coupon_code'", 10], ['TillRedemption', 'giveBack', "'customer_id'", 11], ['SaleLines', 'recost', "(R.t(($p = R.at($l, 'product') ?? null)))", 16], ['SaleLines', 'recost', "(R.t(R.at($l, 'has_recipe') ?? false))", 17], ['SaleLines', 'recost', '(!R.t($ids))', 18], ['SaleLines', 'shelvesOf', "'product') ?? null) != null", 20]]
const close = (s, i) => { let depth = 0, quote = ''; for (; i < s.length; i++) { const c = s[i]; if (quote) { if (c === '\\') i++; else if (c === quote) quote = ''; continue } if ("'\"`".includes(c)) quote = c; else if (c === '(') depth++; else if (c === ')' && --depth === 0) return i } return -1 }
/** صبُّ نوع المعامل عند الدخول (‎$x != null‎) والتقاطُ الاستثناء بنوعه لا يُقلبان */
export function conditions(DIR) {
  const out = [], first = Object.keys(GENERATED), classes = readdirSync(resolve(DIR, 'generated/classes')).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3))
  for (const file of [...first, ...classes.filter((c) => !first.includes(c)).sort()].map((n) => `generated/classes/${n}.ts`)) {
    const name = file.split('/').at(-1).slice(0, -3), s = readFileSync(resolve(DIR, file), 'utf8'); let n = 0
    for (const m of s.matchAll(/\bif \(/g)) {
      if (/^\s*(\*|\/\/|\/\*)/.test(s.slice(s.lastIndexOf('\n', m.index) + 1, m.index))) continue
      const open = m.index + 3, end = close(s, open), cond = s.slice(open, end + 1)
      if (/^\(\$\w+ != null\)$/.test(cond) || cond.startsWith('(R.isA(err')) continue
      let from = open, to = end + 1; while (s.split(s.slice(from, to)).length !== 2) { from = Math.max(0, from - 20); to = Math.min(s.length, to + 20) }
      // ما يختار قفلًا لا يراه طلبٌ بعد طلب: يحكم به c8/mutate_locks.sh (رقمُه)
      const fn = [...s.slice(0, m.index).matchAll(/^ +(?:static )?async (\w+)\(/gm)].at(-1)?.[1], held = LOCKED.find(([f, inside, what]) => f === name && inside === fn && cond.includes(what))?.[3], nth = held === 16 && s.slice(m.index - 90, m.index).includes('$i = k16') ? 19 : held // الشرطُ نفسُه مرّتين في recost: يجمع الأرقام، ثمّ يكتب التكلفة
      out.push({ file, key: `${name}#${n++}`, open, end, cond, from: s.slice(from, to), to: `${s.slice(from, open)}(!${cond})${s.slice(end + 1, to)}`, names: GENERATED[name] ?? '', nth })
    }
  }
  return out
}
/** صفحةُ الطلب سيناريو: كلُّ طلبات القسم لصاحب المتجر، وعيّنةٌ لغيره (c8/pages.mjs يقارنها كلَّها بلغتين) */
export async function pagesOf(q) {
  const numbers = async (bid, n) => (await q(`select number from orders where business_id = ${bid} and client_uuid like 'c8-%' order by id limit ${n}`)).map((r) => r.number), out = []
  for (const [who, bid, n] of [['admin_a', 1, 300], ['admin_e', 5, 80], ['cashier_a', 1, 12], ['accountant_a', 1, 12], ['c8_branch', 1, 60], ['c8_orders', 1, 12]]) for (const x of await numbers(bid, n)) out.push({ name: `page/${who} ${x}`, as: who, steps: [{ path: `/admin/orders/${encodeURIComponent(x)}`, method: 'GET' }] })
  // ضبطٌ لا يحمله طلبٌ في البذور: عميلٌ محظورٌ والحظرُ مطفأ، وشروطُ متجرٍ آخر
  const [{ number: x }] = await q("select o.number from orders o join customers c on c.id = o.customer_id where o.business_id = 1 and o.client_uuid like 'c8-%' order by o.id limit 1"), page = { path: `/admin/orders/${encodeURIComponent(x)}`, method: 'GET' }, of = `(select customer_id from orders where business_id = 1 and number = '${x}')`
  for (const k of [`'0'`, `'1'`]) out.push({ name: `page/عميلٌ محظورٌ وإعدادُه ${k}`, as: 'admin_a', steps: [page], before: [`update customers set alert_type = 'block', alert_reason = 'سبب' where id = ${of}`, `delete from settings where business_id = 1 and key = 'customer_sale_blocking_enabled'`, `insert into settings (business_id, key, value) values (1, 'customer_sale_blocking_enabled', ${k})`] })
  for (const [who, bid] of [['متجرٍ آخر', 2], ['متجره', 1]]) out.push({ name: `page/شروطُ ${who}`, as: 'admin_a', steps: [page], before: [`insert into store_terms_versions (id, business_id, version, body_ar, body_en, hash_ar, hash_en) values (900001, ${bid}, 77, 'أ', 'a', 'x', 'y')`, `update orders set terms_version_id = 900001, terms_lang = 'ar', terms_accepted_at = '2026-01-01' where business_id = 1 and number = '${x}'`] })
  return out
}
/** ‎{ here: ما يُبلَغ في هذا المسار، lab: ما لا يُبلَغ إلّا في المختبر }‎ */
export function reached(OUT) {
  const read = (f) => (existsSync(resolve(OUT, f)) ? JSON.parse(readFileSync(resolve(OUT, f), 'utf8')) : {}), here = read('reach.json'), lab = read('reach-lab.json')
  if (!Object.keys(here).length && !process.env.C8_POLICIES) throw new Error('شغّل node c8/reach.mjs أوّلًا')
  return process.env.C8_POLICIES ? { here: lab, lab: {} } : { here, lab }
}
