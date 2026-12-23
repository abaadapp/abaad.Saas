// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { OrderStatus } from './OrderStatus.js'
import { SalesChannel } from './SalesChannel.js'
import { ShopClock } from './ShopClock.js'
import { FlowerOrder } from './FlowerOrder.js'
import { R, F, MessageSelector } from '../../render/runtime.js'

export class SaleCells {
  static fqcn = 'App\\Support\\Lists\\SaleCells'

  static confirmation($o: any): any {
    let $pending: any,
      $at: any,
      $by: any,
      $lang: any,
      $when: any,
      _t1: any,
      $state: any,
      $label: any
    $pending = R.same(R.prop($o, 'status'), OrderStatus.PENDING)
    if (
      R.prop($o, 'confirmed_at') == null &&
      !R.t($pending) &&
      !R.same(R.prop($o, 'channel'), SalesChannel.WEBSITE)
    ) {
      return null
    }
    if (R.prop($o, 'confirmed_at') != null) {
      $at = R.call(R.call(R.prop($o, 'confirmed_at'), 'copy', []), 'setTimezone', [
        ShopClock.zone(),
      ])
      $by =
        R.prop($o, 'confirmed_by_name') != null && F.trim(R.prop($o, 'confirmed_by_name')) !== ''
          ? R.prop($o, 'confirmed_by_name')
          : null
      $lang = R.call(F.app(), 'getLocale', [])
      $when =
        R.prop($o, 'ordered_at') != null &&
        R.t(
          R.call($at, 'isSameDay', [
            R.call(R.call(R.prop($o, 'ordered_at'), 'copy', []), 'setTimezone', [ShopClock.zone()]),
          ])
        )
          ? ShopClock.time($at, $lang)
          : R.s(R.call($at, 'format', ['d/m'])) +
            R.s($lang === 'en' ? ', ' : '، ') +
            R.s(ShopClock.time($at, $lang))
      return R.m(
        ['state', 'confirmed'],
        ['by', $by],
        ['by_id', R.prop($o, 'confirmed_by') != null ? R.int(R.prop($o, 'confirmed_by')) : null],
        ['at', R.call($at, 'format', ['Y-m-d H:i'])],
        [
          'label',
          $by != null
            ? F.__('أكّده: :name — :when', R.m(['name', $by], ['when', $when]))
            : F.__('مؤكّد — :when، الموظف غير معروف', R.m(['when', $when])),
        ]
      )
    }
    ;((_t1 = R.t($pending)
      ? R.l('pending', F.__('بانتظار التأكيد'))
      : R.same(R.prop($o, 'status'), OrderStatus.CANCELLED)
        ? R.l('none', F.__('لا تأكيد مسجَّل'))
        : R.l('unknown', F.__('مؤكّد — الموظف غير معروف'))),
      ($state = R.at(_t1, 0)),
      ($label = R.at(_t1, 1)),
      _t1)
    return R.m(['state', $state], ['by', null], ['by_id', null], ['at', null], ['label', $label])
  }

  static count($noun: any, $n: any): any {
    let $forms: any, $line: any
    $noun = R.s($noun)
    $n = R.int($n)
    $forms = R.m(
      ['منتج', '{0} لا منتجات|{1} منتج واحد|{2} منتجان|[3,10] :count منتجات|[11,*] :count منتجًا'],
      ['قطعة', '{0} لا قطع|{1} قطعة واحدة|{2} قطعتان|[3,10] :count قطع|[11,*] :count قطعة'],
      [
        'إضافة',
        '{0} لا إضافات|{1} إضافة واحدة|{2} إضافتان|[3,10] :count إضافات|[11,*] :count إضافةً',
      ]
    )
    $line = R.call(new MessageSelector(), 'choose', [
      F.__(R.at($forms, $noun)),
      $n,
      R.call(F.app(), 'getLocale', []),
    ])
    return F.str_replace(':count', R.s($n), $line)
  }

  static handover($type: any, $from: any, $until: any = null): any {
    let $kind: any, $when: any, $name: any
    if ($type != null) $type = R.s($type)
    $kind = F.in_array($type, R.l(FlowerOrder.DELIVERY, FlowerOrder.PICKUP), true) ? $type : null
    if ($kind == null && $from == null) {
      return null
    }
    $when = $from != null ? SaleCells.window($from, $until) : null
    $name = $kind != null ? FlowerOrder.fulfillmentLabel($kind) : null
    return R.m(
      ['kind', $kind],
      ['type', $name],
      ['when', $when],
      [
        'label',
        $name != null && $when != null
          ? R.s($name) + ' — ' + R.s($when)
          : $name != null
            ? R.s($name) + ' — ' + R.s(F.__('لم يُحدد موعد'))
            : R.s($when),
      ]
    )
  }

  static moment($at: any): any {
    let $lang: any
    $lang = R.call(F.app(), 'getLocale', [])
    $at = R.call(R.call($at, 'copy', []), 'setTimezone', [ShopClock.zone()])
    return (
      R.s(R.call($at, 'format', ['d/m/Y'])) +
      R.s($lang === 'en' ? ', ' : '، ') +
      R.s(ShopClock.time($at, $lang))
    )
  }

  static products($lines: any, $pieces: any, $addons: any = 0): any {
    $lines = R.int($lines)
    $addons = R.int($addons)
    $pieces = R.int(F.round(R.num($pieces)))
    return R.m(
      ['lines', $lines],
      ['pieces', $pieces],
      ['addons', $addons],
      [
        'label',
        $lines === 0
          ? F.__('لا منتجات')
          : R.s(SaleCells.count('منتج', $lines)) + ' — ' + R.s(SaleCells.count('قطعة', $pieces)),
      ],
      ['addons_label', R.cmp($addons, 0) > 0 ? '+ ' + R.s(SaleCells.count('إضافة', $addons)) : null]
    )
  }

  static window($from: any, $until: any = null): any {
    let $zone: any, $out: any
    $zone = ShopClock.zone()
    $from = R.call(R.call($from, 'copy', []), 'setTimezone', [$zone])
    $out = SaleCells.moment($from)
    if ($until != null && R.t(R.call($until, 'greaterThan', [$from]))) {
      $until = R.call(R.call($until, 'copy', []), 'setTimezone', [$zone])
      $out =
        R.s($out) +
        (' – ' +
          R.s(
            R.t(R.call($until, 'isSameDay', [$from]))
              ? ShopClock.time($until, R.call(F.app(), 'getLocale', []))
              : SaleCells.moment($until)
          ))
    }
    return $out
  }
}
R.register(SaleCells)
