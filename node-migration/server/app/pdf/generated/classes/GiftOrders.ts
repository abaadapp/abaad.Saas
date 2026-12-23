// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { FlowerOrder } from './FlowerOrder.js'
import { R, F } from '../../runtime/index.js'

export class GiftOrders {
  static fqcn = 'App\\Support\\Store\\GiftOrders'
  static get CONTACT(): any {
    return R.once(this, 'CONTACT', () => 'contact_recipient')
  }
  static get PROVIDED(): any {
    return R.once(this, 'PROVIDED', () => 'provided')
  }

  static awaitingLocation($order: any): any {
    return (
      R.t(R.prop($order, 'is_gift')) &&
      R.same(R.prop($order, 'fulfillment_type'), FlowerOrder.DELIVERY) &&
      R.same(R.prop($order, 'recipient_location_mode'), GiftOrders.CONTACT) &&
      F.blank(R.prop($order, 'delivery_address'))
    )
  }

  static locationLabel($order: any): any {
    return R.t(GiftOrders.awaitingLocation($order))
      ? F.__('الموقع: بانتظار التواصل مع المستلم')
      : R.same(R.prop($order, 'recipient_location_mode'), GiftOrders.CONTACT)
        ? F.__('تواصلوا مع المستلم للحصول على الموقع')
        : R.same(R.prop($order, 'recipient_location_mode'), GiftOrders.PROVIDED)
          ? F.__('سأدخل الموقع الآن')
          : null
  }

  static occasionLabel($order: any): any {
    if (R.prop($order, 'occasion_type') === 'other' && F.filled(R.prop($order, 'occasion_text'))) {
      return R.s(F.__('أخرى')) + ': ' + R.s(R.prop($order, 'occasion_text'))
    }
    return FlowerOrder.occasionLabel(R.prop($order, 'occasion_type'))
  }
}
R.register(GiftOrders)
