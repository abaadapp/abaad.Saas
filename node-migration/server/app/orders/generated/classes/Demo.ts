// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Order } from './Order.js'
import { Product } from '../../../invoices/generated/classes/Product.js'
import { GiftCardProduct } from '../../../invoices/generated/classes/GiftCardProduct.js'
import { BoutiqueReturns } from './BoutiqueReturns.js'
import { ItemAddons } from '../../../invoices/generated/classes/ItemAddons.js'
import { CustomArrangement } from '../../../invoices/generated/classes/CustomArrangement.js'
import { CustomerFlags } from './CustomerFlags.js'
import { OrderPaymentState } from '../../../invoices/generated/classes/OrderPaymentState.js'
import { GiftOrders } from './GiftOrders.js'
import { OrderStatus } from './OrderStatus.js'
import { Permissions } from '../../../invoices/generated/classes/Permissions.js'
import { SaleCells } from '../../../invoices/generated/classes/SaleCells.js'
import { FlowerOrder } from '../../../invoices/generated/classes/FlowerOrder.js'
import { PaymentMethods } from './PaymentMethods.js'
import { OrderEdit } from './OrderEdit.js'
import { StoreTermsVersion } from './StoreTermsVersion.js'
import { R, F } from '../../render/runtime.js'
import { Demo as Base } from '../../../invoices/generated/classes/Demo.js'
import { extend } from '../../render/extend.js'

