// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { R, F, CarbonImmutable } from '../../runtime/index.js'

export class ShopClock {
  static fqcn = 'App\\Support\\Store\\ShopClock'

  static clock($h: any, $m: any, $lang: any): any {
    let $pm: any, $twelve: any, $suffix: any
    $h = R.int($h)
    $m = R.int($m)
    $lang = R.s($lang)
    $pm = R.cmp($h, 12) >= 0
    $twelve = R.int($h) % R.int(12) === 0 ? 12 : R.int($h) % R.int(12)
    $suffix = ShopClock.lang($lang) === 'en' ? (R.t($pm) ? 'PM' : 'AM') : R.t($pm) ? 'م' : 'ص'
    return R.s($twelve) + ':' + R.s(F.str_pad(R.s($m), 2, '0', 0)) + ' ' + R.s($suffix)
  }

  static lang($lang: any): any {
    $lang = R.s($lang)
    return $lang === 'en' ? 'en' : 'ar'
  }

  static time($at: any, $lang: any): any {
    $lang = R.s($lang)
    $at = R.call(CarbonImmutable.instance($at), 'setTimezone', [ShopClock.zone()])
    return ShopClock.clock(R.prop($at, 'hour'), R.prop($at, 'minute'), $lang)
  }

  static zone(): any {
    return R.s(F.config('app.timezone', 'Asia/Muscat'))
  }
}
R.register(ShopClock)
