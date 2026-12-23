// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class FlowerOrder {
  static fqcn = 'App\\Support\\FlowerOrder'
  static get DELIVERY(): any {
    return R.once(this, 'DELIVERY', () => 'delivery')
  }
  static get PICKUP(): any {
    return R.once(this, 'PICKUP', () => 'pickup')
  }
  static get WALK_IN(): any {
    return R.once(this, 'WALK_IN', () => 'عميل نقدي')
  }
  static get OCCASION_LABELS(): any {
    return R.once(this, 'OCCASION_LABELS', () =>
      R.m(
        ['birthday', 'عيد ميلاد'],
        ['anniversary', 'ذكرى سنوية'],
        ['graduation', 'تخرّج'],
        ['wedding', 'زواج'],
        ['newborn', 'مولود جديد'],
        ['congratulations', 'تهنئة'],
        ['apology', 'اعتذار'],
        ['thank_you', 'شكر'],
        ['love', 'حبّ'],
        ['other', 'أخرى']
      )
    )
  }

  static cardForRecipient($order: any): any {
    return R.m(
      ['message', R.prop($order, 'card_message')],
      ['sender', R.t(R.prop($order, 'hide_sender')) ? null : R.prop($order, 'sender_name')],
      ['hidden', R.t(R.prop($order, 'hide_sender'))]
    )
  }

  static occasionLabel($value: any): any {
    if ($value != null) $value = R.s($value)
    if (F.blank($value)) {
      return null
    }
    return R.at(FlowerOrder.OCCASION_LABELS, $value) != null
      ? F.__(R.at(FlowerOrder.OCCASION_LABELS, $value))
      : $value
  }
}
