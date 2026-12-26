// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Baisa } from './Baisa.js'
import { BoutiqueReturnNetting } from './BoutiqueReturnNetting.js'
import { BoutiqueSwitches } from './BoutiqueSwitches.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { VatLines } from './VatLines.js'
import { Vat } from './Vat.js'
import { R, F, BigInteger, DB } from '../../render/runtime.js'

export class BoutiqueMoney {
  static fqcn = 'App\\Support\\BoutiqueMoney'
  static get BEFORE_VAT(): any {
    return R.once(this, 'BEFORE_VAT', () => 'before_vat')
  }
  static get AS_RECORDED(): any {
    return R.once(this, 'AS_RECORDED', () => 'as_recorded')
  }
  static get LINE(): any {
    return R.once(this, 'LINE', () => 'line')
  }

  static baisa($x: any): any {
    return R.int(F.round(R.num($x) * 1000))
  }

  static carriesItsRule($item: any): any {
    return (
      (R.prop($item, 'boutique_vat_rate') ?? null) != null ||
      (R.prop($item, 'boutique_agreed_price') ?? null) != null
    )
  }

  static carriesItsRuleSql($alias: any = 'order_items'): any {
    $alias = R.s($alias)
    return (
      '' +
      '(' +
      R.s($alias) +
      '.boutique_vat_rate IS NOT NULL OR ' +
      R.s($alias) +
      '.boutique_agreed_price IS NOT NULL)'
    )
  }

  static commission($amountB: any, $rateH: any): any {
    let $x: any
    $amountB = R.int($amountB)
    $rateH = R.int($rateH)
    $x = R.num($amountB) * R.num($rateH)
    return R.cmp($x, 0) >= 0
      ? F.intdiv(R.add($x, 5000), 10000)
      : -F.intdiv(-R.num($x) + 5000, 10000)
  }

  static gross($quantity: any, $unitPrice: any): any {
    return R.call(
      Baisa.halfUp(
        R.call(BigInteger.of(Baisa.of(R.num($quantity))), 'multipliedBy', [
          Baisa.of(R.num($unitPrice)),
        ]),
        BigInteger.of(1000)
      ),
      'toInt',
      []
    )
  }

  static groupNet($gross: any, $rate: any): any {
    let $g: any
    $g = BoutiqueMoney.baisa($gross)
    return Baisa.toMoney(R.num($g) - R.num(BoutiqueMoney.commission($g, BoutiqueMoney.rate($rate))))
  }

  static item($item: any): any {
    let $agreed: any, $nettedB: any, $nettedQ: any
    $agreed = R.prop($item, 'boutique_agreed_price') ?? null
    $nettedB = R.int(R.prop($item, 'netted_gross_b') ?? 0)
    $nettedQ = R.int(R.prop($item, 'netted_quantity') ?? 0)
    return BoutiqueMoney.split(
      R.num(BoutiqueMoney.baisa(R.prop($item, 'total'))) - R.num($nettedB),
      BoutiqueMoney.rate(R.prop($item, 'boutique_rate') ?? 0),
      BoutiqueMoney.rate(R.prop($item, 'boutique_vat_rate') ?? 0),
      $agreed == null
        ? null
        : BoutiqueMoney.gross(
            R.num(R.prop($item, 'quantity') ?? 0) - R.num($nettedQ),
            R.num($agreed)
          )
    )
  }

  static joinNetted($query: any, $businessId: any, $alias: any = 'order_items'): any {
    let $n: any
    $businessId = R.int($businessId)
    $alias = R.s($alias)
    $n = BoutiqueMoney.nettedAlias($alias)
    return R.call($query, 'leftJoin', [
      DB.raw('(' + R.s(BoutiqueMoney.nettedSql($businessId)) + ') ' + R.s($n)),
      R.s($n) + '.netted_item',
      '=',
      R.s($alias) + '.id',
    ])
  }

  static async netted($businessId: any, $orderItemIds: any): Promise<any> {
    let $ids: any
    $businessId = R.int($businessId)
    $ids = F.array_values(F.array_unique(F.array_filter(F.array_map('intval', $orderItemIds))))
    if (R.same($ids, R.l())) {
      return R.l()
    }
    return R.call(
      R.call(
        await R.call(
          await R.call(
            R.call(DB.query(), 'fromRaw', [
              '(' + R.s(BoutiqueMoney.nettedSql($businessId)) + ') netted',
            ]),
            'whereIntegerInRaw',
            ['netted.netted_item', $ids]
          ),
          'get',
          []
        ),
        'mapWithKeys',
        [
          ($r: any): any =>
            R.m([
              R.int(R.prop($r, 'netted_item')),
              R.m(
                ['quantity', R.int(R.prop($r, 'netted_quantity'))],
                ['gross_b', R.int(R.prop($r, 'netted_gross_b'))]
              ),
            ]),
        ]
      ),
      'all',
      []
    )
  }

  static nettedAlias($alias: any): any {
    $alias = R.s($alias)
    return R.s($alias) + '_netted'
  }

  static nettedSql($businessId: any): any {
    let $counted: any
    $businessId = R.int($businessId)
    $counted = "'" + F.implode("', '", BoutiqueReturnNetting.COUNTED) + "'"
    return (
      'SELECT n.order_item_id AS netted_item,' +
      ' CAST(SUM(CAST(ROUND(n.gross * 1000) AS BIGINT)) AS BIGINT) AS netted_gross_b,' +
      ' CAST(SUM(n.quantity) AS BIGINT) AS netted_quantity' +
      ' FROM boutique_return_nettings n' +
      ' WHERE n.business_id = ' +
      R.s(R.int($businessId)) +
      ('' + ' AND n.status IN (' + R.s($counted) + ')') +
      ' GROUP BY n.order_item_id'
    )
  }

