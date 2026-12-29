// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Vat } from './Vat.js'
import { ClosedPeriod } from './ClosedPeriod.js'
import { Setting } from './Setting.js'
import { R, F, Carbon } from '../../render/runtime.js'

export class BooksPeriod {
  static fqcn = 'App\\Support\\BooksPeriod'
  static get REASON_MAX(): any {
    return R.once(this, 'REASON_MAX', () => 120)
  }
  static get SETTING(): any {
    return R.once(this, 'SETTING', () => 'books_closed_through')
  }

  static async assertOpen($businessId: any, $date: any): Promise<any> {
    let $books: any, $filed: any, $byVat: any, $closed: any
    $businessId = R.int($businessId)
    $books = await BooksPeriod.booksClosedThrough($businessId)
    $filed = await Vat.filedThrough($businessId)
    $byVat = $filed != null && ($books == null || R.t(R.call($filed, 'gte', [$books])))
    $closed = R.t($byVat) ? $filed : $books
    if (
      $closed == null ||
      R.cmp(R.call($date, 'toDateString', []), R.call($closed, 'toDateString', [])) > 0
    ) {
      return null
    }
    R.raise(new ClosedPeriod($date, $closed, $byVat))
  }

  static async booksClosedThrough($businessId: any): Promise<any> {
    let $value: any
    $businessId = R.int($businessId)
    $value = await R.call(
      R.call(Setting.query().where('business_id', $businessId), 'where', [
        'key',
        BooksPeriod.SETTING,
      ]),
      'value',
      ['value']
    )
    return R.t($value) ? R.call(Carbon.parse($value), 'endOfDay', []) : null
  }

  static async closedThrough($businessId: any): Promise<any> {
    let $dates: any
    $businessId = R.int($businessId)
    $dates = F.array_filter(
      R.l(await BooksPeriod.booksClosedThrough($businessId), await Vat.filedThrough($businessId))
    )
    return R.t($dates) ? F.max($dates) : null
  }

  static fit($head: any, $tail: any = null, $max: any = 255): any {
    $head = R.s($head)
    if ($tail != null) $tail = R.s($tail)
    $max = R.int($max)
    $tail = $tail != null && $tail !== '' ? ' — ' + R.s($tail) : ''
    return F.mb_substr(
      F.mb_substr($head, 0, F.max(0, R.num($max) - F.mb_strlen($tail))) + R.s($tail),
      0,
      $max
    )
  }

  static async openOr($businessId: any, $date: any): Promise<any> {
    let $closed: any
    $businessId = R.int($businessId)
    $closed = await BooksPeriod.closedThrough($businessId)
    return R.t($closed) && R.t(R.call($date, 'lte', [$closed])) ? F.now() : $date
  }
}
R.register(BooksPeriod)
