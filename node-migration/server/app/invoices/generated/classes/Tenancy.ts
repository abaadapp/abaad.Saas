// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { R } from '../../render/runtime.js'

export class Tenancy {
  static fqcn = 'App\\Support\\Tenancy'

  static async platform($key: any, $default: any = null): Promise<any> {
    let $value: any
    $key = R.s($key)
    $value = await R.call(
      R.call(Setting.query().whereNull('business_id'), 'where', ['key', $key]),
      'value',
      ['value']
    )
    return $value == null || $value === '' ? $default : $value
  }
}
R.register(Tenancy)
