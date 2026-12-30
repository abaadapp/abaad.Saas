// Shop 2 sells on its website and is paid by cards through Paymob: what the files about its refunds and payouts need.
// Not a test file. One order of the website: 5.000 + 0.250 tax + 1.500 delivery = 6.750. An invoice paid by a link: 10.500.
import assert from 'node:assert/strict'
import { today } from './kit.mjs'

export const DOOR = '/admin/finance/paymob-settlements', KEY = 'the-shops-own-key'
/** `round`: two roses of 5.000, no delivery: 10.500, the numbers of the paper that the accountant read */
export async function shop(w, { round = false } = {}) {
  let transaction = 1000, phones = 91110000; const tomorrow = new Date(Date.now() + 28 * 3600e3).toISOString().slice(0, 10), s = {}
  await w.q("update businesses set site_slug = 'flowers', storefront_theme = 'ribbon', tier = 'gold' where id = 2"); await w.vat(2, 5); await w.wholePlan()
  for (const [k, v] of Object.entries({ store_on: '1', store_delivery_fee: round ? '0' : '1.500', store_delivery_slots: '9 ص – 12 م' })) await w.q('insert into settings (business_id, key, value) values (2, $1, $2)', [k, v])
  s.gateway = async () => { await w.q('delete from payment_gateways where business_id = 2'); await w.q("insert into payment_gateways (business_id, provider, public_key, secret_key, hmac_secret, api_key, card_integration_id, mode, active, created_at, updated_at) values (2, 'paymob', 'pk', $1, $2, $3, '4569876', 'live', true, now(), now())", ['sk', KEY, 'ak'].map(w.sealed)) }; await s.gateway()
  s.rose = (await w.one("select id from products where business_id = 2 and sku = 'T3-ROSE'")).id; await w.q('update products set quantity = 5000 where id = $1', [s.rose]); await w.q('update branch_stocks set quantity = 5000 where product_id = $1 and branch_id = 3', [s.rose])
  s.customer = (await w.one("insert into customers (business_id, name, phone, created_at, updated_at) values (2, 'زبون', '96890000001', now(), now()) returning id")).id; s.owner = await w.as('admin_b')
  if (round) await w.q('update products set price = 5 where id = $1', [s.rose])
  s.next = () => ++transaction
  /** Two roses put in the cart and sent to Paymob, not paid yet */
  s.awaited = async () => {
    w.outside.rules = [{ url: '/v1/intention', answer: { status: 201, json: { client_secret: 'cs', intention_order_id: 7 } } }]; await w.calm(); const go = w.visitor(); await go('/s/flowers')
    const r = await go('/s/flowers/checkout', { items: [{ id: s.rose, qty: 2 }], name: 'Mona Said', phone: String(++phones), fulfil: 'delivery', area: 'الخوير', address: 'Street 5, house 9', date: tomorrow, pay: 'card' })
    assert.equal(r.json?.ok, true, r.text); const i = await w.one('select id, reference from store_payment_intents order by id desc limit 1'); return { ...i, key: 'intent:' + i.id, of: 'intent', cents: round ? 10500 : 6750 }
  }
  /** A notice about it. Without more, the card was charged at ten o'clock of 23 December. Signed by the shop's own key */
  s.notice = (i, more = {}, key = KEY) => { i.paid ??= s.next(); return w.paymob(key, { id: i.paid, amount_cents: i.cents, order: { id: i.order ?? 7, merchant_order_id: i.reference }, ...more }) }
  /** The notice of a refund: a transaction of its own that names its parent */
  s.back = (i, cents = i.cents, more = {}, key) => s.notice(i, { id: s.next(), has_parent_transaction: true, parent_transaction: i.paid, amount_cents: cents, created_at: '2026-12-23T11:00:00.000000', ...more }, key)
  s.bought = async () => { const i = await s.awaited(); await s.notice(i); const o = await w.one('select o.id order_id, o.number from store_payment_intents i join orders o on o.id = i.order_id where i.id = $1', [i.id]); return { ...i, ...o } }
  /** An invoice of 10.500, paid through its link */
  s.linked = async (pay = true) => {
    await w.calm(); const order = s.next(); w.outside.rules = [{ url: '/api/auth/tokens', answer: { status: 201, json: { token: 'tok' } } }, { url: '/api/ecommerce/payment-links', answer: { status: 201, json: { id: order, shorten_url: 'https://oman.paymob.com/standalone?ref=p', order, state: 'created' } } }]
    await s.owner.post('/admin/customer-invoices', { customer_id: s.customer, issued_at: today(), payment_method: 'آجل', issue: true, items: [{ description: 'x', quantity: 1, unit_price: 10, tax_rate: 5 }] })
    const { id: invoice } = await w.one('select max(id) id from customer_invoices'); await s.owner.post(`/admin/customer-invoices/${invoice}/payment-link`)
    const l = await w.one('select id, reference from customer_payment_links where customer_invoice_id = $1', [invoice]), it = { ...l, invoice, order, key: 'link:' + l.id, of: 'link', cents: 10500 }; if (pay) await s.notice(it)
    return { ...it, payment: (await w.one('select customer_payment_id p from customer_payment_links where id = $1', [l.id])).p }
  }
  /** What the owner does here: the order is cancelled, or one of its two roses comes back (2.625); the collection is cancelled */
  s.cancel = (i) => s.owner.post(`/admin/orders/${i.number}/status`, { status: 'ملغي' })
  s.oneBack = async (i) => { const item = await w.one('select id from order_items where order_id = $1', [i.order_id]); await w.q("update orders set status = 'مكتمل' where id = $1", [i.order_id]); await s.owner.put(`/admin/orders/${i.number}/items/${item.id}`, { quantity: 1, reason: 'رجّع قطعة', settle: 'refunded', payment_method: 'بطاقة' }); assert.deepEqual(await s.errors(), {}) }
  s.uncollect = (l) => s.owner.post(`/admin/customer-payments/${l.payment}/cancel`, { reason: 'رُدّ من Paymob' })
  s.errors = async (who = s.owner) => (await who.get('/admin/expenses')).json.props.errors
  /** A payout as the owner writes it down, and what became of the last one */
  s.pay = (items, fee, net, more = {}, who = s.owner) => who.post(DOOR, { items: items.map((i) => i.key ?? i), fee, net, settled_on: today(), ...more })
  s.last = () => w.one('select id, status, gross, fee, net, hold_reason why from paymob_settlements order by id desc limit 1')
  s.clearing = async () => (await w.one("select coalesce(sum(l.debit - l.credit), 0)::numeric(12,3)::text n from journal_lines l join accounts a on a.id = l.account_id where a.business_id = 2 and a.system_key = 'paymob_clearing'")).n
  s.page = async (who = s.owner) => (await who.get('/admin/finance/payment-links')).json.props
  return s
}