export const Demo: any = extend(
  Base,
  class extends (Base as any) {
    static async orderDetails($number: any): Promise<any> {
      let $o: any, $shelf: any, $items: any, $c: any
      $o = await R.call(
        R.call(
          R.call(Order.query().where('business_id', await Demo.bid()), 'where', [
            'number',
            $number,
          ]),
          'with',
          ['items.addons']
        ),
        'first',
        []
      )
      if (!R.t($o)) {
        return R.l()
      }
      $shelf = R.call(
        await R.call(
          R.call(
            R.call(Product.query().where('business_id', await Demo.bid()), 'whereIn', [
              'id',
              R.call(
                R.call(
                  R.call(
                    await R.call(
                      await R.call(await R.prop($o, 'items'), 'flatMap', [
                        async ($i: any) => await R.prop($i, 'addons'),
                      ]),
                      'pluck',
                      ['inventory_product_id']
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
            ]),
            'with',
            ['boutique:id,name']
          ),
          'get',
          [R.l('id', 'name', 'name_en', 'boutique_id')]
        ),
        'keyBy',
        ['id']
      )
      $items = R.call(
        await R.call(await R.prop($o, 'items'), 'map', [
          async ($it: any) => {
            let _t1c1: any
            return R.m(
              ['id', R.prop($it, 'id')],
              ['product_id', R.prop($it, 'product_id')],
              ['name', await R.call($it, 'displayName', [])],
              ['price', R.num(R.prop($it, 'price'))],
              ['qty', R.int(R.prop($it, 'quantity'))],
              ['total', R.call($it, 'lineTotal', [])],
              ['note', await R.prop($it, 'note')],
              ['card_line', await GiftCardProduct.cardLine($it, $o)],
              ['asks_condition', await BoutiqueReturns.asksOnDecrease($o, $it)],
              ['variant_id', R.prop($it, 'variant_id')],
              [
                'addons',
                R.call(
                  await R.call(await R.prop($it, 'addons'), 'map', [
                    async ($a: any) => {
                      let $p: any
                      return R.m(
                        ['name', Demo.ln(R.prop($a, 'name'), R.prop($a, 'name_en'))],
                        ['qty', R.int(R.prop($a, 'quantity'))],
                        ['unit', F.round(R.num(R.prop($a, 'unit_price')), 3)],
                        ['total', R.num(R.prop($a, 'total'))],
                        [
                          'from',
                          R.t(
                            ($p = await R.call($shelf, 'get', [R.prop($a, 'inventory_product_id')]))
                          )
                            ? R.m(
                                ['product', Demo.ln(R.prop($p, 'name'), R.prop($p, 'name_en'))],
                                ['boutique', R.prop(await R.prop($p, 'boutique'), 'name')]
                              )
                            : null,
                        ]
                      )
                    },
                  ]),
                  'all',
                  []
                ),
              ],
              ['addons_mode', R.at(await ItemAddons.of($it), 'mode')],
              ['addons_total', F.round(R.num(R.prop($it, 'addons_total')), 3)],
              [
                'own_total',
                F.round(
                  R.num(
                    R.t((_t1c1 = R.prop($it, 'total')))
                      ? _t1c1
                      : R.num(R.prop($it, 'price')) * R.num(R.prop($it, 'quantity'))
                  ),
                  3
                ),
              ],
              [
                'custom',
                R.t(R.call($it, 'isCustom', []))
                  ? CustomArrangement.view(R.prop($it, 'custom_details'))
                  : null,
              ]
            )
          },
        ]),
        'all',
        []
      )
      return R.m(
        ['id', R.prop($o, 'number')],
        ['db_id', R.prop($o, 'id')],
        ['customer', Demo.customerLabel(R.prop($o, 'customer_name'))],
        ['customer_language', R.prop(await R.prop($o, 'customer'), 'language')],
        [
          'customer_alert',
          R.t(await R.prop($o, 'customer'))
            ? R.at(
                await CustomerFlags.context(
                  await R.prop($o, 'customer'),
                  await CustomerFlags.settings(await Demo.bid())
                ),
                'alert'
              )
            : null,
        ],
        ['employee', R.call($o, 'sellerForViewer', []) ?? '—'],
        ['branch', (await R.prop($o, 'branch')) ?? F.__('الفرع الرئيسي')],
        ['status', R.prop($o, 'status')],
        ['payment', R.prop($o, 'payment_method')],
        ['payment_status', R.prop($o, 'payment_status') ?? 'مدفوع'],
        ['pay_state', await OrderPaymentState.of($o)],
        ['date', R.call(F.optional(R.prop($o, 'ordered_at')), 'format', ['Y-m-d H:i']) ?? '—'],
        ['subtotal', R.num(R.prop($o, 'subtotal'))],
        ['discount', R.num(R.prop($o, 'discount'))],
        ['tax', R.num(R.prop($o, 'tax'))],
        ['delivery', R.num(R.prop($o, 'delivery_fee'))],
        ['total', R.num(R.prop($o, 'total'))],
        ['notes', await R.prop($o, 'notes')],
        ['recipient_name', R.prop($o, 'recipient_name')],
        ['recipient_phone', R.prop($o, 'recipient_phone')],
        ['fulfillment_type', R.prop($o, 'fulfillment_type')],
        [
          'scheduled_for',
          R.call(F.optional(R.prop($o, 'scheduled_for')), 'format', ['Y-m-d\\TH:i']),
        ],
        ['occasion_type', R.prop($o, 'occasion_type')],
        ['card_message', R.prop($o, 'card_message')],
        ['card_align', R.prop($o, 'card_align')],
        [
          'card_file',
          F.filled(R.prop($o, 'card_file'))
            ? F.route('admin.orders.giftcard', R.prop($o, 'id'))
            : null,
        ],
        ['card_file_name', R.prop($o, 'card_file_name')],
        ['sender_name', R.prop($o, 'sender_name')],
        ['hide_sender', R.t(R.prop($o, 'hide_sender'))],
        ['is_gift', R.t(R.prop($o, 'is_gift'))],
        ['recipient_location_mode', R.prop($o, 'recipient_location_mode')],
        ['location_label', GiftOrders.locationLabel($o)],
        ['awaiting_location', GiftOrders.awaitingLocation($o)],
        ['occasion_label', GiftOrders.occasionLabel($o)],
        ['buyer_phone', await GiftOrders.buyerPhone($o, R.call(F.auth(), 'user', []))],
        ['delivery_address', R.prop($o, 'delivery_address')],
        ['delivery_notes', R.prop($o, 'delivery_notes')],
        ['internal_notes', R.prop($o, 'internal_notes')],
        ['balance_due', R.num(R.prop($o, 'balance_due'))],
        [
          'next_statuses',
          F.array_values(
            await F.array_filter(
              OrderStatus.nextFrom(R.prop($o, 'status')),
              async ($s: any) =>
                !R.same($s, OrderStatus.CANCELLED) ||
                R.t(
                  await R.call(
                    R.call(F.auth(), 'user', []),
                    'may',
                    [Permissions.PREPARATION_CANCEL],
                    true
                  )
                )
            )
          ),
        ],
        ['channel', R.prop($o, 'channel')],
        [
          'confirmation',
          ($c = SaleCells.confirmation($o)) == null
            ? null
            : R.add(
                $c,
                R.m([
                  'moment',
                  R.prop($o, 'confirmed_at') != null
                    ? SaleCells.moment(R.prop($o, 'confirmed_at'))
                    : null,
                ])
              ),
        ],
        ['occasions', await FlowerOrder.occasionOptions()],
        ['fulfillments', FlowerOrder.fulfillmentOptions()],
        ['items', $items],
        ['edits', await Demo.orderEdits(R.prop($o, 'id'))],
        ['payment_methods', PaymentMethods.enabled(await Demo.businessSettings())],
        ['terms', await Demo.orderTerms($o)]
      )
    }

    static async orderEdits($orderId: any): Promise<any> {
      $orderId = R.int($orderId)
      return R.call(
        R.call(
          await R.call(
            R.call(OrderEdit.query().where('order_id', $orderId), 'orderBy', ['id']),
            'get',
            []
          ),
          'map',
          [
            ($e: any): any =>
              R.m(
                ['kind', R.prop($e, 'kind')],
                ['subject', R.prop($e, 'subject')],
                [
                  'qty_before',
                  R.prop($e, 'qty_before') == null ? null : R.int(R.prop($e, 'qty_before')),
                ],
                [
                  'qty_after',
                  R.prop($e, 'qty_after') == null ? null : R.int(R.prop($e, 'qty_after')),
                ],
                ['value_before', R.prop($e, 'value_before')],
                ['value_after', R.prop($e, 'value_after')],
                ['total_before', R.num(R.prop($e, 'order_total_before'))],
                ['total_after', R.num(R.prop($e, 'order_total_after'))],
                ['reason', R.prop($e, 'reason')],
                ['by', R.prop($e, 'employee_name') ?? '—'],
                ['at', R.call(F.optional(R.prop($e, 'created_at')), 'format', ['Y-m-d H:i']) ?? '—']
              ),
          ]
        ),
        'all',
        []
      )
    }

    static async orderTerms($o: any): Promise<any> {
      let $v: any
      if (R.prop($o, 'terms_version_id') == null) {
        return null
      }
      $v = await R.call(
        StoreTermsVersion.query().where('business_id', R.prop($o, 'business_id')),
        'find',
        [R.prop($o, 'terms_version_id')]
      )
      if ($v == null) {
        return null
      }
      return R.m(
        ['version', R.int(R.prop($v, 'version'))],
        ['lang', R.s(R.prop($o, 'terms_lang'))],
        ['at', R.call(F.optional(R.prop($o, 'terms_accepted_at')), 'format', ['Y-m-d H:i']) ?? ''],
        ['hash', R.s(R.prop($o, 'terms_hash'))],
        ['text', R.call($v, 'body', [R.s(R.prop($o, 'terms_lang'))])]
      )
    }
  }
)
