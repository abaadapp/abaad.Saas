// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { OrderEdit } from './OrderEdit.js'
import { Baisa } from '../../../invoices/generated/classes/Baisa.js'
import { Business } from '../../../invoices/generated/classes/Business.js'
import { Customer } from '../../../invoices/generated/classes/Customer.js'
import { PointTransaction } from './PointTransaction.js'
import { R, F, BigInteger, RuntimeException } from '../../render/runtime.js'

import { TREATED_FIRST, treatedRefund } from '../../../finance/support/paymob_entries.js'
import { ctx } from '../../../pdf/runtime/ctx.js'

export class TillRedemption {
  static fqcn = 'App\\Support\\TillRedemption'
  static get LINE_EDITS(): any {
    return R.once(this, 'LINE_EDITS', () =>
      R.l(OrderEdit.LINE, OrderEdit.ADDON, OrderEdit.ADD_LINE, OrderEdit.REPLACE_LINE)
    )
  }

  static atSale($points: any, $loyaltyDiscount: any, $gross: any): any {
    $points = R.int($points)
    $loyaltyDiscount = R.num($loyaltyDiscount)
    $gross = R.num($gross)
    if (R.cmp($points, 0) <= 0) {
      return null
    }
    return R.m(
      ['points', $points],
      ['discount_baisa', Baisa.of($loyaltyDiscount)],
      ['gross_baisa', Baisa.of($gross)]
    )
  }

  static async basis($order: any, $items: any = null): Promise<any> {
    let $stored: any
    $stored = R.prop($order, 'loyalty_basis')
    if (
      F.is_array($stored) &&
      R.at($stored, 'points') != null &&
      R.at($stored, 'discount_baisa') != null &&
      R.at($stored, 'gross_baisa') != null
    ) {
      return R.m(
        ['points', R.int(R.at($stored, 'points'))],
        ['discount_baisa', R.int(R.at($stored, 'discount_baisa'))],
        ['gross_baisa', R.int(R.at($stored, 'gross_baisa'))]
      )
    }
    if (
      R.int(R.prop($order, 'redeemed_points')) <= 0 ||
      R.t(await TillRedemption.linesEdited($order))
    ) {
      return null
    }
    return TillRedemption.atSale(
      R.int(R.prop($order, 'redeemed_points')),
      R.call($order, 'loyaltyDiscount', []),
      Baisa.toMoney(
        await TillRedemption.grossOf(
          $items ?? (await R.call(R.call($order, 'items', []), 'get', []))
        )
      )
    )
  }

  static async giveBack($order: any, $before: any): Promise<any> {
    let $after: any, $back: any, $customer: any
    $before = R.int($before)
    $after = R.int(R.prop($order, 'redeemed_points'))
    $back = R.num($before) - R.num($after)
    if (R.cmp($back, 0) <= 0) {
      return null
    }
    if (R.t(R.prop($order, 'customer_id'))) {
      await R.call(
        R.call(Business.query().whereKey(R.prop($order, 'business_id')), 'lockForUpdate', []),
        'first',
        []
      )
    }
    $customer = R.t(R.prop($order, 'customer_id'))
      ? await R.call(
          R.call(
            R.call(Customer.query().whereKey(R.prop($order, 'customer_id')), 'where', [
              'business_id',
              R.prop($order, 'business_id'),
            ]),
            'lockForUpdate',
            []
          ),
          'first',
          []
        )
      : null
    if (!R.t($customer)) {
      return null
    }
    await R.call($customer, 'increment', ['points', $back])
    await PointTransaction.query().create(
      R.m(
        ['business_id', R.prop($customer, 'business_id')],
        ['customer_id', R.prop($customer, 'id')],
        ['order_id', R.prop($order, 'id')],
        ['type', 'earn'],
        ['points', $back],
        ['balance_after', R.int(R.prop(await R.call($customer, 'fresh', []), 'points'))],
        ['note', 'ردّ نقاط بنودٍ أُرجعت من الفاتورة ' + R.s(R.prop($order, 'number'))],
        [
          'source_key',
          'till-return:' + R.s(R.prop($order, 'id')) + ':' + R.s($before) + '-' + R.s($after),
        ]
      )
    )
  }

