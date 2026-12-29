// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { R, F, Cache } from '../../render/runtime.js'

export class LiveStamp {
  static fqcn = 'App\\Support\\LiveStamp'
  static get PREFIX(): any {
    return R.once(this, 'PREFIX', () => 'live-stamp:')
  }
  static get _dirty(): any {
    return R.sget(this, 'dirty', () => R.l())
  }
  static set _dirty(v: any) {
    R.sset(this, 'dirty', v)
  }

  static current($businessId: any): any {
    let $values: any
    $businessId = R.int($businessId)
    try {
      $values = Cache.many(
        R.l(R.s(LiveStamp.PREFIX) + R.s($businessId), R.s(LiveStamp.PREFIX) + '0')
      )
    } catch (err: any) {
      {
        return '0.0'
      }
    }
    return (
      R.s(R.at($values, R.s(LiveStamp.PREFIX) + R.s($businessId)) ?? '0') +
      '.' +
      R.s(R.at($values, R.s(LiveStamp.PREFIX) + '0') ?? '0')
    )
  }

  static pending($businessId: any): any {
    $businessId = R.int($businessId)
    return R.at(LiveStamp._dirty, $businessId) != null || R.at(LiveStamp._dirty, 0) != null
  }

  static writtenTable($sql: any): any {
    let $m: any
    $sql = R.s($sql)
    if (
      R.t(
        F.preg_match(
          '/^\\s*(?:insert\\s+(?:or\\s+\\w+\\s+)?into|update|delete\\s+from)\\s+[`"\\[]?(\\w+)/i',
          $sql,
          (m: any) => ($m = m)
        )
      )
    ) {
      return F.strtolower(R.at($m, 1))
    }
    return null
  }
}
R.register(LiveStamp)
