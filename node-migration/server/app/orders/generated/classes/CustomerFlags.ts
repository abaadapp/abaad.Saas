// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { R, F, Carbon } from '../../render/runtime.js'
import { CustomerFlags as Base } from '../../../invoices/generated/classes/CustomerFlags.js'
import { extend } from '../../render/extend.js'

export const CustomerFlags: any = extend(
  Base,
  class extends (Base as any) {
    static get ALERT_TYPES(): any {
      return R.once(this, 'ALERT_TYPES', () => R.l(CustomerFlags.WARNING, CustomerFlags.BLOCK))
    }
    static get WARNING(): any {
      return R.once(this, 'WARNING', () => 'warning')
    }
    static get DEFAULT_REMINDER_DAYS(): any {
      return R.once(this, 'DEFAULT_REMINDER_DAYS', () => 7)
    }
    static get MAX_REMINDER_DAYS(): any {
      return R.once(this, 'MAX_REMINDER_DAYS', () => 30)
    }

    static async context($customer: any, $settings: any, $today: any = null): Promise<any> {
      let $alert: any, $type: any, $birthdayIn: any, $days: any
      $alert = null
      if (
        R.t(CustomerFlags.on($settings, CustomerFlags.ALERTS)) &&
        F.in_array(R.prop($customer, 'alert_type'), CustomerFlags.ALERT_TYPES, true)
      ) {
        $type = R.prop($customer, 'alert_type')
        if (
          R.same($type, CustomerFlags.BLOCK) &&
          !R.t(CustomerFlags.on($settings, CustomerFlags.BLOCKING))
        ) {
          $type = CustomerFlags.WARNING
        }
        $alert = R.m(['type', $type], ['reason', R.s(R.prop($customer, 'alert_reason') ?? '')])
      }
      $birthdayIn = null
      if (
        R.t(CustomerFlags.on($settings, CustomerFlags.BIRTHDAYS)) &&
        R.t(CustomerFlags.on($settings, CustomerFlags.BIRTHDAY_POS))
      ) {
        $days = CustomerFlags.daysToBirthday($customer, $today)
        if ($days != null && R.cmp($days, CustomerFlags.reminderDays($settings)) <= 0) {
          $birthdayIn = $days
        }
      }
      return R.m(
        ['alert', $alert],
        ['birthday_in', $birthdayIn],
        [
          'note',
          R.t(CustomerFlags.on($settings, CustomerFlags.NOTES_IN_POS)) &&
          F.filled(await R.prop($customer, 'notes'))
            ? R.s(await R.prop($customer, 'notes'))
            : null,
        ]
      )
    }

    static daysToBirthday($customer: any, $today: any = null): any {
      let $next: any
      if (R.prop($customer, 'birth_day') == null || R.prop($customer, 'birth_month') == null) {
        return null
      }
      $today = R.call(R.call($today ?? Carbon.today(), 'copy', []), 'startOfDay', [])
      $next = CustomerFlags.occurrence(
        R.int(R.prop($customer, 'birth_month')),
        R.int(R.prop($customer, 'birth_day')),
        R.int(R.prop($today, 'year'))
      )
      if (R.t(R.call($next, 'lt', [$today]))) {
        $next = CustomerFlags.occurrence(
          R.int(R.prop($customer, 'birth_month')),
          R.int(R.prop($customer, 'birth_day')),
          R.int(R.prop($today, 'year')) + 1
        )
      }
      return R.int(R.call($today, 'diffInDays', [$next]))
    }

    static occurrence($month: any, $day: any, $year: any): any {
      let $lastDay: any
      $month = R.int($month)
      $day = R.int($day)
      $year = R.int($year)
      $lastDay = R.prop(Carbon.create($year, $month, 1), 'daysInMonth')
      return R.call(Carbon.create($year, $month, F.min($day, $lastDay)), 'startOfDay', [])
    }

    static reminderDays($settings: any): any {
      let $n: any
      $n = R.int(
        R.at($settings, CustomerFlags.BIRTHDAY_DAYS) ?? CustomerFlags.DEFAULT_REMINDER_DAYS
      )
      return F.max(0, F.min(CustomerFlags.MAX_REMINDER_DAYS, $n))
    }
  }
)
