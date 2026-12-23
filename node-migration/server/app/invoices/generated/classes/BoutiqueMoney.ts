// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Baisa } from './Baisa.js'
import { BoutiqueReturnNetting } from './BoutiqueReturnNetting.js'
import { R, F, BigInteger, DB } from '../../render/runtime.js'

export class BoutiqueMoney {
  static fqcn = 'App\\Support\\BoutiqueMoney'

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
}
R.register(BoutiqueMoney)
