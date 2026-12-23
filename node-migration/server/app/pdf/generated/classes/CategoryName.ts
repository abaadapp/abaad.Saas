// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { Lexicon } from './Lexicon.js'
import { R, F } from '../../runtime/index.js'

export class CategoryName {
  static fqcn = 'App\\Support\\CategoryName'

  static arabicOnly($text: any): any {
    $text = R.s($text)
    return F.preg_match('/\\p{Arabic}/u', $text) === 1 && F.preg_match('/[A-Za-z]/', $text) === 0
  }

  static display($name: any, $nameEn: any, $locale: any): any {
    if ($name != null) $name = R.s($name)
    if ($nameEn != null) $nameEn = R.s($nameEn)
    $locale = R.s($locale)
    $name = R.s($name)
    if ($locale !== 'en') {
      return $name
    }
    if (F.filled($nameEn) && !R.t(CategoryName.arabicOnly(R.s($nameEn)))) {
      return R.s($nameEn)
    }
    return Lexicon.translate($name) ?? $name
  }
}
R.register(CategoryName)
