// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { CustomerPayment } from './CustomerPayment.js'
import { PointTransaction } from './PointTransaction.js'
import { CustomerPaymentAllocation } from './CustomerPaymentAllocation.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Customer } from './Customer.js'
import { Activity } from './Activity.js'
import { Loyalty } from './Loyalty.js'
import { AccountingPolicies } from './AccountingPolicies.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { R, F, ValidationException, DB, Str } from '../../render/runtime.js'

export class InvoiceLoyalty {
  static fqcn = 'App\\Support\\InvoiceLoyalty'
  static get PENDING(): any {
    return R.once(this, 'PENDING', () => 'pending')
  }
  static get RETURN_RULES(): any {
    return R.once(this, 'RETURN_RULES', () => 'loyalty_return_rules')
  }

  static async assertReturnNamesItsLines($invoice: any, $basis: any): Promise<any> {
    if ($basis != null) $basis = R.s($basis)
    if (R.same($basis, CustomerCreditNote.RETURN) && R.t(await InvoiceLoyalty.touches($invoice))) {
      R.raise(
        ValidationException.withMessages(
          R.m([
            'basis',
            F.__(
              'لهذه الفاتورة نقاط ولاء — إرجاع البضاعة عليها يحدد البنود وكمياتها، لا مبلغًا تُخمَّن منه النقاط. حدّد البنود المُرجَعة وكمياتها في نموذج الإرجاع.'
            ),
          ])
        )
      )
    }
  }

