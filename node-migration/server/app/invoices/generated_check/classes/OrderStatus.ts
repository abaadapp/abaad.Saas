// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class OrderStatus {
  static fqcn = 'App\\Support\\OrderStatus'
  static get CANCELLED(): any {
    return R.once(this, 'CANCELLED', () => 'ملغي')
  }
  static get DELIVERED(): any {
    return R.once(this, 'DELIVERED', () => 'تم التسليم')
  }
  static get PICKED_UP(): any {
    return R.once(this, 'PICKED_UP', () => 'تم الاستلام')
  }
  static get PENDING(): any {
    return R.once(this, 'PENDING', () => 'جديد')
  }
  static get PREPARING(): any {
    return R.once(this, 'PREPARING', () => 'قيد التجهيز')
  }
  static get CLOSED(): any {
    return R.once(this, 'CLOSED', () =>
      R.l(
        OrderStatus.DELIVERED,
        OrderStatus.PICKED_UP,
        OrderStatus.COMPLETED,
        OrderStatus.CANCELLED
      )
    )
  }
  static get OUT_FOR_DELIVERY(): any {
    return R.once(this, 'OUT_FOR_DELIVERY', () => 'خرج للتوصيل')
  }
  static get DELIVERY_FAILED(): any {
    return R.once(this, 'DELIVERY_FAILED', () => 'تعذّر التوصيل')
  }
  static get CONFIRMED(): any {
    return R.once(this, 'CONFIRMED', () => 'مؤكّد')
  }
  static get READY(): any {
    return R.once(this, 'READY', () => 'جاهز')
  }
  static get COMPLETED(): any {
    return R.once(this, 'COMPLETED', () => 'مكتمل')
  }
  static get FULFILLED(): any {
    return R.once(this, 'FULFILLED', () =>
      R.l(OrderStatus.DELIVERED, OrderStatus.PICKED_UP, OrderStatus.COMPLETED)
    )
  }

  static fulfilled($status: any): any {
    if ($status != null) $status = R.s($status)
    return $status != null && F.in_array($status, OrderStatus.FULFILLED, true)
  }
}
R.register(OrderStatus)
