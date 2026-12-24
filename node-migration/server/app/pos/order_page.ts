/** C5 — تفاصيلُ الطلب في الصندوق (Demo::orderDetails وNotesAndEdits::screen)، واستعادةُ سلّةٍ معلّقة */
import { customerLabel } from '../reports/context.js'
import { filled, fl, parse, r3 } from '../reports/php.js'
import { payStates } from '../orders/support/payment_state.js'
import { confirmation, moment } from '../orders/support/sale_cells.js'
import type { Reading } from '../orders/support/ctx.js'
import * as P from '../settings/permissions.js'
import { sellingPrice } from '../t5/round.js'
import { phpTrim } from '../t5/php.js'
import { Abort, routeUrl, type Ctx, type Reply } from './http.js'
import { C } from './constants.js'
import { addonAllowed, addonMap } from './support/catalog.js'
import * as Custom from './support/custom.js'
import * as Flags from './support/flags.js'
import { fulfillmentOptions, occasionOptions } from './support/flower.js'
import { displayName, sellerFor } from './support/receipts.js'
import { ln, paymentMethods, settingsOf } from './support/shop.js'
import { working, type Row, type Work } from './support/work.js'
import { heldOrder, reportCtx, routeInt } from './writes.js'

const minute = (v: string | null) => (v === null ? null : v.slice(0, 16))
const json = (v: string | null): any => (v === null ? null : JSON.parse(v))

/** GiftCardProduct::cardLine — بندُ بطاقة الإهداء، أو نصُّها كما كان يُكتب ملاحظةً */
export function cardLine(item: Row, product: Row | undefined, order: Row): boolean {
  if (product?.is_gift_card) return true
  const note = phpTrim(String(item.note ?? ''))
  return note !== '' && legacyCard(note, product, order)
}
function legacyCard(note: string, product: Row | undefined, order: Row): boolean {
  const message = phpTrim(String(order.card_message ?? ''))
  if (order.channel !== C.CHANNEL_WEBSITE || message === '') return false
  const whole = message === note || message.startsWith(note + '\n\n') || message.endsWith('\n\n' + note) || message.includes('\n\n' + note + '\n\n')
  return whole && (product === undefined || !(product.tracks_stock ?? true))
}

/** BoutiqueReturns::asksOnDecrease — قطعةُ بوتيكٍ خرجت من المحلّ: أين هي؟ */
export async function asksOnDecrease(x: Work, order: Row, item: Row): Promise<boolean> {
  if (item.boutique_id === null || item.boutique_settlement_id !== null) return false
  if (!(C.STATUS.LEFT_SHOP as string[]).includes(order.status) && order.left_shop_at === null) return false
  if (!item.product_id || Custom.isCustom(item)) return false
  if (!(await x.one('select 1 from products where business_id = $1 and id = $2 and deleted_at is null', [order.business_id, item.product_id]))) return false
  const rows = await x.q('select variant_id from recipe_items where product_id = $1', [item.product_id])
  const own = item.variant_id !== null && (await x.one('select 1 from product_variants where id = $1', [item.variant_id])) ? rows.filter((r) => r.variant_id === item.variant_id) : []
  return !(own.length || rows.some((r) => r.variant_id === null))
}

