/** C14 — ثوابتٌ تُقرأ من إعدادات Laravel (‏c14/run.sh يطابقها بـconfig()‎) */
import { K } from '../../t4/env.js'

export const SHOPS = {
  /** ‎storefront.website_sold_out_businesses‎ */
  WEBSITE_SOLD_OUT: [5],
  /** ‎storefront.ribbon_gift_card_product_businesses‎ */
  GIFT_CARD: [5],
}
/** Order::scopeSold — مبيعٌ: ليس معلَّقًا ولا ملغى */
export const SOLD_SQL = `is_held = false and status <> '${K.ORDER_CANCELLED}'`
