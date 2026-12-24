// C14 — المتجرُ 5 وحده (له في الإعداد `website_sold_out_businesses` و`gift_card_product_businesses`) وقد فُتحت له البوتيكاتُ وقطعُها: دورةٌ كاملة من البوتيك إلى سداده،
// والاستيرادُ والصورُ والمخزون فيه، وما خلف سياسةٍ لم تُعتمد مغلقٌ. بياناتٌ اصطناعيّة، ولا يُفعَّل فيه شيءٌ من السياسات.
import { readFileSync } from 'node:fs'
import { fixture } from '../disk.mjs'
import { xlsx } from '../../c11/samples.mjs'
import { xls } from '../../c11/samples_formats.mjs'

export default function ({ id, add, get, post, put, patch, del, P, json, en }) {
  const who = 'admin_e', B = `${P}/boutiques`, S = `${B}/sales`, I = `${P}/import`
  const day = (n) => `'2026-03-${String(n).padStart(2, '0')} 10:00:00'`, month = { period: '2026-03' }
  const open = ['update businesses set boutiques_enabled = true, boutique_components_enabled = true where id = 5',
    "insert into boutiques (id, business_id, name, name_en, commission_rate, active) values (7501, 5, 'بوتيك الورد', 'Rose', 15, true), (7502, 5, 'بوتيك الشموع', null, 20, true)"]
  const mine = [...open, `update products set boutique_id = 7501, price = 9.995, cost = 0 where id = ${id.five}`]
  const order = (n, status, pay, d) => `insert into orders (id, business_id, branch_id, number, status, payment_status, is_held, total, subtotal, ordered_at, channel) values (${n}, 5, 9, 'R-${n}', '${status}', '${pay}', false, 30, 30, ${day(d)}, 'pos')`
  const sold = (n, o, price, qty, bq = 7501, rate = 15) => `insert into order_items (id, order_id, product_id, name, price, quantity, total, boutique_id, boutique_name, boutique_rate) values (${n}, ${o}, ${id.five}, 'قطعة ${n}', ${price}, ${qty}, ${price * qty}, ${bq}, 'بوتيك', ${rate})`
  const due = (n, o, kind, amount) => `insert into boutique_component_dues (id, business_id, order_id, boutique_id, boutique_name, source, product_id, product_name, unit_price, unit_quantity, quantity, amount, occurred_at) values (${n}, 5, ${o}, 7501, 'بوتيك', '${kind}', ${id.five}, 'قطعة', 3, 1, 1, ${amount}, ${day(5)})`
  const sales = [...mine, order(7601, 'مكتمل', 'مدفوع', 3), order(7602, 'مكتمل', 'مدفوع', 9), order(7603, 'ملغي', 'مدفوع', 9), order(7604, 'مكتمل', 'غير مدفوع', 12),
    sold(7611, 7601, 9.995, 3), sold(7612, 7602, 4.005, 1), sold(7613, 7603, 5, 1), sold(7614, 7604, 5, 2), sold(7615, 7602, 7, 1, 7502, 20), due(7621, 7602, 'recipe', 3), due(7622, 7602, 'addon', 1.255)]
  const act = (bq, path, body) => post(`${B}/${bq}/${path}`, body)
  // ── البوتيك ──
  add('shop5/بوتيك: إضافةٌ وتعديلٌ وحذف', who, [post(B, { name: 'بوتيك ثالث', commission_rate: '17.5' }), put(`${B}/7502`, { name: 'بوتيك الشموع', commission_rate: 22, active: false }), del(`${B}/7502`), del(`${B}/7501`)], { before: mine })
  add('shop5/بوتيك: صنفٌ جديد له وتعديلُه', who, [post(P, { name: 'قطعةُ بوتيك', price: '9.999', quantity: 4, boutique_id: 7501 }), put(`${P}/${id.five2}`, { name: 'باقة الخامس', price: 3, quantity: 0, boutique_id: 7502 }), put(`${P}/${id.five2}`, { name: 'باقة الخامس', price: 3, quantity: 2, boutique_id: null })], { before: mine })
  add('shop5/بوتيك: إسنادُ أصناف', who, [post(`${B}/7502/products`, { ids: [id.five, id.five2] }), post(`${B}/7502/products`, { product_ids: [id.five, id.five2] })], { before: open })
  add('shop5/بوتيك: صفحاتُه ومبيعاتُه', who, [get(B), get(`${B}/7501?period=2026-03`), get(`${B}/7502?period=2026-03`), get(`${S}?period=2026-03`, undefined, json), get(`${S}?period=2026-03&boutique=7502`, undefined, json), get(`${S}/summary?period=2026-03`, undefined, json), get(`${S}/orders/7602`, undefined, json), get(P), get(`${P}/${id.five}`)], { before: sales })
  add('shop5/بوتيك: تسويةٌ ثمّ سدادُ القطع', who, [act(7501, 'settle', month), act(7502, 'settle', month), act(7501, 'settle', month), get(`${B}/7501?period=2026-03`)], { before: sales })
  add('shop5/بوتيك: تسويةٌ بتقريب كلّ بند', who, act(7501, 'settle', month), { before: [...sales, "insert into settings (business_id, key, value) values (5, 'boutique_line_rounding', '1')"] })
  const sheet = (more = '7631') => `insert into boutique_settlements (id, business_id, boutique_id, number, period, gross, commission, net, components_due, components_credit, components_net) values (${more}, 5, 7501, 'BQ-5', '2026-02', 10, 2, 8, 6, 0, 6)`
  add('shop5/بوتيك: سدادُ قطع ورقة', who, [act(7501, 'settlements/7631/pay', { method: 'نقدي' }), act(7501, 'settlements/7631/pay', { method: 'نقدي' })], { before: [...sales, sheet(), 'update boutique_component_dues set boutique_settlement_id = 7631'] })
  add('shop5/بوتيك: ما خلف سياسةٍ مغلق', who, [get(`${B}/7501/movements`, undefined, json), get(`${B}/invoice-review`, undefined, json), post(`${B}/7501/agreements`, { product_id: id.five, price: 1, starts_on: '2026-04-01', reference: 'ع' }, json), ...['pay', 'release', 'review'].map((x) => post(`${B}/7501/holds/1/${x}`, { why: 'سبب' }, json))], { before: sales })
  add('shop5/بوتيك: الجارُ لا يراه', 'admin_b', [get(`${B}/7501`, undefined, json), act(7501, 'settle', month), del(`${B}/7501`, undefined, json)], { before: [...sales, 'update businesses set boutiques_enabled = true where id = 2'] })
  // ── الاستيراد ──
  const upload = (bytes, name, more = {}) => ({ method: 'POST', path: I, multipart: { file: { bytes, type: 'application/octet-stream', name }, ...more } })
  const preview = get(`${I}/preview`), confirm = post(`${I}/confirm`), undo = post(`${I}/undo`)
  const grid = [['الاسم', 'SKU', 'الباركود', 'السعر', 'التكلفة', 'الكمية'], ['قطعةُ بوتيك', 'C14-five', null, 11.5, null, 9], ['جديد من ملفّ', 'R-1', '0628100', 2.255, 1.105, 12], ['بلا تكلفة', 'R-2', null, 3, null, 4]]
  for (const [kind, bytes] of [['xlsx', xlsx(grid)], ['xls', xls([grid])], ['csv', Buffer.from(grid.map((r) => r.map((v) => v ?? '').join(',')).join('\n'))]])
    add(`shop5/استيراد: ${kind} ثمّ تراجع`, who, [upload(bytes, `أصناف.${kind}`), preview, confirm, undo], { before: mine })
  add('shop5/استيراد: في الفرع الثاني', who, [upload(xlsx(grid), 'أصناف.xlsx', { branch_id: '10', prices_include_tax: '1' }), preview, confirm], { before: mine })
  // ── الصور ──
  const photo = (name) => ({ get bytes() { return readFileSync(fixture(name)) }, name, type: name.endsWith('png') ? 'image/png' : 'image/jpeg' })
  const send = (k, ...names) => ({ method: 'POST', path: `${P}/${id[k]}/images`, multipart: names.map((n) => ['images[]', photo(n)]) })
  add('shop5/صور: رفعٌ وحذفُ الرئيسيّة', who, [send('five', 'photo.jpg', 'art.png'), send('five2', 'photo.jpg'), del(`${P}/${id.five}/image`)], { before: mine })
  // ── المخزون ──
  add('shop5/مخزون: كمّيّةٌ سريعةٌ وتعديل', who, [patch(`${P}/${id.five}/quick`, { quantity: 9 }), patch(`${P}/${id.five}/quick`, { price: '12.345' }), put(`${P}/${id.five}`, { name: 'صنف الخامس', price: 5, cost: 2, quantity: 3 }), get(`${P}/stock-feed`, undefined, json)], { before: open })
  add('shop5/مخزون: قطعةُ بوتيكٍ بلا قيد', who, [put(`${P}/${id.five}`, { name: 'قطعة', price: 9, quantity: 8, boutique_id: 7501 }), patch(`${P}/${id.five}/quick`, { quantity: 2 })], { before: [...mine, en] })
}