async function details(x: Work, c: Ctx, number: string): Promise<Row | null> {
  const o = await x.one('select * from orders where business_id = $1 and number = $2 limit 1', [c.bid, number])
  if (!o) return null
  const items = await x.q('select * from order_items where order_id = $1 order by id', [o.id])
  const addons = await x.q('select * from order_item_addons where order_item_id = any($1) order by id', [items.map((i) => i.id)])
  const shelf = new Map((await x.q('select p.id, p.name, p.name_en, b.name as boutique from products p left join boutiques b on b.id = p.boutique_id where p.business_id = $1 and p.id = any($2) and p.deleted_at is null', [c.bid, addons.map((a) => a.inventory_product_id).filter(Boolean)])).map((p) => [p.id, p]))
  const products = new Map((await x.q('select id, is_gift_card, tracks_stock from products where business_id = $1 and id = any($2)', [c.bid, items.map((i) => i.product_id).filter(Boolean)])).map((p) => [p.id, p]))
  const s = await settingsOf(c.bid)
  const customer = o.customer_id === null ? null : await x.one('select * from customers where id = $1 and deleted_at is null', [o.customer_id])
  const r = { ...reportCtx(c), http: c } as unknown as Reading
  const lines: Row[] = []
  for (const it of items) {
    const mine = addons.filter((a) => a.order_item_id === it.id)
    const charged = r3(fl(it.addons_total))
    const shown = r3(mine.reduce((sum, a) => sum + r3(fl(a.total)), 0))
    lines.push({
      id: it.id, product_id: it.product_id, name: displayName(it as any), price: fl(it.price), qty: it.quantity, total: r3(fl(it.total) + fl(it.addons_total)), note: it.note,
      card_line: cardLine(it, products.get(it.product_id), o), asks_condition: await asksOnDecrease(x, o, it), variant_id: it.variant_id,
      addons: mine.map((a) => {
        const p = shelf.get(a.inventory_product_id)
        return { name: ln(c, a.name, a.name_en), qty: a.quantity, unit: r3(fl(a.unit_price)), total: fl(a.total), from: p ? { product: ln(c, p.name, p.name_en), boutique: p.boutique } : null }
      }),
      addons_mode: !mine.length ? 'none' : charged > 0 ? (Math.abs(charged - shown) < 0.0005 ? 'priced' : 'bundled') : 'included',
      addons_total: charged, own_total: r3(fl(it.total)), custom: Custom.isCustom(it) ? Custom.view(c, json(it.custom_details)) : null,
    })
  }
  const edits = await x.q('select * from order_edits where order_id = $1 order by id', [o.id])
  const terms = o.terms_version_id === null ? null : await x.one('select * from store_terms_versions where business_id = $1 and id = $2', [o.business_id, o.terms_version_id])
  const lang = String(o.terms_lang ?? '')
  const confirmed = confirmation(r, o)
  const awaiting = Boolean(o.is_gift) && o.fulfillment_type === C.FLOWER.DELIVERY && o.recipient_location_mode === 'contact_recipient' && !filled(o.delivery_address)
  const labels = C.FLOWER.OCCASION_LABELS as Record<string, string>
  const next = (C.STATUS.NEXT as Record<string, string[]>)[o.status] ?? (C.STATUS.ALL as string[])
  return {
    id: o.number, db_id: o.id, customer: customerLabel(c.locale, o.customer_name), customer_language: customer?.language ?? null,
    customer_alert: customer ? Flags.context(customer as unknown as Flags.Flagged, s).alert : null, employee: sellerFor(c, o as any) ?? '—', branch: o.branch ?? c.t('الفرع الرئيسي'),
    status: o.status, payment: o.payment_method, payment_status: o.payment_status ?? 'مدفوع', pay_state: (await payStates(r, [o.id])).get(o.id) ?? null, date: minute(o.ordered_at) ?? '—',
    subtotal: fl(o.subtotal), discount: fl(o.discount), tax: fl(o.tax), delivery: fl(o.delivery_fee), total: fl(o.total), notes: o.notes, recipient_name: o.recipient_name, recipient_phone: o.recipient_phone,
    fulfillment_type: o.fulfillment_type, scheduled_for: minute(o.scheduled_for)?.replace(' ', 'T') ?? null, occasion_type: o.occasion_type, card_message: o.card_message, card_align: o.card_align,
    card_file: filled(o.card_file) ? routeUrl('admin.orders.giftcard', { id: o.id }) : null, card_file_name: o.card_file_name, sender_name: o.sender_name, hide_sender: Boolean(o.hide_sender), is_gift: Boolean(o.is_gift),
    recipient_location_mode: o.recipient_location_mode,
    location_label: awaiting ? c.t('الموقع: بانتظار التواصل مع المستلم') : o.recipient_location_mode === 'contact_recipient' ? c.t('تواصلوا مع المستلم للحصول على الموقع') : o.recipient_location_mode === 'provided' ? c.t('سأدخل الموقع الآن') : null,
    awaiting_location: awaiting,
    occasion_label: o.occasion_type === 'other' && filled(o.occasion_text) ? `${c.t('أخرى')}: ${o.occasion_text}` : !filled(o.occasion_type) ? null : Object.hasOwn(labels, o.occasion_type) ? c.t(labels[o.occasion_type]) : o.occasion_type,
    buyer_phone: o.is_gift && P.allows(c.user, 'customers') ? customer?.phone || null : null, delivery_address: o.delivery_address, delivery_notes: o.delivery_notes, internal_notes: o.internal_notes, balance_due: fl(o.balance_due),
    next_statuses: next.filter((st) => st !== C.CANCELLED || P.may(c.user, C.PREPARATION_CANCEL)), channel: o.channel,
    confirmation: confirmed && { ...confirmed, moment: o.confirmed_at !== null ? moment(r, parse(o.confirmed_at)) : null },
    occasions: await occasionOptions(c), fulfillments: fulfillmentOptions(c), items: lines,
    edits: edits.map((e) => ({
      kind: e.kind, subject: e.subject, qty_before: e.qty_before, qty_after: e.qty_after, value_before: e.value_before, value_after: e.value_after, total_before: fl(e.order_total_before), total_after: fl(e.order_total_after),
      reason: e.reason, by: e.employee_name ?? '—', at: minute(e.created_at) ?? '—',
    })),
    payment_methods: paymentMethods(s),
    terms: terms && { version: terms.version, lang, at: minute(o.terms_accepted_at) ?? '', hash: String(o.terms_hash ?? ''), text: String((lang === 'en' ? terms.body_en : terms.body_ar) ?? '') },
  }
}