  static async grossOf($items: any): Promise<any> {
    return R.int(
      await R.call($items, 'sum', [
        ($i: any): any =>
          R.add(
            R.num(Baisa.of(R.num(R.prop($i, 'price')))) * R.int(R.prop($i, 'quantity')),
            Baisa.of(R.num(R.prop($i, 'addons_total')))
          ),
      ])
    )
  }

  static kept($basis: any, $grossB: any, $couponB: any, $nowPoints: any): any {
    let $p: any, $l: any, $g0: any, $g: any, $room: any, $share: any, $discount: any, $points: any
    $grossB = R.int($grossB)
    $couponB = R.int($couponB)
    $nowPoints = R.int($nowPoints)
    $p = R.at($basis, 'points')
    $l = R.at($basis, 'discount_baisa')
    $g0 = R.at($basis, 'gross_baisa')
    $g = R.cmp($g0, 0) > 0 ? F.min($grossB, $g0) : $grossB
    $room = F.max(0, R.num($grossB) - R.num($couponB))
    $share =
      R.cmp($g0, 0) > 0
        ? R.call(
            R.call(R.call(BigInteger.of($l), 'multipliedBy', [$g]), 'quotient', [$g0]),
            'toInt',
            []
          )
        : $l
    $discount = F.min($share, $room)
    $points =
      R.cmp($l, 0) > 0
        ? R.call(
            R.call(
              R.call(R.call(BigInteger.of($p), 'multipliedBy', [$discount]), 'plus', [
                R.num($l) - 1,
              ]),
              'quotient',
              [$l]
            ),
            'toInt',
            []
          )
        : R.cmp($g0, 0) > 0
          ? R.call(
              R.call(
                R.call(R.call(BigInteger.of($p), 'multipliedBy', [$g]), 'plus', [R.num($g0) - 1]),
                'quotient',
                [$g0]
              ),
              'toInt',
              []
            )
          : $p
    if (R.cmp($points, $nowPoints) > 0) {
      $points = F.max(0, $nowPoints)
      $discount =
        R.cmp($p, 0) > 0
          ? F.min(
              $discount,
              R.call(
                R.call(R.call(BigInteger.of($l), 'multipliedBy', [$points]), 'quotient', [$p]),
                'toInt',
                []
              )
            )
          : 0
    }
    return R.m(['discount', $discount], ['points', F.min($p, $points)])
  }

  static async linesEdited($order: any): Promise<any> {
    return await R.call(
      R.call(OrderEdit.query().where('order_id', R.prop($order, 'id')), 'whereIn', [
        'kind',
        TillRedemption.LINE_EDITS,
      ]),
      'exists',
      []
    )
  }

  static async pin($order: any): Promise<any> {
    let $basis: any
    // Node وحدَه (استرجاعات Paymob): كما في pos/support/correction.ts
    if (await treatedRefund(async (sql, v = []) => (await ctx().db.query(sql, v)).rows, Number(R.int(R.prop($order, 'business_id'))), Number(R.int(R.prop($order, 'id'))))) R.raise(new RuntimeException(F.__(TREATED_FIRST)))
    if (
      R.int(R.prop($order, 'redeemed_points')) <= 0 ||
      F.is_array(R.prop($order, 'loyalty_basis'))
    ) {
      return null
    }
    $basis = await TillRedemption.basis($order)
    if ($basis == null) {
      R.raise(new RuntimeException(TillRedemption.refusal()))
    }
    await R.call(R.call($order, 'forceFill', [R.m(['loyalty_basis', $basis])]), 'save', [])
  }

  static refusal(): any {
    return F.__(
      'عُدّلت بنود هذه البيعة قبل أن يحفظ النظام ما اشترته نقاطها، فلا يُعرف كم يعود منها بإرجاع بعض البنود. لا تُعدَّل بنودها — ويبقى إلغاؤها كاملةً، فتعود نقاطها كلّها.'
    )
  }
}
R.register(TillRedemption)
