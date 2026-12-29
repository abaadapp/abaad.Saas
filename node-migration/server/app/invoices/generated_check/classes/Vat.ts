// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { R, F, Carbon, DB } from '../../render/runtime.js'

export class Vat {
  static fqcn = 'App\\Support\\Vat'
  static get DEFAULT_OFF_FROM(): any {
    return R.once(this, 'DEFAULT_OFF_FROM', () => '2026-10-25 00:00:00')
  }

  static async enabled($businessId: any): Promise<any> {
    let $value: any
    $businessId = R.int($businessId)
    $value = await R.call(
      R.call(Setting.query().where('business_id', $businessId), 'where', ['key', 'vat_enabled']),
      'value',
      ['value']
    )
    if ($value != null) {
      return R.s($value) === '1'
    }
    return await Vat.predatesDefaultOff($businessId)
  }

  static async filedThrough($businessId: any): Promise<any> {
    let $value: any
    $businessId = R.int($businessId)
    $value = await R.call(
      R.call(Setting.query().where('business_id', $businessId), 'where', [
        'key',
        'vat_filed_through',
      ]),
      'value',
      ['value']
    )
    return R.t($value) ? R.call(Carbon.parse($value), 'endOfDay', []) : null
  }

  static async inclusive($businessId: any): Promise<any> {
    let $value: any
    $businessId = R.int($businessId)
    $value =
      (await R.call(
        R.call(Setting.query().where('business_id', $businessId), 'where', ['key', 'tax_mode']),
        'value',
        ['value']
      )) ??
      (await R.call(
        R.call(Setting.query().whereNull('business_id'), 'where', ['key', 'tax_mode']),
        'value',
        ['value']
      ))
    return $value === 'inclusive'
  }

  static async isFiled($businessId: any, $date: any): Promise<any> {
    let $filed: any
    $businessId = R.int($businessId)
    $filed = await Vat.filedThrough($businessId)
    return $filed != null && $date != null && R.t(R.call(Carbon.parse($date), 'lte', [$filed]))
  }

  static async predatesDefaultOff($businessId: any): Promise<any> {
    let $created: any
    $businessId = R.int($businessId)
    $created = await R.call(R.call(DB.table('businesses'), 'where', ['id', $businessId]), 'value', [
      'created_at',
    ])
    return (
      $created != null &&
      R.t(
        R.call(Carbon.parse($created), 'lt', [
          Carbon.parse(Vat.DEFAULT_OFF_FROM, F.config('app.timezone')),
        ])
      )
    )
  }

  static async rate($businessId: any): Promise<any> {
    let $value: any
    $businessId = R.int($businessId)
    if (!R.t(await Vat.enabled($businessId))) {
      return 0
    }
    $value =
      (await R.call(
        R.call(Setting.query().where('business_id', $businessId), 'where', ['key', 'vat_rate']),
        'value',
        ['value']
      )) ??
      (await R.call(
        R.call(Setting.query().whereNull('business_id'), 'where', ['key', 'vat_rate']),
        'value',
        ['value']
      ))
    return F.max(0, R.num($value ?? 5))
  }

  static async rateFor($product: any, $businessId: any): Promise<any> {
    let $default: any
    $businessId = R.int($businessId)
    if (!R.t(await Vat.enabled($businessId))) {
      return 0
    }
    $default = await Vat.rate($businessId)
    return R.t($product) ? R.call($product, 'taxRate', [$default]) : $default
  }
}
R.register(Vat)