/** ما يُضاف إلى فاتورةٍ صدرت أو يُستبدل به بندُها */
async function editCatalog(x: Work, c: Ctx, channel: string | null): Promise<Row[]> {
  const pos = channel === C.CHANNEL_POS
  const variants = await x.q('select * from product_variants where business_id = $1 and active = true and deleted_at is null order by sort_order, id', [c.bid])
  const map = await addonMap(x, c.bid)
  const addons = await x.q('select * from addons where business_id = $1 order by id', [c.bid])
  const products = await x.q(`select * from products where business_id = $1 and active = true${pos ? ' and pos_enabled = true' : ''} and (is_gift_card is null or is_gift_card = false) and deleted_at is null order by name`, [c.bid])
  return products.map((p) => ({
    id: p.id, name: ln(c, p.name, p.name_en), price: sellingPrice(fl(p.price), fl(p.discount)),
    variants: variants.filter((v) => v.product_id === p.id).map((v) => ({ id: v.id, name: ln(c, v.name, v.name_en), price: fl(v.price) })),
    addons: addons.filter((a) => addonAllowed(a, p.id, map, addons, pos)).map((a) => ({ id: a.id, name: ln(c, a.name, a.name_en), price: fl(a.price) })),
  }))
}

export async function orderDetails(c: Ctx): Promise<Reply> {
  return working(c, async (x): Promise<Reply> => {
    const number = String(c.http.params.number)
    const order = await details(x, c, number)
    if (!order) throw new Abort(404)
    const mayEdit = P.may(c.user, 'order.edit')
    const row = await x.one(`select status, coalesce(ordered_at, created_at)::date = (now() at time zone 'Asia/Muscat')::date as today from orders where business_id = $1 and number = $2 limit 1`, [c.bid, number])
    const cancelled = order.status === C.CANCELLED
    const canEdit = mayEdit && row!.today === true && !cancelled
    const on = (await x.one('select order_notes_and_edits_enabled as on from businesses where id = $1', [c.bid]))!.on
    return {
      page: 'Pos/OrderDetails',
      props: { order, canEdit, lineEdit: on ? { lines: canEdit, notes: mayEdit && !cancelled, catalog: canEdit ? await editCatalog(x, c, order.channel) : [] } : null },
    }
  })
}

/** السلّةُ المعلّقة تعود إلى الشاشة — وصفُّها يبقى حتى تُدفع */
export async function resume(c: Ctx): Promise<Reply> {
  const id = routeInt(c.http.params.id)
  return working(c, async (x): Promise<Reply> => {
    const order = await heldOrder(x, c, id)
    if (!order) throw new Abort(404, `No query results for model [App\\Models\\Order] ${id}`)
    const items = await x.q('select * from order_items where order_id = $1 order by id', [order.id])
    const ids = items.map((i) => i.id)
    const addons = await x.q('select * from order_item_addons where order_item_id = any($1) order by id', [ids])
    const components = await x.q('select * from order_item_components where order_item_id = any($1) order by id', [ids])
    const cart = {
      id: order.id, number: order.number, customer: order.customer_name,
      items: items.map((i) => {
        const d = json(i.custom_details)
        return {
          id: i.product_id, variant_id: i.variant_id, variant_name: i.variant_name, name: i.name, price: fl(i.price), qty: i.quantity, season_id: i.season_id, note: i.note ?? '',
          addons: addons.filter((a) => a.order_item_id === i.id).map((a) => ({ addon_id: a.addon_id, name: ln(c, a.name, a.name_en), price: fl(a.unit_price), qty: a.quantity })),
          custom: Custom.isCustom(i)
            ? {
                template_id: d.template?.id ?? null, template_name: i.name, mode: d.mode ?? C.CUSTOM.MODE_VALUE, base_value: d.base_value ?? d.flower_value ?? null, price: fl(i.price), fields: Custom.resumeFields(d),
                components: components.filter((k) => k.order_item_id === i.id).map((k) => ({ product_id: k.product_id, name: k.name, quantity: fl(k.quantity), restockable: Boolean(k.restockable) })),
              }
            : null,
        }
      }),
      coupon_code: order.coupon_code,
    }
    return { to: routeUrl('pos.index'), flash: { resume_cart: cart } }
  })
}