  static async preloadNetted($rows: any, $businessId: any): Promise<any> {
    let $netted: any, $row: any, $n: any
    $businessId = R.int($businessId)
    $rows = F.collect($rows)
    $netted = await BoutiqueMoney.netted(
      $businessId,
      R.call(R.call($rows, 'map', [($r: any): any => R.int(R.prop($r, 'id') ?? 0)]), 'all', [])
    )
    L1: for (const [, v1] of R.each($rows)) {
      $row = v1
      $n = R.at($netted, R.int(R.prop($row, 'id') ?? 0)) ?? R.m(['quantity', 0], ['gross_b', 0])
      if (R.isA($row, 'Illuminate\\Database\\Eloquent\\Model')) {
        R.call($row, 'setAttribute', ['netted_gross_b', R.at($n, 'gross_b')])
        R.call($row, 'setAttribute', ['netted_quantity', R.at($n, 'quantity')])
        R.call($row, 'syncOriginalAttributes', [R.l('netted_gross_b', 'netted_quantity')])
      } else {
        R.setProp($row, 'netted_gross_b', R.at($n, 'gross_b'))
        R.setProp($row, 'netted_quantity', R.at($n, 'quantity'))
      }
    }
  }

  static rate($rate: any): any {
    return R.int(F.round(R.num($rate) * 100))
  }

  static async rule($businessId: any, $at: any = null): Promise<any> {
    let $since: any
    $businessId = R.int($businessId)
    $since = await AccountingPolicies.since($businessId, BoutiqueSwitches.COMMISSION_BEFORE_VAT)
    return $since != null && R.t(R.call($since, 'lte', [$at ?? F.now()]))
      ? BoutiqueMoney.BEFORE_VAT
      : BoutiqueMoney.AS_RECORDED
  }

  static split($grossB: any, $rateH: any, $vatH: any = 0, $agreedB: any = null): any {
    let $from: any, $vat: any, $base: any, $commission: any
    $grossB = R.int($grossB)
    $rateH = R.int($rateH)
    $vatH = R.int($vatH)
    if ($agreedB != null) $agreedB = R.int($agreedB)
    $from = $agreedB ?? $grossB
    $vat = R.cmp($vatH, 0) > 0 ? VatLines.lineTax($from, R.div(R.num($vatH), 100), true) : 0
    $base = R.num($from) - R.num($vat)
    $commission = BoutiqueMoney.commission($base, $rateH)
    return R.m(
      ['gross', $grossB],
      ['agreed', $from],
      ['adjustment', R.num($grossB) - R.num($from)],
      ['vat', $vat],
      ['base', $base],
      ['commission', $commission],
      ['net', R.num($base) - R.num($commission)]
    )
  }

  static sql($alias: any = 'order_items', $netted: any = false): any {
    let $gross: any,
      $quantity: any,
      $n: any,
      $agreed: any,
      $rate: any,
      $vatRate: any,
      $vat: any,
      $base: any,
      $commission: any
    $alias = R.s($alias)
    $netted = R.t($netted)
    $gross = '' + 'CAST(ROUND(' + R.s($alias) + '.total * 1000) AS BIGINT)'
    $quantity = '' + 'CAST(' + R.s($alias) + '.quantity AS BIGINT)'
    if (R.t($netted)) {
      $n = BoutiqueMoney.nettedAlias($alias)
      $gross = '' + '(' + R.s($gross) + ' - COALESCE(' + R.s($n) + '.netted_gross_b, 0))'
      $quantity = '' + '(' + R.s($quantity) + ' - COALESCE(' + R.s($n) + '.netted_quantity, 0))'
    }
    $agreed =
      '' +
      '(CASE WHEN ' +
      R.s($alias) +
      '.boutique_agreed_price IS NULL THEN ' +
      R.s($gross) +
      ' ELSE CAST(ROUND(' +
      R.s($alias) +
      '.boutique_agreed_price * 1000) AS BIGINT) * ' +
      R.s($quantity) +
      ' END)'
    $rate = '' + 'CAST(ROUND(COALESCE(' + R.s($alias) + '.boutique_rate, 0) * 100) AS BIGINT)'
    $vatRate =
      '' + 'CAST(ROUND(COALESCE(' + R.s($alias) + '.boutique_vat_rate, 0) * 100) AS BIGINT)'
    $vat =
      '' +
      '((2 * ' +
      R.s($agreed) +
      ' * ' +
      R.s($vatRate) +
      ' + (10000 + ' +
      R.s($vatRate) +
      ')) / (2 * (10000 + ' +
      R.s($vatRate) +
      ')))'
    $base = '' + '(' + R.s($agreed) + ' - ' + R.s($vat) + ')'
    $commission = '' + '((' + R.s($base) + ' * ' + R.s($rate) + ' + 5000) / 10000)'
    return R.m(
      ['gross', $gross],
      ['agreed', $agreed],
      ['vat', $vat],
      ['base', $base],
      ['commission', $commission],
      ['net', '' + '(' + R.s($base) + ' - ' + R.s($commission) + ')'],
      ['quantity', $quantity]
    )
  }

  static async vatInside($businessId: any, $product: any, $rule: any): Promise<any> {
    let $rate: any
    $businessId = R.int($businessId)
    $rule = R.s($rule)
    if (!R.same($rule, BoutiqueMoney.BEFORE_VAT) || !R.t(await Vat.inclusive($businessId))) {
      return null
    }
    $rate = await Vat.rateFor($product, $businessId)
    return R.cmp($rate, 0) > 0 ? F.round($rate, 2) : null
  }
}
R.register(BoutiqueMoney)
