// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Loyalty } from './Loyalty.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { PointTransaction } from './PointTransaction.js'
import { R, F, DB } from '../../render/runtime.js'

export class InvoiceLoyalty {
  static fqcn = 'App\\Support\\InvoiceLoyalty'
  static get PENDING(): any {
    return R.once(this, 'PENDING', () => 'pending')
  }
  static get RETURN_RULES(): any {
    return R.once(this, 'RETURN_RULES', () => 'loyalty_return_rules')
  }

  static async eligibleShare($invoice: any): Promise<any> {
    let $total: any, $earned: any
    $total = F.round(R.num(R.prop($invoice, 'total')), 3)
    if (R.cmp($total, 0) <= 0) {
      return 0
    }
    $earned = F.round(
      R.num(
        await R.call(
          R.call(
            R.call(
              R.call(DB.table('customer_invoice_orders as cio'), 'join', [
                'orders as o',
                'o.id',
                '=',
                'cio.order_id',
              ]),
              'where',
              ['cio.customer_invoice_id', R.prop($invoice, 'id')]
            ),
            'where',
            [
              ($q: any): any =>
                R.call(R.call($q, 'where', ['o.points_earned', '>', 0]), 'orWhereExists', [
                  ($e: any): any =>
                    R.call(
                      R.call(
                        R.call(R.call($e, 'selectRaw', ['1']), 'from', [
                          'point_transactions as pt',
                        ]),
                        'whereColumn',
                        ['pt.order_id', 'o.id']
                      ),
                      'where',
                      ['pt.type', 'earn']
                    ),
                ]),
            ]
          ),
          'sum',
          ['o.total']
        )
      ),
      3
    )
    return F.max(0, F.min(1, R.div(R.num($total) - R.num(F.min($earned, $total)), R.num($total))))
  }

  static async on($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await Loyalty.on($businessId)
  }

  static async returnRulesOn($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await AccountingPolicies.on($businessId, InvoiceLoyalty.RETURN_RULES)
  }

  static async rows($invoice: any): Promise<any> {
    let $redeem: any
    $redeem = CustomerInvoices.redeemKey($invoice)
    return R.call(
      await R.call(
        await R.call(
          R.call(
            R.call(
              R.call(
                PointTransaction.query().where('business_id', R.prop($invoice, 'business_id')),
                'where',
                ['customer_invoice_id', R.prop($invoice, 'id')]
              ),
              'with',
              ['payment:id,number']
            ),
            'orderBy',
            ['id']
          ),
          'get',
          []
        ),
        'map',
        [
          async ($t: any) =>
            R.m(
              ['id', R.prop($t, 'id')],
              ['type', R.prop($t, 'type')],
              [
                'kind',
                R.same(R.prop($t, 'source_key'), $redeem)
                  ? 'spent'
                  : F.str_starts_with(R.s(R.prop($t, 'source_key')), R.s($redeem) + ':cn:')
                    ? 'returned_credit'
                    : R.same(R.prop($t, 'source_key'), R.s($redeem) + ':reverse')
                      ? 'returned_cancel'
                      : R.prop($t, 'type') === 'redeem'
                        ? 'reversal'
                        : 'earned',
              ],
              ['points', R.int(R.prop($t, 'points'))],
              ['balance_after', R.int(R.prop($t, 'balance_after'))],
              ['payment', R.prop(await R.prop($t, 'payment'), 'number')],
              ['at', R.call(R.prop($t, 'created_at'), 'toIso8601String', [], true)]
            ),
        ]
      ),
      'all',
      []
    )
  }

  static async touches($invoice: any): Promise<any> {
    return (
      R.cmp(await CustomerInvoices.pointsSpent($invoice), 0) > 0 ||
      R.t(
        await R.call(
          R.call(
            R.call(
              R.call(
                PointTransaction.query().where('business_id', R.prop($invoice, 'business_id')),
                'where',
                ['customer_invoice_id', R.prop($invoice, 'id')]
              ),
              'where',
              ['source_key', 'like', 'link:%']
            ),
            'where',
            ['points', '>', 0]
          ),
          'exists',
          []
        )
      )
    )
  }
}
R.register(InvoiceLoyalty)
