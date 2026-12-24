// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { CustomerCreditNote } from '../../../invoices/generated/classes/CustomerCreditNote.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { InvoiceLoyalty } from '../../../invoices/generated/classes/InvoiceLoyalty.js'
import { PointTransaction } from './PointTransaction.js'
import { R, F, DB } from '../../render/runtime.js'
import { EarnedPointsOnReturn as Base } from '../../../invoices/generated/classes/EarnedPointsOnReturn.js'
import { extend } from '../../render/extend.js'

export const EarnedPointsOnReturn: any = extend(
  Base,
  class extends (Base as any) {
    static async correctionShortfallOf($order: any): Promise<any> {
      return R.int(
        await R.call(
          R.call(PointTransaction.query().where('order_id', R.prop($order, 'id')), 'where', [
            'source_key',
            'like',
            'order:%:cs:%',
          ]),
          'sum',
          ['shortfall']
        )
      )
    }

    static async dueOf($order: any): Promise<any> {
      let $l: any
      $l = await EarnedPointsOnReturn.ledger($order)
      return R.add(R.at($l, 'reversed'), R.at($l, 'shortfall'))
    }

    static async heldAfterReturns($order: any, $should: any): Promise<any> {
      let $totalB: any, $returnedB: any, $invoice: any, $invB: any, $notesB: any
      $should = R.int($should)
      if (
        !R.t(await InvoiceLoyalty.returnRulesOn(R.int(R.prop($order, 'business_id')))) ||
        R.cmp(await EarnedPointsOnReturn.dueOf($order), 0) <= 0
      ) {
        return null
      }
      $totalB = R.int(F.round(R.num(R.prop($order, 'total')) * 1000))
      if (R.cmp($totalB, 0) <= 0) {
        return 0
      }
      $returnedB = 0
      L1: for (const [, v1] of R.each(
        await R.call(R.call($order, 'customerInvoices', []), 'get', [
          R.l('customer_invoices.id', 'customer_invoices.total'),
        ])
      )) {
        $invoice = v1
        $invB = R.add(
          R.int(
            F.round(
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
                    ['o.id', '!=', R.prop($order, 'id')]
                  ),
                  'sum',
                  ['o.total']
                )
              ) * 1000
            )
          ),
          $totalB
        )
        if (R.cmp($invB, 0) <= 0) {
          continue L1
        }
        $notesB = R.int(
          F.round(
            R.num(
              await R.call(
                R.call(
                  R.call(
                    R.call(
                      R.call(
                        CustomerCreditNote.query().where(
                          'business_id',
                          R.prop($order, 'business_id')
                        ),
                        'where',
                        ['customer_invoice_id', R.prop($invoice, 'id')]
                      ),
                      'where',
                      ['source', CustomerInvoices.NOTE_MANUAL]
                    ),
                    'where',
                    ['basis', CustomerCreditNote.RETURN]
                  ),
                  'whereNull',
                  ['revision_id']
                ),
                'sum',
                ['amount']
              )
            ) * 1000
          )
        )
        $returnedB = R.add(
          $returnedB,
          F.intdiv(R.num($notesB) * R.num(F.min($totalB, $invB)), $invB)
        )
      }
      return EarnedPointsOnReturn.kept($should, $totalB, R.cp($returnedB))
    }

    static async ledger($order: any): Promise<any> {
      let $rows: any, $reversed: any, $shortfall: any, $first: any, $earned: any
      $rows = R.call(PointTransaction.query().where('order_id', R.prop($order, 'id')), 'where', [
        'source_key',
        'like',
        'cinv:%:earned:cn:%',
      ])
      $reversed = -R.int(
        await R.call(
          R.call(R.clone($rows), 'where', ['source_key', 'not like', '%:short']),
          'sum',
          ['points']
        )
      )
      $shortfall = R.int(
        await R.call(R.call(R.clone($rows), 'where', ['source_key', 'like', '%:short']), 'sum', [
          'shortfall',
        ])
      )
      $first = await R.call(
        R.call(
          R.call(
            R.call(PointTransaction.query().where('order_id', R.prop($order, 'id')), 'where', [
              'type',
              'earn',
            ]),
            'whereNull',
            ['source_key']
          ),
          'orderBy',
          ['id']
        ),
        'value',
        ['points']
      )
      $earned = R.int(R.prop($order, 'points_earned'))
      return R.m(
        ['original', R.int($first ?? $earned)],
        ['earned', $earned],
        ['reversed', $reversed],
        ['shortfall', $shortfall],
        ['remaining', F.max(0, R.num($earned) - R.num($reversed) - R.num($shortfall))]
      )
    }

    static async recordCorrectionShortfall(
      $customer: any,
      $order: any,
      $shortfall: any,
      $should: any
    ): Promise<any> {
      let $new: any
      $shortfall = R.int($shortfall)
      $should = R.int($should)
      if (
        R.cmp($shortfall, 0) <= 0 ||
        !R.t(await InvoiceLoyalty.returnRulesOn(R.int(R.prop($order, 'business_id'))))
      ) {
        return null
      }
      $new = R.num($shortfall) - R.num(await EarnedPointsOnReturn.correctionShortfallOf($order))
      if (R.cmp($new, 0) <= 0) {
        return null
      }
      await EarnedPointsOnReturn.onShortfall(
        $customer,
        R.int(R.prop($order, 'business_id')),
        null,
        R.int(R.prop($order, 'id')),
        $new,
        EarnedPointsOnReturn.fit(
          'order:' +
            R.s(R.prop($order, 'id')) +
            ':cs:' +
            R.s(
              R.add(
                await R.call(
                  R.call(
                    PointTransaction.query().where('order_id', R.prop($order, 'id')),
                    'where',
                    ['source_key', 'like', 'order:%:cs:%']
                  ),
                  'count',
                  []
                ),
                1
              )
            )
        ),
        'تصحيح الطلب ' + R.s(R.prop($order, 'number'))
      )
    }
  }
)
