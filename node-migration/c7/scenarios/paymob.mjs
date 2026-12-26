// C7 — تسوياتُ Paymob: تسويةٌ في خطوة، ومسوّدةٌ على دفعات، وتحويلٌ قديم. لا نداءَ لبوّابة
const I = (n) => `select id from store_payment_intents where reference = 'C7I-${n}'`, K = (n) => `select id from customer_payment_links where reference = 'C7P-${n}'`
const v = { ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => ['i' + n, I(n)])), ...Object.fromEntries([1, 2, 3, 4, 5].map((n) => ['l' + n, K(n)])), legacy: `select id from paymob_settlements where reference = 'OLD-1'`, b2: `select id from bank_accounts where bank_name = 'NBO'`, bx: `select id from bank_accounts where business_id = 2`,
  next: `select last_value + 1 as v from paymob_settlements_id_seq`, item: `select last_value + (case when is_called then 1 else 0 end) as v from paymob_settlement_items_id_seq`, sale1: `select order_id from store_payment_intents where reference = 'C7I-1'` }
const P = '/admin/finance/paymob-settlements'
const step = (method, path, body, o = {}) => ({ method, path, body, referer: '/admin/finance/payment-links', ...o })
const post = (path, body = {}, o) => step('POST', path, body, o), api = { xhr: false, headers: { Accept: 'application/json' } }
const S = (name, ...steps) => ({ name: 'paymob/' + name, actor: 'admin_a', vars: Object.fromEntries(Object.entries(v).filter(([k]) => JSON.stringify(steps).includes(`{{${k}}}`))), steps })
const as = (actor, s) => ({ ...s, actor, name: `${s.name}@${actor}` })
const head = { fee: '1.500', net: '54', settled_on: '2026-12-18', reference: ' PO-9 ', notes: 'ن' }
const settle = (items, more = {}) => post(P, { ...head, items, ...more })
const draft = (more = {}) => post(P + '/drafts', { ...head, ...more }, api)
const D = (what, body = {}, o = api) => post(`${P}/{{next}}/${what}`, body, o)
const add = (...items) => D('items', { items }), drop = (...items) => D('items/remove', { items }), go = () => D('post', {}, {})
const [i1, i2, i3, i4, i5, i6, i7, i8, l1, l2, l3, l4, l5] = ['intent:{{i1}}', 'intent:{{i2}}', 'intent:{{i3}}', 'intent:{{i4}}', 'intent:{{i5}}', 'intent:{{i6}}', 'intent:{{i7}}', 'intent:{{i8}}', 'link:{{l1}}', 'link:{{l2}}', 'link:{{l3}}', 'link:{{l4}}', 'link:{{l5}}']
export default [
  S('تسوية/طلبان', settle([i1, i2])), S('تسوية/طلبٌ-ورابط-وبنكٍ-مسمّى', settle([i1, l1], { fee: '0.750', net: '35', bank_account_id: '{{b2}}', reference: '', notes: null })),
  S('تسوية/بلا-رسوم-ومكرّرٌ-في-القائمة', settle([i3, i3, l2], { fee: '0', net: '52.345' })),
  S('تسوية/لا-يساوي', settle([i1], {})), S('تسوية/معلّقة-بلا-طلب', settle([i1, i4], { fee: '0.500', net: '29' })), S('تسوية/معلّقة-ملغاة-ومردودة', settle([i5, i8, l4, l5], { fee: '1.500', net: '80' })),
  S('تسوية/تجريبيّ', settle([l3], { fee: '0', net: '5' })), S('تسوية/غير-موجودة', settle(['intent:999999'], {})), S('تسوية/بنك-متجر-آخر', settle([i1, i2], { bank_account_id: '{{bx}}' })),
  S('تسوية/سيّئة', settle(['x:1', 'intent:0'], { fee: '-1', net: '0', settled_on: 'لا' }), post(P, {})), S('تسوية/صفرٌ-معرّفًا', settle(['intent:0'], {})),
  S('تسوية/مرّتين', settle([i1, i2]), settle([i2], { fee: '0', net: '35' })), S('تسوية/تاريخ-مقفلٌ-ضمنًا', settle([i1, i2], { settled_on: '2026-11-15' })),
  S('تسوية/تزامن', { parallel: [1, 2, 3].map(() => settle([i1, i2])) }),
  S('معلّقة/إعادة-ثمّ-إلغاء', settle([i1, i4], { fee: '0.500', net: '29' }), post(`${P}/{{next}}/retry`), post(`${P}/{{next}}/cancel`), post(`${P}/{{next}}/cancel`), post(`${P}/{{next}}/retry`), settle([i1], { fee: '0.500', net: '20' })),
  S('معلّقة/إلغاء-مرحَّلة', settle([i1, i2]), post(`${P}/{{next}}/cancel`), post(`${P}/{{next}}/retry`)),
  S('معلّقة/إلغاء-قديم', post(`${P}/{{legacy}}/cancel`)), S('معلّقة/غير-موجودة', post(`${P}/999999/cancel`), post(`${P}/999999/retry`)),
  S('مسوّدة/كاملة', draft(), add(i1), add(i1, i2), go(), go(), add(i3)),
  S('مسوّدة/فارغة-وناقصة', draft(), go(), add(i1), go(), drop(i1), go(), add(i1, i2), go()),
  S('مسوّدة/غير-مؤكّدة', draft(), add(i1, i2, i4), go(), D('drop-unsure', {}, {}), go()),
  S('مسوّدة/كلُّ-المنتظر', draft({ fee: '1', net: '66.845' }), D('waiting', { through: '2026-12-12' }), D('waiting', { through: '2026-12-31' }), go(), post(`${P}/{{next}}/cancel`)),
  S('مسوّدة/سيّئة', post(P + '/drafts', {}, api), draft({ net: '0' }), draft({ bank_account_id: '{{bx}}' }), draft(), D('items', {}), D('items', { items: ['a'] }), D('waiting', {}), add(l3), add('intent:999999')),
  S('مسوّدة/محجوزة-لغيرها', settle([i1, i2]), draft(), post(P + '/999999/items', { items: [i1] }, api), step('POST', P + '/{{legacy}}/items', { items: [i1] }, api)),
  S('مسوّدة/حجزٌ-متزامن', draft(), { parallel: [add(i1), add(i1), add(i2)] }, go()),
  S('مسوّدة/ترحيلٌ-متزامن', draft(), add(i1, i2), { parallel: [go(), go(), go()] }),
  S('قديم/تحديد', post(`${P}/{{legacy}}/attribute`, { items: [i6], note: 'كشف Paymob رقم 7' }), post('/admin/finance/paymob-settlement-items/{{item}}/remove'), post('/admin/finance/paymob-settlement-items/{{item}}/remove')),
  S('قديم/أكبر-ممّا-بقي', post(`${P}/{{legacy}}/attribute`, { items: [i6, i7], note: 'كشف رقم 7' })), S('قديم/دُفعت-بعده', post(`${P}/{{legacy}}/attribute`, { items: [i1], note: 'كشف رقم 7' })),
  S('قديم/بلا-مستند', post(`${P}/{{legacy}}/attribute`, { items: [i6], note: 'x' }), post(`${P}/{{legacy}}/attribute`, { items: [i6], note: '   a   ' })), S('قديم/ليس-قديمًا', settle([i1, i2]), post(`${P}/{{next}}/attribute`, { items: [i6], note: 'كشف رقم 7' })),
  S('قديم/يُعلّق-ما-قبله', settle([i6], { fee: '0.750', net: '27' })), S('قديم/إلغاءُ-بندٍ-ليس-قديمًا', settle([i1, i2]), post('/admin/finance/paymob-settlement-items/{{item}}/remove')),
  as('accountant_a', S('تسوية/بلا-فعل', settle([i1, i2]))), as('manager_a', S('تسوية/بفعله', settle([i1, i2]))), as('admin_b', S('تسوية/متجر-آخر', settle([i1, i2]))), as('sales_a', S('مسوّدة/بلا-قسم', draft())),
]
