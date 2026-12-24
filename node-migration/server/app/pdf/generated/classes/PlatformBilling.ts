// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Setting } from './Setting.js'
import { Tenancy } from './Tenancy.js'
import { R, F, Storage } from '../../runtime/index.js'

export class PlatformBilling {
  static fqcn = 'App\\Support\\PlatformBilling'
  static get INLINE_MAX(): any {
    return R.once(this, 'INLINE_MAX', () => 1024 * 1024)
  }
  static get LOGO(): any {
    return R.once(this, 'LOGO', () => 'billing_logo')
  }
  static get RULES(): any {
    return R.once(this, 'RULES', () =>
      R.m(
        ['platform_vat_rate', R.l('nullable', 'numeric', 'min:0', 'max:100')],
        ['billing_vat_number', R.l('nullable', 'string', 'max:40')],
        ['invoice_payment_methods', R.l('nullable', 'string', 'max:1000')],
        ['billing_bank_name', R.l('nullable', 'string', 'max:120')],
        ['billing_bank_account_name', R.l('nullable', 'string', 'max:150')],
        ['billing_bank_account_number', R.l('nullable', 'string', 'max:40')],
        ['billing_bank_iban', R.l('nullable', 'string', 'max:40')],
        ['signup_quote_valid_days', R.l('nullable', 'integer', 'min:1', 'max:90')],
        ['signup_quote_language', R.l('nullable', 'in:ar,en')],
        ['signup_quote_footer', R.l('nullable', 'string', 'max:500')],
        ['signup_agreement_required', R.l('nullable', 'in:0,1')]
      )
    )
  }

  static async logoData($path: any): Promise<any> {
    let $disk: any, _t1: any
    if ($path != null) $path = R.s($path)
    $path = F.trim(R.s($path))
    if ($path === '') {
      return null
    }
    if (F.str_starts_with($path, 'data:')) {
      return $path
    }
    try {
      $disk = Storage.disk('public')
      if (
        R.t(await R.call($disk, 'exists', [$path])) &&
        R.cmp(R.call($disk, 'size', [$path]), PlatformBilling.INLINE_MAX) <= 0
      ) {
        return (
          'data:' +
          R.s(R.t((_t1 = R.call($disk, 'mimeType', [$path]))) ? _t1 : 'image/png') +
          ';base64,' +
          R.s(F.base64_encode(await R.call($disk, 'get', [$path])))
        )
      }
    } catch (err: any) {
      err = R.caught(err)
      {
      }
    }
    return null
  }

  static async settings(): Promise<any> {
    let $rows: any, $out: any, $key: any, $value: any
    $rows = await R.call(
      R.call(Setting.query().whereNull('business_id'), 'whereIn', [
        'key',
        R.m(
          R.spread(F.array_keys(PlatformBilling.RULES)),
          [R.NEXT, PlatformBilling.LOGO],
          [R.NEXT, 'app_name']
        ),
      ]),
      'pluck',
      ['value', 'key']
    )
    $out = R.l()
    L1: for (const [, v1] of R.each(
      R.m(
        R.spread(F.array_keys(PlatformBilling.RULES)),
        [R.NEXT, PlatformBilling.LOGO],
        [R.NEXT, 'app_name']
      )
    )) {
      $key = v1
      $value = F.trim(R.s(await R.call($rows, 'get', [$key])))
      $out = R.put($out, [$key], R.cp($value === '' ? null : $value))
    }
    return $out
  }

  static async snapshot(): Promise<any> {
    let $s: any, $bank: any, _t1: any, _t2: any
    $s = await PlatformBilling.settings()
    $bank = F.array_filter(
      R.m(
        ['bank', R.at($s, 'billing_bank_name')],
        ['name', R.at($s, 'billing_bank_account_name')],
        ['number', R.at($s, 'billing_bank_account_number')],
        ['iban', R.at($s, 'billing_bank_iban')]
      )
    )
    return R.m(
      ['app_name', R.t((_t1 = R.at($s, 'app_name'))) ? _t1 : F.__('أبعاد')],
      ['logo', R.at($s, PlatformBilling.LOGO)],
      ['payment_methods', R.at($s, 'invoice_payment_methods')],
      ['bank', R.t((_t2 = $bank)) ? _t2 : null],
      ['vat_number', R.at($s, 'billing_vat_number')],
      ['footer', R.at($s, 'signup_quote_footer')]
    )
  }

  static async vatRate(): Promise<any> {
    return F.max(0, R.num(await Tenancy.platform('platform_vat_rate', 0)))
  }
}
R.register(PlatformBilling)
