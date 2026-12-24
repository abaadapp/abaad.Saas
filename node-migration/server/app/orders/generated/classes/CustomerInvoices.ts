// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { CustomerCreditNote } from '../../../invoices/generated/classes/CustomerCreditNote.js'
import { CustomerInvoice } from '../../../invoices/generated/classes/CustomerInvoice.js'
import { InvoiceStock } from '../../../invoices/generated/classes/InvoiceStock.js'
import { Order } from './Order.js'
import { StockLedger } from '../../../invoices/generated/classes/StockLedger.js'
import { Business } from '../../../invoices/generated/classes/Business.js'
import { BilledOrderCancel } from './BilledOrderCancel.js'
import { InvoiceLineDetails } from './InvoiceLineDetails.js'
import { R, F, RuntimeException, DB, Str } from '../../render/runtime.js'
import { CustomerInvoices as Base } from '../../../invoices/generated/classes/CustomerInvoices.js'
import { extend } from '../../render/extend.js'

export const CustomerInvoices: any = extend(
  Base,
  class extends (Base as any) {
    static async consolidate(
      $customer: any,
      $orderIds: any,
      $data: any = R.l(),
      $userId: any = null
    ): Promise<any> {
      let $businessId: any
      $data = R.cp($data)
      if ($userId != null) $userId = R.int($userId)
      $businessId = R.int(R.prop($customer, 'business_id'))
      return await DB.transaction(
        (
          ($data$0: any): any =>
          async () => {
            let $orders: any,
              $order: any,
              $taken: any,
              $lines: any,
              $item: any,
              $line: any,
              $invoice: any
            let $data: any = R.cp($data$0)
            $orders = await R.call(
              R.call(
                R.call(
                  R.call(
                    R.call(
                      R.call(
                        R.call(Order.query().where('business_id', $businessId), 'where', [
                          'customer_id',
                          R.prop($customer, 'id'),
                        ]),
                        'whereIn',
                        ['id', $orderIds]
                      ),
                      'orderBy',
                      ['ordered_at']
                    ),
                    'orderBy',
                    ['id']
                  ),
                  'lockForUpdate',
                  []
                ),
                'with',
                ['items.addons']
              ),
              'get',
              []
            )
            if (R.t(R.call($orders, 'isEmpty', []))) {
              R.raise(new RuntimeException(F.__('لا طلبات لفوترتها.')))
            }
            L4: for (const [, v4] of R.each($orders)) {
              $order = v4
              if (R.s(R.prop($order, 'payment_status')) !== 'غير مدفوع') {
                R.raise(
                  new RuntimeException(
                    F.__(
                      'الطلب :n مدفوعٌ — ولا يُفوتَر إلّا البيعُ الآجل.',
                      R.m(['n', R.prop($order, 'number')])
                    )
                  )
                )
              }
              $taken = await R.call(
                R.call(
                  CustomerInvoice.query().whereHas(
                    'orders',
                    (
                      ($order: any): any =>
                      ($q: any): any =>
                        R.call($q, 'whereKey', [R.prop($order, 'id')])
                    )($order)
                  ),
                  'where',
                  ['status', '!=', CustomerInvoice.CANCELLED]
                ),
                'exists',
                []
              )
              if (R.t($taken)) {
                R.raise(
                  new RuntimeException(
                    F.__('الطلب :n مفوتَرٌ سلفًا.', R.m(['n', R.prop($order, 'number')]))
                  )
                )
              }
            }
            $lines = R.l()
            L5: for (const [, v5] of R.each($orders)) {
              $order = v5
              L6: for (const [, v6] of R.each(await R.prop($order, 'items'))) {
                $item = v6
                L7: for (const [, v7] of R.each(
                  await CustomerInvoices.orderItemLines(
                    $item,
                    ' — ' + R.s(R.prop($order, 'number'))
                  )
                )) {
                  $line = v7
                  $lines = R.put($lines, [R.NEXT], R.cp(R.add($line, R.m(['discount', 0]))))
                }
              }
            }
            R.unset($data, ['redeem_points'])
            await StockLedger.lockShelves(
              $businessId,
              await InvoiceStock.shelvesOf($businessId, R.cp($lines))
            )
            await R.call(
              R.call(Business.query().whereKey($businessId), 'lockForUpdate', []),
              'first',
              []
            )
            $invoice = await CustomerInvoices.create(
              $businessId,
              $customer,
              R.cp($data),
              R.cp($lines),
              $userId
            )
            await R.call(R.call($invoice, 'orders', []), 'attach', [
              R.call(await R.call($orders, 'pluck', ['id']), 'all', []),
            ])
            await R.call($invoice, 'update', [
              R.m(
                [
                  'subtotal',
                  F.round(
                    await R.call($orders, 'sum', [
                      ($o: any): any =>
                        R.num(R.prop($o, 'subtotal')) + R.num(R.prop($o, 'delivery_fee')),
                    ]),
                    3
                  ),
                ],
                [
                  'discount_total',
                  F.round(
                    await R.call($orders, 'sum', [($o: any): any => R.num(R.prop($o, 'discount'))]),
                    3
                  ),
                ],
                [
                  'tax_total',
                  F.round(
                    await R.call($orders, 'sum', [($o: any): any => R.num(R.prop($o, 'tax'))]),
                    3
                  ),
                ],
                [
                  'total',
                  F.round(
                    await R.call($orders, 'sum', [($o: any): any => R.num(R.prop($o, 'total'))]),
                    3
                  ),
                ]
              ),
            ])
            return await CustomerInvoices.issue(await R.call($invoice, 'fresh', ['items']), $userId)
          }
        )(R.cp($data))
      )
    }

    static async onOrderCancelled(
      $order: any,
      $userId: any = null,
      $reason: any = null
    ): Promise<any> {
      let $invoice: any, $already: any, $scoped: any, $amount: any, _t1: any
      if ($userId != null) $userId = R.int($userId)
      if ($reason != null) $reason = R.s($reason)
      $invoice = await R.call(
        R.call(
          CustomerInvoice.query().whereHas('orders', ($q: any): any =>
            R.call($q, 'whereKey', [R.prop($order, 'id')])
          ),
          'where',
          ['status', CustomerInvoice.ISSUED]
        ),
        'first',
        []
      )
      if (!R.t($invoice)) {
        return null
      }
      $already = await R.call(
        R.call(
          CustomerCreditNote.query().where('customer_invoice_id', R.prop($invoice, 'id')),
          'where',
          ['order_id', R.prop($order, 'id')]
        ),
        'exists',
        []
      )
      if (R.t($already)) {
        return null
      }
      $scoped = await BilledOrderCancel.scopedTotals($order)
      $amount = F.round(
        F.min(
          R.num(R.prop($order, 'total')) - R.num(R.at($scoped, 'amount')),
          R.add(await R.call($invoice, 'outstanding', []), await R.call($invoice, 'paidTotal', []))
        ),
        3
      )
      if (R.cmp($amount, 0) <= 0) {
        return null
      }
      return await CustomerInvoices.creditNote(
        $invoice,
        $amount,
        F.round(F.max(0, R.num(R.prop($order, 'tax')) - R.num(R.at($scoped, 'tax'))), 3),
        R.t((_t1 = $reason)) ? _t1 : R.s(F.__('إلغاء الطلب ')) + R.s(R.prop($order, 'number')),
        $userId,
        CustomerInvoices.NOTE_ORDER_CANCELLED,
        R.int(R.prop($order, 'id'))
      )
    }

    static async orderItemLines($item: any, $suffix: any = ''): Promise<any> {
      let _t1: any,
        $name: any,
        $main: any,
        $addons: any,
        $charged: any,
        $snapshots: any,
        $names: any
      $suffix = R.s($suffix)
      $name =
        R.s(R.t((_t1 = R.prop($item, 'name'))) ? _t1 : F.__('بند', R.l(), 'ar')) +
        R.s(
          F.filled(R.prop($item, 'variant_name')) ? ' — ' + R.s(R.prop($item, 'variant_name')) : ''
        )
      $main = R.m(
        ['product_id', R.prop($item, 'product_id')],
        [
          'addon_id',
          R.prop($item, 'product_id') == null ? R.prop($item, 'standalone_addon_id') : null,
        ],
        ['order_item_id', R.prop($item, 'id')],
        ['description', R.s($name) + R.s($suffix)],
        ['quantity', R.num(R.prop($item, 'quantity'))],
        ['unit_price', R.num(R.prop($item, 'price'))],
        ['details', await InvoiceLineDetails.fromOrderItem($item)],
        ['group', 'oi' + R.s(R.prop($item, 'id'))]
      )
      $addons = await R.prop($item, 'addons')
      if (R.t(R.call($addons, 'isEmpty', []))) {
        return R.l(R.cp($main))
      }
      $charged = F.round(R.num(R.prop($item, 'addons_total')), 3)
      $snapshots = F.round(
        await R.call($addons, 'sum', [($a: any): any => R.num(R.prop($a, 'total'))]),
        3
      )
      $names = R.call(
        R.call($addons, 'map', [
          ($a: any): any =>
            R.int(R.prop($a, 'quantity')) > 1
              ? R.s(R.prop($a, 'name')) + ' ×' + R.s(R.int(R.prop($a, 'quantity')))
              : R.prop($a, 'name'),
        ]),
        'implode',
        ['، ']
      )
      if (R.cmp($charged, 0) > 0 && F.abs(R.num($charged) - R.num($snapshots)) < 0.0005) {
        return R.m(
          [R.NEXT, R.cp($main)],
          R.spread(
            R.call(
              R.call($addons, 'map', [
                ($a: any): any =>
                  R.m(
                    ['product_id', null],
                    ['addon_id', R.prop($a, 'addon_id')],
                    ['order_item_id', R.prop($item, 'id')],
                    ['description', R.s(R.prop($a, 'name')) + R.s($suffix)],
                    ['quantity', R.num(R.prop($a, 'quantity'))],
                    ['unit_price', R.num(R.prop($a, 'unit_price'))],
                    ['details', InvoiceLineDetails.fromOrderAddon($a)],
                    ['parent', 'oi' + R.s(R.prop($item, 'id'))]
                  ),
              ]),
              'all',
              []
            )
          )
        )
      }
      if (R.cmp($charged, 0) > 0) {
        return R.l(
          R.cp($main),
          R.m(
            ['product_id', null],
            ['addon_id', null],
            ['order_item_id', R.prop($item, 'id')],
            [
              'description',
              Str.limit(
                R.s(F.__('إضافات: :list', R.m(['list', $names]), 'ar')) + R.s($suffix),
                255,
                ''
              ),
            ],
            [
              'details',
              R.t(R.call($addons, 'contains', [($a: any): any => F.filled(R.prop($a, 'name_en'))]))
                ? R.m([
                    'label_en',
                    Str.limit(
                      'Add-ons: ' +
                        R.s(
                          R.call(
                            R.call($addons, 'map', [
                              ($a: any): any => {
                                let _t1c1: any
                                return (
                                  R.s(
                                    R.t((_t1c1 = R.prop($a, 'name_en')))
                                      ? _t1c1
                                      : R.prop($a, 'name')
                                  ) +
                                  R.s(
                                    R.int(R.prop($a, 'quantity')) > 1
                                      ? ' ×' + R.s(R.int(R.prop($a, 'quantity')))
                                      : ''
                                  )
                                )
                              },
                            ]),
                            'implode',
                            [', ']
                          )
                        ) +
                        R.s($suffix),
                      255,
                      ''
                    ),
                  ])
                : null,
            ],
            ['quantity', 1],
            ['unit_price', $charged],
            ['parent', 'oi' + R.s(R.prop($item, 'id'))]
          )
        )
      }
      $main = R.put(
        $main,
        ['description'],
        R.cp(
          Str.limit(
            R.s($name) +
              ' (' +
              R.s(F.__('تشمل: :list', R.m(['list', $names]), 'ar')) +
              ')' +
              R.s($suffix),
            255,
            ''
          )
        )
      )
      return R.l(R.cp($main))
    }
  }
)
