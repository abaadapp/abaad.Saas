// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F } from '../../runtime/index.js'

export class NameTransliterator {
  static fqcn = 'App\\Support\\NameTransliterator'

  static isArabic($s: any): any {
    $s = R.s($s)
    return R.t(F.preg_match('/[\\x{0600}-\\x{06FF}]/u', $s))
  }
}
R.register(NameTransliterator)
