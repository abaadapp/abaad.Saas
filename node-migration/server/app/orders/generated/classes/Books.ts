// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Product } from '../../../invoices/generated/classes/Product.js'
import { JournalEntry } from '../../../invoices/generated/classes/JournalEntry.js'
import { BoutiqueSaleAccrual } from './BoutiqueSaleAccrual.js'
import { SalesChannel } from '../../../invoices/generated/classes/SalesChannel.js'
import { PaymentMethods } from './PaymentMethods.js'
import { StorePaymentIntent } from './StorePaymentIntent.js'
import { Bank } from '../../../invoices/generated/classes/Bank.js'
import { Business } from '../../../invoices/generated/classes/Business.js'
import { Ledger } from './Ledger.js'
import { BilledOrderCancel } from './BilledOrderCancel.js'
import { BoutiqueDues } from './BoutiqueDues.js'
import { R, F, DB, RuntimeException, Carbon } from '../../render/runtime.js'
import { Books as Base } from '../../../invoices/generated/classes/Books.js'
import { extend } from '../../render/extend.js'

export const Books: any = extend(
  Base,
  class extends (Base as any) {
    static get SALE_COST(): any {
      return R.once(this, 'SALE_COST', () => 'تكلفة مبيعات')
    }
    static async costOf($order: any): Promise<any> {
      let $fallsBackToCard: any,
        $missing: any,
        $cards: any,
        $cost: any,
        $item: any,
        $unit: any,
        $addon: any
      await R.call($order, 'loadMissing', ['items.addons'])
      $fallsBackToCard = ($i: any): any =>
        R.num(R.prop($i, 'cost')) <= 0 && R.prop($i, 'boutique_id') == null
      $missing = R.call(
        R.call(
          R.call(
            R.call(
              await R.call(
                R.call(await R.prop($order, 'items'), 'filter', [$fallsBackToCard]),
                'pluck',
                ['product_id']
              ),
              'filter',
              []
            ),
            'unique',
            []
          ),
          'values',
          []
        ),
        'all',
        []
      )
      $cards = R.t($missing)
        ? await R.call(
            R.call(Product.query().where('business_id', R.prop($order, 'business_id')), 'whereIn', [
              'id',
              $missing,
            ]),
            'pluck',
            ['cost', 'id']
          )
        : F.collect()
      $cost = 0
      L1: for (const [, v1] of R.each(await R.prop($order, 'items'))) {
        $item = v1
        $unit = R.num(R.prop($item, 'cost'))
        if (R.t($fallsBackToCard($item))) {
          $unit = R.num(R.at($cards, R.prop($item, 'product_id')) ?? 0)
        }
        $cost = R.add($cost, R.num($unit) * R.int(R.prop($item, 'quantity')))
        L2: for (const [, v2] of R.each(await R.prop($item, 'addons'))) {
          $addon = v2
          $cost = R.add($cost, R.num(R.prop($addon, 'cost')) * R.int(R.prop($addon, 'quantity')))
        }
      }
      return $cost
    }

    static async hasEntry($model: any): Promise<any> {
      return R.call(await Books.liveEntriesFor($model), 'isNotEmpty', [])
    }

    static async heldByPaymob($order: any): Promise<any> {
      return (
        (await R.call(
          R.call(
            R.call(
              R.call(
                await R.call(
                  R.call(
                    R.call(
                      R.call(
                        R.call(
                          R.call(
                            JournalEntry.query().where(
                              'business_id',
                              R.prop($order, 'business_id')
                            ),
                            'where',
                            ['sourceable_type', 'App\\Models\\Order']
                          ),
                          'where',
                          ['sourceable_id', R.prop($order, 'id')]
                        ),
                        'where',
                        ['source', Books.SALE]
                      ),
                      'whereNull',
                      ['reverses_id']
                    ),
                    'orderBy',
                    ['id']
                  ),
                  'first',
                  []
                ),
                'lines',
                [],
                true
              ),
              'where',
              ['debit', '>', 0],
              true
            ),
            'whereHas',
            ['account', ($q: any): any => R.call($q, 'where', ['system_key', 'paymob_clearing'])],
            true
          ),
          'exists',
          [],
          true
        )) ?? false
      )
    }

    static paidThroughPaymob($order: any): any {
      return (
        R.same(R.s(R.prop($order, 'channel')), SalesChannel.WEBSITE) &&
        R.same(R.s(R.prop($order, 'payment_method')), PaymentMethods.CARD)
      )
    }

    static async paymobDebit($order: any): Promise<any> {
      let $first: any, $took: any
      $first = await R.call(
        R.call(
          R.call(
            R.call(
              R.call(
                R.call(
                  R.call(
                    JournalEntry.query().where('business_id', R.prop($order, 'business_id')),
                    'where',
                    ['sourceable_type', 'App\\Models\\Order']
                  ),
                  'where',
                  ['sourceable_id', R.prop($order, 'id')]
                ),
                'where',
                ['source', Books.SALE]
              ),
              'whereNull',
              ['reverses_id']
            ),
            'orderBy',
            ['id']
          ),
          'with',
          ['lines.account']
        ),
        'first',
        []
      )
      if (
        R.t($first) &&
        !R.t(
          await R.call(
            R.call(
              R.call(
                StorePaymentIntent.query().where('business_id', R.prop($order, 'business_id')),
                'where',
                ['order_id', R.prop($order, 'id')]
              ),
              'where',
              ['status', StorePaymentIntent.PAID]
            ),
            'exists',
            []
          )
        )
      ) {
        return (
          (await Bank.leaf(
            R.int(R.prop($order, 'business_id')),
            R.prop($order, 'bank_account_id')
          )) ?? 'bank'
        )
      }
      $took = await R.prop(
        await R.call(
          await R.prop($first, 'lines'),
          'first',
          [
            async ($l: any) =>
              R.num(R.prop($l, 'debit')) > 0 &&
              R.prop(await R.prop($l, 'account'), 'system_key') !== 'receivable',
          ],
          true
        ),
        'account'
      )
      if (!R.t($took) || R.prop($took, 'system_key') === 'paymob_clearing') {
        return 'paymob_clearing'
      }
      return R.t(await R.call($took, 'isPostable', []))
        ? $took
        : ((await Bank.leaf(
            R.int(R.prop($order, 'business_id')),
            R.prop($order, 'bank_account_id')
          )) ?? 'bank')
    }

    static async recordSale($order: any): Promise<any> {
      await DB.transaction(async () => {
        await R.call(
          R.call(Business.query().whereKey(R.prop($order, 'business_id')), 'lockForUpdate', []),
          'first',
          []
        )
        if (R.t(await Books.hasEntry($order))) {
          return null
        }
        await Books.writeSale($order)
      })
    }

    static async reverseSaleBy($entry: any, $cuts: any, $userId: any, $reason: any): Promise<any> {
      let $e: any
      if ($userId != null) $userId = R.int($userId)
      if ($reason != null) $reason = R.s($reason)
      try {
        return await Ledger.reversePartly($entry, $cuts, $userId, $reason)
      } catch (err: any) {
        if (R.isA(err, 'App\\Exceptions\\LedgerRefused')) {
          $e = err
          R.raise(
            new RuntimeException(
              F.__(
                'تعذّر إلغاء الطلب: :why — راجع التسوية مع المحاسب قبل الإلغاء.',
                R.m(['why', R.call($e, 'getMessage', [])])
              )
            )
          )
        } else throw err
      }
    }

    static salesAccount($order: any): any {
      return R.same(R.s(R.prop($order, 'channel')), SalesChannel.WEBSITE)
        ? 'sales_website'
        : 'sales'
    }

    static async unpostSale(
      $order: any,
      $userId: any = null,
      $reason: any = null,
      $cancelling: any = false
    ): Promise<any> {
      let $cuts: any
      if ($userId != null) $userId = R.int($userId)
      if ($reason != null) $reason = R.s($reason)
      $cancelling = R.t($cancelling)
      $cuts = R.t($cancelling) ? await BilledOrderCancel.cuts($order) : null
      await R.call(await Books.liveEntriesFor($order), 'each', [
        async ($e: any) =>
          $cuts != null && R.same(R.prop($e, 'source'), Books.SALE)
            ? await Books.reverseSaleBy($e, $cuts, $userId, $reason)
            : await Ledger.reverse($e, null, $userId, $reason),
      ])
      await BoutiqueSaleAccrual.releaseOrder($order, $userId, $reason)
    }

    static async writeSale($order: any): Promise<any> {
      let $subtotal: any,
        $tax: any,
        $total: any,
        $at: any,
        $cost: any,
        $debit: any,
        $paid: any,
        $owed: any
      $subtotal = F.round(
        R.num(R.prop($order, 'subtotal')) -
          R.num(R.prop($order, 'discount')) +
          R.num(R.prop($order, 'delivery_fee')),
        3
      )
      $tax = F.round(R.num(R.prop($order, 'tax')), 3)
      $total = F.round(R.num(R.prop($order, 'total')), 3)
      $at = Carbon.parse(R.prop($order, 'ordered_at') ?? R.prop($order, 'created_at'))
      $cost = F.round(await Books.costOf($order), 3)
      if (
        R.cmp($total, 0) <= 0 &&
        R.cmp($cost, 0) <= 0 &&
        R.cmp(await BoutiqueDues.owedFor($order), 0) <= 0
      ) {
        return null
      }
      $debit =
        R.s(R.prop($order, 'payment_status')) === 'غير مدفوع'
          ? 'receivable'
          : F.in_array(R.s(R.prop($order, 'payment_method')), R.l('نقدي', 'كاش'), true)
            ? 'cash'
            : R.t(Books.paidThroughPaymob($order))
              ? await Books.paymobDebit($order)
              : ((await Bank.leaf(
                  R.int(R.prop($order, 'business_id')),
                  R.prop($order, 'bank_account_id')
                )) ?? 'bank')
      $paid =
        $debit === 'receivable'
          ? $total
          : F.round(
              F.max(
                0,
                R.num($total) -
                  R.num(R.prop($order, 'balance_due') ?? 0) -
                  R.num(R.prop($order, 'paid_after_sale') ?? 0)
              ),
              3
            )
      $owed = $debit === 'receivable' ? 0 : F.round(R.num($total) - R.num($paid), 3)
      await DB.transaction(
        (
          ($owed$0: any): any =>
          async () => {
            let $lines: any, $shelf: any, $charged: any
            let $owed: any = R.cp($owed$0)
            if (R.cmp($total, 0) > 0 || R.cmp($paid, 0) > 0) {
              $lines = R.cp(
                F.array_values(
                  F.array_filter(
                    R.l(
                      R.cmp($paid, 0) > 0 ? R.m(['account', $debit], ['debit', $paid]) : null,
                      R.cmp($owed, 0) > 0 ? R.m(['account', 'receivable'], ['debit', $owed]) : null,
                      R.cmp($owed, 0) < 0
                        ? R.m(['account', 'receivable'], ['credit', -R.num($owed)])
                        : null
                    )
                  )
                )
              )
              if (R.cmp($subtotal, 0) > 0) {
                $lines = R.put(
                  $lines,
                  [R.NEXT],
                  R.m(['account', Books.salesAccount($order)], ['credit', $subtotal])
                )
              }
              if (R.cmp($tax, 0) > 0) {
                $lines = R.put($lines, [R.NEXT], R.m(['account', 'tax_payable'], ['credit', $tax]))
              }
              await Ledger.post(
                R.prop($order, 'business_id'),
                R.s(F.__('بيع — فاتورة ')) + R.s(R.prop($order, 'number')),
                R.cp($lines),
                $at,
                Books.SALE,
                R.prop($order, 'branch_id'),
                R.prop($order, 'user_id'),
                $order
              )
            }
            $owed = await BoutiqueDues.owedFor($order)
            $shelf = F.round(F.max(0, R.num($cost) - R.num($owed)), 3)
            $charged = F.round(R.add($shelf, $owed), 3)
            if (R.cmp($charged, 0) > 0) {
              await Ledger.post(
                R.prop($order, 'business_id'),
                R.s(F.__('تكلفة بيع — فاتورة ')) + R.s(R.prop($order, 'number')),
                F.array_values(
                  F.array_filter(
                    R.l(
                      R.m(['account', 'cogs'], ['debit', $charged]),
                      R.cmp($shelf, 0) > 0
                        ? R.m(['account', 'inventory'], ['credit', $shelf])
                        : null,
                      R.cmp($owed, 0) > 0
                        ? R.m(['account', 'boutique_payable'], ['credit', $owed])
                        : null
                    )
                  )
                ),
                $at,
                Books.SALE_COST,
                R.prop($order, 'branch_id'),
                R.prop($order, 'user_id'),
                $order
              )
            }
            await BoutiqueSaleAccrual.accrue($order, $at)
          }
        )(R.cp($owed))
      )
    }
  }
)
