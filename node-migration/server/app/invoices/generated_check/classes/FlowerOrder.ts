// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Demo } from './Demo.js'
import { Setting } from './Setting.js'
import { R, F } from '../../render/runtime.js'

export class FlowerOrder {
  static fqcn = 'App\\Support\\FlowerOrder'
  static get DELIVERY(): any {
    return R.once(this, 'DELIVERY', () => 'delivery')
  }
  static get PICKUP(): any {
    return R.once(this, 'PICKUP', () => 'pickup')
  }
  static get FULFILLMENT(): any {
    return R.once(this, 'FULFILLMENT', () => R.l(FlowerOrder.PICKUP, FlowerOrder.DELIVERY))
  }
  static get PHONE_RULE(): any {
    return R.once(this, 'PHONE_RULE', () =>
      R.l('nullable', 'string', 'max:32', 'regex:/^[0-9+()\\-\\s]{8,}$/')
    )
  }
  static get CARD_MAX(): any {
    return R.once(this, 'CARD_MAX', () => 500)
  }
  static get OCCASIONS(): any {
    return R.once(this, 'OCCASIONS', () =>
      R.l(
        'birthday',
        'anniversary',
        'graduation',
        'wedding',
        'newborn',
        'congratulations',
        'apology',
        'thank_you',
        'love',
        'other'
      )
    )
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
  static get WALK_IN(): any {
    return R.once(this, 'WALK_IN', () => 'عميل نقدي')
  }
  static get CUSTOM_KEY(): any {
    return R.once(this, 'CUSTOM_KEY', () => 'custom_occasions')
  }
  static get CUSTOM_MAX(): any {
    return R.once(this, 'CUSTOM_MAX', () => 20)
  }

  static async allOccasions($bid: any = null): Promise<any> {
    if ($bid != null) $bid = R.int($bid)
    return F.array_merge(FlowerOrder.OCCASIONS, await FlowerOrder.customOccasions($bid))
  }

  static cardForRecipient($order: any): any {
    return R.m(
      ['message', R.prop($order, 'card_message')],
      ['sender', R.t(R.prop($order, 'hide_sender')) ? null : R.prop($order, 'sender_name')],
      ['hidden', R.t(R.prop($order, 'hide_sender'))]
    )
  }

  static async customOccasions($bid: any = null): Promise<any> {
    let $raw: any, $list: any, $clean: any, $v: any
    if ($bid != null) $bid = R.int($bid)
    $bid ??= await Demo.bid()
    if (!R.t($bid)) {
      return R.l()
    }
    $raw = await R.call(
      R.call(Setting.query().where('business_id', $bid), 'where', ['key', FlowerOrder.CUSTOM_KEY]),
      'value',
      ['value']
    )
    $list = F.json_decode(R.s($raw), true)
    if (!F.is_array($list)) {
      return R.l()
    }
    $clean = R.l()
    L1: for (const [, v1] of R.each($list)) {
      $v = v1
      $v = F.trim(R.s($v))
      if ($v !== '' && !F.in_array($v, R.cp($clean), true)) {
        $clean = R.put($clean, [R.NEXT], R.cp($v))
      }
    }
    return F.array_slice(R.cp($clean), 0, FlowerOrder.CUSTOM_MAX)
  }

  static fulfillmentLabel($value: any): any {
    let $option: any
    if ($value != null) $value = R.s($value)
    L2: for (const [, v2] of R.each(FlowerOrder.fulfillmentOptions())) {
      $option = v2
      if (R.same(R.at($option, 'value'), $value)) {
        return R.at($option, 'label')
      }
    }
    return null
  }

  static fulfillmentOptions(): any {
    return R.l(
      R.m(['value', FlowerOrder.PICKUP], ['label', F.__('استلام من المحل')]),
      R.m(['value', FlowerOrder.DELIVERY], ['label', F.__('توصيل')])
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

  static async occasionOptions($bid: any = null): Promise<any> {
    let $built: any, $custom: any
    if ($bid != null) $bid = R.int($bid)
    $built = F.array_map(
      ($k: any): any => R.m(['value', $k], ['label', F.__(R.at(FlowerOrder.OCCASION_LABELS, $k))]),
      FlowerOrder.OCCASIONS
    )
    $custom = F.array_map(
      ($label: any): any => R.m(['value', $label], ['label', $label]),
      await FlowerOrder.customOccasions($bid)
    )
    return F.array_merge($built, $custom)
  }
}
R.register(FlowerOrder)