  static async earnedAllocations($invoice: any, $except: any = null): Promise<any> {
    if ($except != null) $except = R.int($except)
    return F.round(
      R.num(
        await R.call(
          R.call(
            R.call(
              R.call(
                CustomerPaymentAllocation.query().where(
                  'customer_invoice_id',
                  R.prop($invoice, 'id')
                ),
                'whereIn',
                [
                  'customer_payment_id',
                  R.call(
                    R.call(
                      R.call(
                        PointTransaction.query().where(
                          'customer_invoice_id',
                          R.prop($invoice, 'id')
                        ),
                        'where',
                        ['type', 'earn']
                      ),
                      'where',
                      ['source_key', 'like', 'link:%']
                    ),
                    'select',
                    ['customer_payment_id']
                  ),
                ]
              ),
              'whereIn',
              [
                'customer_payment_id',
                R.call(CustomerPayment.query().whereNull('cancelled_at'), 'select', ['id']),
              ]
            ),
            'when',
            [$except, ($q: any): any => R.call($q, 'where', ['customer_payment_id', '<>', $except])]
          ),
          'sum',
          ['amount']
        )
      ),
      3
    )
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

  static async followNet(
    $invoice: any,
    $signed: any,
    $suffix: any,
    $label: any,
    $userId: any = null
  ): Promise<any> {
    let $bid: any,
      $locked: any,
      $earned: any,
      $paidB: any,
      $afterB: any,
      $beforeB: any,
      $keep: any,
      $delta: any,
      $key: any,
      $customer: any,
      $take: any,
      $short: any,
      $taken: any,
      $give: any
    $signed = R.num($signed)
    $suffix = R.s($suffix)
    $label = R.s($label)
    if ($userId != null) $userId = R.int($userId)
    $bid = R.int(R.prop($invoice, 'business_id'))
    $locked = await R.call(
      R.call(CustomerInvoice.query().where('business_id', $bid), 'lockForUpdate', []),
      'find',
      [R.prop($invoice, 'id')]
    )
    if (!R.t($locked) || !R.t(R.prop($locked, 'customer_id')) || F.abs($signed) < 0.0005) {
      return null
    }
    $earned = R.int(
      await R.call(
        R.call(
          PointTransaction.query().where('customer_invoice_id', R.prop($locked, 'id')),
          'where',
          ['source_key', 'like', 'link:%']
        ),
        'sum',
        ['points']
      )
    )
    $paidB = R.int(F.round(R.num(await InvoiceLoyalty.earnedAllocations($locked)) * 1000))
    if (R.cmp($earned, 0) <= 0 || R.cmp($paidB, 0) <= 0) {
      return null
    }
    $afterB = R.int(F.round(R.num(await R.call($locked, 'effectiveTotal', [])) * 1000))
    $beforeB = R.num($afterB) - R.int(F.round(R.num($signed) * 1000))
    $keep = ($netB: any): any => {
      $netB = R.int($netB)
      return F.intdiv(R.num($earned) * R.num(F.max(0, F.min($netB, $paidB))), $paidB)
    }
    $delta = R.num($keep($afterB)) - R.num($keep($beforeB))
    $key = R.s(InvoiceLoyalty.netKey($locked)) + ':' + R.s($suffix)
    if (
      $delta === 0 ||
      R.t(await R.call(PointTransaction.query().where('source_key', $key), 'exists', []))
    ) {
      return null
    }
    $customer = await R.call(
      R.call(
        R.call(R.call(Customer.query().withTrashed(), 'where', ['business_id', $bid]), 'whereKey', [
          R.prop($locked, 'customer_id'),
        ]),
        'lockForUpdate',
        []
      ),
      'first',
      []
    )
    if (!R.t($customer)) {
      return null
    }
    if (R.cmp($delta, 0) < 0) {
      $take = F.min(-R.num($delta), F.max(0, R.int(R.prop($customer, 'points'))))
      $short = -R.num($delta) - R.num($take)
      if (R.cmp($take, 0) > 0) {
        await R.call($customer, 'decrement', ['points', $take])
        await PointTransaction.query().create(
          R.m(
            ['business_id', $bid],
            ['customer_id', R.prop($customer, 'id')],
            ['customer_invoice_id', R.prop($locked, 'id')],
            ['type', 'redeem'],
            ['points', -R.num($take)],
            ['balance_after', R.int(R.prop($customer, 'points'))],
            [
              'note',
              Str.limit(
                'عكس نقاط مكتسبة بقدر ما نقص من صافي الفاتورة ' +
                  R.s(R.prop($locked, 'number')) +
                  ' بعد ' +
                  R.s($label) +
                  R.s(
                    R.cmp($short, 0) > 0 ? ' — ولم يُسحب ' + R.s($short) + ' لأن الرصيد لا يكفي' : ''
                  ),
                250,
                ''
              ),
            ],
            ['source_key', $key]
          )
        )
      }
      if (R.cmp($short, 0) > 0) {
        await Activity.log(
          'updated',
          'لم يُسحب ' +
            R.s($short) +
            ' نقطة مكتسبة من العميل ' +
            R.s(R.prop($customer, 'name')) +
            ' بعد ' +
            R.s($label) +
            ' على ' +
            R.s(R.prop($locked, 'number')) +
            ': صرفها قبل التصحيح، والرصيد لا ينزل تحت الصفر. بانتظار قرار صاحب النشاط.',
          R.m(
            ['subject_id', R.prop($locked, 'id')],
            ['subject_type', 'customer_invoice'],
            ['business_id', $bid]
          )
        )
      }
      return null
    }
    $taken = -R.int(
      await R.call(
        R.call(
          PointTransaction.query().where('customer_invoice_id', R.prop($locked, 'id')),
          'where',
          ['source_key', 'like', R.s(InvoiceLoyalty.netKey($locked)) + ':%']
        ),
        'sum',
        ['points']
      )
    )
    $give = F.min($delta, F.max(0, $taken))
    if (R.cmp($give, 0) <= 0) {
      return null
    }
    await R.call($customer, 'increment', ['points', $give])
    await PointTransaction.query().create(
      R.m(
        ['business_id', $bid],
        ['customer_id', R.prop($customer, 'id')],
        ['customer_invoice_id', R.prop($locked, 'id')],
        ['type', 'earn'],
        ['points', $give],
        ['balance_after', R.int(R.prop($customer, 'points'))],
        [
          'note',
          Str.limit(
            'إعادة نقاط مكتسبة سُحبت من قبل بعد أن عاد صافي الفاتورة ' +
              R.s(R.prop($locked, 'number')) +
              ' — ' +
              R.s($label),
            250,
            ''
          ),
        ],
        ['source_key', $key]
      )
    )
  }

  static netKey($invoice: any): any {
    return 'cinv:' + R.s(R.prop($invoice, 'id')) + ':net'
  }

  static async noteLeavesPoints($invoice: any, $note: any): Promise<any> {
    if (!R.t(await InvoiceLoyalty.touches($invoice))) {
      return null
    }
    await Activity.log(
      'updated',
      'لم تُحرَّك نقاط الولاء على ' +
        R.s(R.prop($invoice, 'number')) +
        ' بإشعار الدائن ' +
        R.s(R.prop($note, 'number')) +
        ': إشعار بمبلغ بلا بنود، والنقاط لا تُحسب من مبلغ. بانتظار قرار صاحب النشاط.',
      R.m(
        ['subject_id', R.prop($invoice, 'id')],
        ['subject_type', 'customer_invoice'],
        ['business_id', R.int(R.prop($invoice, 'business_id'))]
      )
    )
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
