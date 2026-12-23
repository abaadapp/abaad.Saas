// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { FlowerOrder } from './FlowerOrder.js'
import { R, F } from '../../runtime/index.js'

export class GiftOrders {
  static fqcn = 'App\\Support\\Store\\GiftOrders'

  static occasionLabel($order: any): any {
    if (R.prop($order, 'occasion_type') === 'other' && F.filled(R.prop($order, 'occasion_text'))) {
      return R.s(F.__('أخرى')) + ': ' + R.s(R.prop($order, 'occasion_text'))
    }
    return FlowerOrder.occasionLabel(R.prop($order, 'occasion_type'))
  }
}
