// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F } from '../../render/runtime.js'

export class Digits {
  static fqcn = 'App\\Support\\Digits'
  static get EASTERN(): any {
    return R.once(this, 'EASTERN', () =>
      R.l(
        '٠',
        '١',
        '٢',
        '٣',
        '٤',
        '٥',
        '٦',
        '٧',
        '٨',
        '٩',
        '۰',
        '۱',
        '۲',
        '۳',
        '۴',
        '۵',
        '۶',
        '۷',
        '۸',
        '۹'
      )
    )
  }
  static get WESTERN(): any {
    return R.once(this, 'WESTERN', () =>
      R.l(
        '0',
        '1',
        '2',
        '3',
        '4',
        '5',
        '6',
        '7',
        '8',
        '9',
        '0',
        '1',
        '2',
        '3',
        '4',
        '5',
        '6',
        '7',
        '8',
        '9'
      )
    )
  }

  static western($value: any): any {
    if (F.is_array($value)) {
      return F.array_map(
        ($item: any): any =>
          F.is_array($item) || F.is_string($item) ? Digits.western($item) : $item,
        $value
      )
    }
    return $value == null ? null : F.str_replace(Digits.EASTERN, Digits.WESTERN, $value)
  }
}
R.register(Digits)
