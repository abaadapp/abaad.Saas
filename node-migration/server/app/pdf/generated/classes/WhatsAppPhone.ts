// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Digits } from './Digits.js'
import { R, F } from '../../runtime/index.js'

export class WhatsAppPhone {
  static fqcn = 'App\\Support\\WhatsAppPhone'

  static isValid($raw: any): any {
    if ($raw != null) $raw = R.s($raw)
    return WhatsAppPhone.normalize($raw) != null
  }

  static normalize($raw: any, $default: any = null): any {
    let _t1: any, $digits: any
    if ($raw != null) $raw = R.s($raw)
    if ($default != null) $default = R.s($default)
    if (F.blank($raw)) {
      return null
    }
    $default = R.t((_t1 = $default)) ? _t1 : R.s(F.config('whatsapp.default_country_code', '968'))
    $digits = F.preg_replace('/\\D+/', '', R.s(Digits.western($raw))) ?? ''
    if ($digits === '') {
      return null
    }
    if (F.str_starts_with($digits, '00')) {
      $digits = F.substr($digits, 2)
    }
    if (F.strlen($digits) <= 9) {
      $digits = R.s($default) + F.ltrim($digits, '0')
    }
    return F.strlen($digits) >= 8 && F.strlen($digits) <= 15 ? $digits : null
  }
}
R.register(WhatsAppPhone)
