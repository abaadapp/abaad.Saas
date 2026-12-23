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
/**
 * سياساتُ البوتيك المحاسبيّة: كلُّها ‎`available: false`‎ في السجلّ («بانتظار اعتماد المحاسب»)، فـAccountingPolicies::on لا تردّ true لأيّ متجر
 * مهما كُتب في إعداداته، وما خلفها 404. ‏c14/run.sh يطابق هذا بـPHP ويسقط يومَ تُعتمد سياسة.
 */
export const POLICIES_AVAILABLE = { boutique_cash_rows: false, boutique_invoice_dues: false, boutique_agreed_price: false, boutique_sale_accrual: false }
