/** C14 — BoutiqueAccess وAccountingPolicies كما يقرؤها قسمُ البوتيك */
import { holdsBoutiques } from '../../t5/product_view.js'
import { may, type User } from '../../settings/permissions.js'
import type { Ctx } from '../../settings/http.js'
import { findOrFail, forbid, idOf, pool, type Row } from './db.js'

export const Access = {
  view: (u: User) => may(u, 'boutique.view'),
  manage: (u: User) => may(u, 'boutique.view') && may(u, 'boutique.manage'),
  terms: (u: User) => may(u, 'boutique.view') && may(u, 'boutique.terms'),
  products: (u: User) => may(u, 'boutique.products'),
  read: (u: User) => may(u, 'boutique.dues'),
}
/**
 * سياساتُ البوتيك المحاسبيّة: كلُّها ‎`available: false`‎ في السجلّ («بانتظار اعتماد المحاسب»)، فـAccountingPolicies::on لا تردّ true لأيّ متجر
 * مهما كُتب في إعداداته، وما خلفها 404. ‏c14/run.sh يطابق هذا بـPHP ويسقط يومَ تُعتمد سياسة.
 */
export const POLICIES_AVAILABLE = { boutique_cash_rows: false, boutique_invoice_dues: false, boutique_agreed_price: false, boutique_sale_accrual: false }

/** BoutiqueController::shop — لا وجودَ للشاشة لمن لا بوتيكَ عنده */
export async function enforceShop(c: Ctx): Promise<void> {
  if (!(await holdsBoutiques(c.bid, c.shop.business))) throw forbid(404)
}
export function allow(c: Ctx, ok: boolean): void {
  if (!ok) throw forbid(403, c.t('ليس لديك صلاحية على هذه العملية في البوتيكات.'))
}
export function allowMoney(c: Ctx, ok: boolean): void {
  if (!ok) throw forbid(403, c.t('ليس لديك صلاحية على مال البوتيكات.'))
}
export const boutiqueOf = (c: Ctx): Promise<Row> => {
  const id = idOf(c)
  return findOrFail(pool(c), 'Boutique', 'select * from boutiques where business_id = $1 and id = $2', [c.bid, id], id)
}
