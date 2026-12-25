// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class OrderStatus {
  static fqcn = "App\\Support\\OrderStatus"
  static get LEFT_SHOP(): any { return R.once(this, 'LEFT_SHOP', () => R.l(OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERY_FAILED, OrderStatus.DELIVERED, OrderStatus.PICKED_UP, OrderStatus.COMPLETED)) }
  static get PENDING(): any { return R.once(this, 'PENDING', () => "جديد") }
  static get PREPARING(): any { return R.once(this, 'PREPARING', () => "قيد التجهيز") }
  static get OUT_FOR_DELIVERY(): any { return R.once(this, 'OUT_FOR_DELIVERY', () => "خرج للتوصيل") }
  static get DELIVERY_FAILED(): any { return R.once(this, 'DELIVERY_FAILED', () => "تعذّر التوصيل") }
  static get DELIVERED(): any { return R.once(this, 'DELIVERED', () => "تم التسليم") }
  static get PICKED_UP(): any { return R.once(this, 'PICKED_UP', () => "تم الاستلام") }
  static get COMPLETED(): any { return R.once(this, 'COMPLETED', () => "مكتمل") }
  static get CONFIRMED(): any { return R.once(this, 'CONFIRMED', () => "مؤكّد") }
  static get READY(): any { return R.once(this, 'READY', () => "جاهز") }
  static get CANCELLED(): any { return R.once(this, 'CANCELLED', () => "ملغي") }
  static get CLOSED(): any { return R.once(this, 'CLOSED', () => R.l(OrderStatus.DELIVERED, OrderStatus.PICKED_UP, OrderStatus.COMPLETED, OrderStatus.CANCELLED)) }

  static leftShop($status: any): any {
if ($status != null) $status = R.s($status); 
return (($status != null) && F.in_array($status, OrderStatus.LEFT_SHOP, true));
  }
}
R.register(OrderStatus)
