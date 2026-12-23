// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Activity } from './Activity.js'
import { Setting } from './Setting.js'
import { R, F, ValidationException } from '../../render/runtime.js'

export class CustomerFlags {
  static fqcn = 'App\\Support\\CustomerFlags'
  static get MANAGER_OVERRIDE(): any {
    return R.once(this, 'MANAGER_OVERRIDE', () => 'customer_block_manager_override')
  }
  static get OVERRIDE(): any {
    return R.once(this, 'OVERRIDE', () => 'customer.block_override')
  }
  static get TOGGLES(): any {
    return R.once(this, 'TOGGLES', () =>
      R.l(
        CustomerFlags.ALERTS,
        CustomerFlags.NOTES_IN_POS,
        CustomerFlags.BLOCKING,
        CustomerFlags.MANAGER_OVERRIDE,
        CustomerFlags.BIRTHDAYS,
        CustomerFlags.BIRTHDAY_POS
      )
    )
  }
  static get BIRTHDAY_DAYS(): any {
    return R.once(this, 'BIRTHDAY_DAYS', () => 'customer_birthday_reminder_days')
  }
  static get ALERTS(): any {
    return R.once(this, 'ALERTS', () => 'customer_alerts_enabled')
  }
  static get NOTES_IN_POS(): any {
    return R.once(this, 'NOTES_IN_POS', () => 'show_customer_notes_in_pos')
  }
  static get BLOCKING(): any {
    return R.once(this, 'BLOCKING', () => 'customer_sale_blocking_enabled')
  }
  static get BIRTHDAYS(): any {
    return R.once(this, 'BIRTHDAYS', () => 'customer_birthdays_enabled')
  }
  static get BIRTHDAY_POS(): any {
    return R.once(this, 'BIRTHDAY_POS', () => 'customer_birthday_pos_reminder')
  }
  static get BLOCK(): any {
    return R.once(this, 'BLOCK', () => 'block')
  }

  static async assertSellable(
    $customer: any,
    $settings: any,
    $actor: any,
    $overrideReason: any,
    $field: any = 'customer_block'
  ): Promise<any> {
    let $mayOverride: any
    if ($overrideReason != null) $overrideReason = R.s($overrideReason)
    $field = R.s($field)
    if ($customer == null || !R.t(CustomerFlags.blocked($customer, $settings))) {
      return null
    }
    $mayOverride =
      R.t(CustomerFlags.on($settings, CustomerFlags.MANAGER_OVERRIDE)) &&
      $actor != null &&
      R.t(await R.call($actor, 'may', [CustomerFlags.OVERRIDE]))
    if (R.t($mayOverride) && F.trim(R.s($overrideReason)) !== '') {
      await Activity.log(
        'updated',
        'تجاوز حظرَ البيع على «' +
          R.s(R.prop($customer, 'name')) +
          '» — ' +
          F.trim(R.s($overrideReason)),
        R.m(['subject_id', R.prop($customer, 'id')], ['subject_type', 'customer'])
      )
      return null
    }
    R.raise(
      ValidationException.withMessages(
        R.m([
          $field,
          R.t($mayOverride)
            ? F.__('البيع لهذا العميل موقوف — اكتب سببَ التجاوز للمتابعة.')
            : F.__('البيع لهذا العميل موقوف.'),
        ])
      )
    )
  }

  static blocked($customer: any, $settings: any): any {
    return (
      R.same(R.prop($customer, 'alert_type'), CustomerFlags.BLOCK) &&
      R.t(CustomerFlags.on($settings, CustomerFlags.ALERTS)) &&
      R.t(CustomerFlags.on($settings, CustomerFlags.BLOCKING))
    )
  }

  static on($settings: any, $key: any): any {
    $key = R.s($key)
    return (R.at($settings, $key) ?? '1') !== '0'
  }

  static async settings($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return R.call(
      await R.call(
        R.call(Setting.query().where('business_id', $businessId), 'whereIn', [
          'key',
          R.m(R.spread(CustomerFlags.TOGGLES), [R.NEXT, CustomerFlags.BIRTHDAY_DAYS]),
        ]),
        'pluck',
        ['value', 'key']
      ),
      'all',
      []
    )
  }
}
R.register(CustomerFlags)
