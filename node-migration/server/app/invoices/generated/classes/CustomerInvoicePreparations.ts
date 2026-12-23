// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { OrderStatus } from './OrderStatus.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { CustomerInvoicePreparation } from './CustomerInvoicePreparation.js'
import { PdfController } from './PdfController.js'
import { Activity } from './Activity.js'
import { DocumentRenderer } from './DocumentRenderer.js'
import { Order } from './Order.js'
import { Customer } from './Customer.js'
import { Branch } from './Branch.js'
import { InvoiceLineDetails } from './InvoiceLineDetails.js'
import { OrderItem } from './OrderItem.js'
import { CustomArrangement } from './CustomArrangement.js'
import { FlowerOrder } from './FlowerOrder.js'
import { Snapshot } from './Snapshot.js'
import { Money } from './Money.js'
import { DocumentPaper } from './DocumentPaper.js'
import { Business } from './Business.js'
import { OrderItemAddon } from './OrderItemAddon.js'
import { R, F } from '../../render/runtime.js'
import { Pdf } from '../../../pdf/native/pdf.js'

export class CustomerInvoicePreparations {
  static fqcn = 'App\\Support\\CustomerInvoicePreparations'
  static get CLOSED(): any {
    return R.once(this, 'CLOSED', () => R.l(OrderStatus.DELIVERED, OrderStatus.PICKED_UP))
  }

  static async blocker($prep: any, $invoice: any): Promise<any> {
    return !R.same(R.int(R.prop($invoice, 'business_id')), R.int(R.prop($prep, 'business_id')))
      ? F.__('الفاتورة لا تخصّ هذا النشاط.')
      : !R.t(await CustomerInvoicePreparations.on(R.int(R.prop($prep, 'business_id'))))
        ? F.__('التجهيز بعد السداد غير مفعّل لهذا النشاط.')
        : !R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)
          ? F.__('الفاتورة غير صادرة.')
          : R.cmp(await R.call($invoice, 'outstanding', []), 0.0005) > 0
            ? F.__('الفاتورة لم تُسدَّد بالكامل بعد.')
            : R.t(await R.call($invoice, 'coversOrders', []))
              ? F.__('هذه الفاتورة تغطّي طلبات تُجهَّز من لوحة التجهيز أصلًا.')
              : null
  }

  static board($businessId: any, $scope: any = null): any {
    let $tasks: any
    $businessId = R.int($businessId)
    $tasks = R.call(
      R.call(
        CustomerInvoicePreparation.query().where(
          'customer_invoice_preparations.business_id',
          $businessId
        ),
        'whereNotNull',
        ['activated_at']
      ),
      'whereNotIn',
      ['status', CustomerInvoicePreparations.CLOSED]
    )
    return R.t($scope) ? R.call($scope, 'apply', [$tasks]) : $tasks
  }

  static deliveryLabels(): any {
    return R.m(['number_label', F.__('رقم الفاتورة')], ['date_label', F.__('تاريخ الفاتورة')])
  }

  static async deliveryPdf($prep: any, $invoice: any): Promise<any> {
    let $bid: any, $width: any
    $bid = R.int(R.prop($invoice, 'business_id'))
    $width = await PdfController.receiptWidth($bid)
    await Activity.log(
      'report',
      'طبع سند تسليم الفاتورة ' + R.s(R.prop($invoice, 'number')),
      R.m(
        ['subject_id', R.prop($prep, 'id')],
        ['subject_type', 'customer_invoice_preparation'],
        ['business_id', $bid]
      )
    )
    return await Pdf.strip(
      await DocumentRenderer.deliveryStrip(
        $bid,
        await CustomerInvoicePreparations.deliverySubject($prep, $invoice),
        $width,
        CustomerInvoicePreparations.deliveryLabels()
      ),
      'delivery-' + R.s(R.prop($invoice, 'number')),
      $width
    )
  }

  static async deliverySubject($prep: any, $invoice: any): Promise<any> {
    let $subject: any,
      $customer: any,
      $branch: any,
      _t1: any,
      $items: any,
      $row: any,
      $line: any,
      $details: any,
      $parent: any,
      $item: any
    $subject = R.unsavable(new Order())
    $customer = await R.call(Customer.query().withTrashed(), 'find', [
      R.prop($invoice, 'customer_id'),
    ])
    $branch = R.t(R.prop($prep, 'branch_id'))
      ? await Branch.query().find(R.prop($prep, 'branch_id'))
      : null
    R.call($subject, 'forceFill', [
      R.m(
        ['business_id', R.int(R.prop($invoice, 'business_id'))],
        ['number', R.s(R.prop($invoice, 'number'))],
        ['ordered_at', R.prop($invoice, 'issued_by_at') ?? R.prop($invoice, 'issued_at')],
        ['scheduled_for', R.prop($prep, 'scheduled_for')],
        ['fulfillment_type', R.prop($prep, 'fulfillment_type')],
        ['branch', R.prop($branch, 'name')],
        ['customer_id', R.prop($invoice, 'customer_id')],
        [
          'customer_name',
          R.t((_t1 = R.prop($invoice, 'customer_name'))) ? _t1 : R.prop($customer, 'name'),
        ],
        ['recipient_name', R.prop($prep, 'recipient_name')],
        ['recipient_phone', R.prop($prep, 'recipient_phone')],
        ['delivery_address', R.prop($prep, 'delivery_address')],
        ['delivery_notes', R.prop($prep, 'delivery_notes')],
        ['is_gift', R.t(R.prop($prep, 'is_gift'))],
        ['occasion_type', R.prop($prep, 'occasion_type')],
        ['occasion_text', R.prop($prep, 'occasion_text')],
        ['card_message', R.prop($prep, 'card_message')],
        ['sender_name', R.prop($prep, 'sender_name')],
        ['hide_sender', R.t(R.prop($prep, 'hide_sender'))],
        ['document_snapshot', R.call($invoice, 'getRawOriginal', ['document_snapshot'])]
      ),
    ])
    R.call($subject, 'setRelation', ['customer', $customer])
    $items = R.l()
    L1: for (const [, v1] of R.each(
      await InvoiceLineDetails.rows(await R.prop($invoice, 'items'), InvoiceLineDetails.CUSTOMER)
    )) {
      $row = v1
      $line = R.at($row, 'item')
      $details = R.arr(R.prop($line, 'details') ?? R.l())
      if (R.t(R.at($row, 'child')) && !R.same($items, R.l())) {
        $parent = R.at($items, F.array_key_last(R.cp($items)))
        R.call($parent, 'setRelation', [
          'addons',
          R.call(await R.prop($parent, 'addons'), 'push', [
            CustomerInvoicePreparations.paperAddon(
              R.at($row, 'label'),
              R.num(R.prop($line, 'quantity'))
            ),
          ]),
        ])
        continue L1
      }
      $item = new OrderItem()
      R.call($item, 'forceFill', [
        R.m(
          ['name', R.at($row, 'label')],
          ['quantity', R.num(R.prop($line, 'quantity'))],
          ['note', R.at($details, 'note') ?? null],
          [
            'custom_details',
            R.same(R.at($details, 'options') ?? R.l(), R.l())
              ? null
              : R.m(
                  ['v', CustomArrangement.SNAPSHOT_VERSION],
                  [
                    'fields',
                    F.array_map(
                      ($o: any): any =>
                        R.m(
                          ['label', R.s(R.at($o, 'label'))],
                          ['internal', R.t(R.at($o, 'internal') ?? false)],
                          ['values', R.l(R.m(['label', R.s(R.at($o, 'value'))]))]
                        ),
                      R.at($details, 'options')
                    ),
                  ]
                ),
          ],
          ['product_id', null],
          [
            'standalone_addon_id',
            R.prop($line, 'product_id') == null ? R.prop($line, 'addon_id') : null,
          ]
        ),
      ])
      R.call($item, 'setRelation', ['product', null])
      R.call($item, 'setRelation', [
        'addons',
        F.collect(
          F.array_map(
            ($inc: any): any =>
              CustomerInvoicePreparations.paperAddon(R.at($inc, 'name'), R.num(R.at($inc, 'qty'))),
            R.at($row, 'included')
          )
        ),
      ])
      R.call($item, 'setRelation', ['components', F.collect()])
      $items = R.put($items, [R.NEXT], R.cp($item))
    }
    R.call($subject, 'setRelation', ['items', F.collect(R.cp($items))])
    return $subject
  }

  static async formData($prep: any): Promise<any> {
    return R.m(
      ['branch_id', R.prop($prep, 'branch_id')],
      [
        'branch',
        R.t(R.call($prep, 'relationLoaded', ['branch']))
          ? R.prop(await R.prop($prep, 'branch'), 'name')
          : R.t(R.prop($prep, 'branch_id'))
            ? await R.call(Branch.query().whereKey(R.prop($prep, 'branch_id')), 'value', ['name'])
            : null,
      ],
      ['fulfillment_type', R.prop($prep, 'fulfillment_type')],
      [
        'scheduled_for',
        R.call(F.optional(R.prop($prep, 'scheduled_for')), 'format', ['Y-m-d\\TH:i']),
      ],
      ['recipient_name', R.prop($prep, 'recipient_name')],
      ['recipient_phone', R.prop($prep, 'recipient_phone')],
      ['delivery_address', R.prop($prep, 'delivery_address')],
      ['delivery_notes', R.prop($prep, 'delivery_notes')],
      ['internal_notes', R.prop($prep, 'internal_notes')],
      ['is_gift', R.t(R.prop($prep, 'is_gift'))],
      ['occasion_type', R.prop($prep, 'occasion_type')],
      ['occasion_text', R.prop($prep, 'occasion_text')],
      ['card_message', R.prop($prep, 'card_message')],
      ['sender_name', R.prop($prep, 'sender_name')],
      ['hide_sender', R.t(R.prop($prep, 'hide_sender'))],
      ['card_identity_confirmed', R.prop($prep, 'card_identity_confirmed_at') != null]
    )
  }

  static fulfilmentLabel($type: any): any {
    let _t1: any
    if ($type != null) $type = R.s($type)
    return (
      (_t1 = R.s($type)),
      R.same(_t1, FlowerOrder.DELIVERY)
        ? F.__('توصيل')
        : R.same(_t1, FlowerOrder.PICKUP)
          ? F.__('استلام من المحل')
          : null
    )
  }

  static async internalPaper($prep: any, $invoice: any): Promise<any> {
    let $bid: any,
      $snapshot: any,
      _t1: any,
      $currency: any,
      $money: any,
      $customer: any,
      $text: any,
      $payments: any,
      _t2: any,
      $own: any
    $bid = R.int(R.prop($invoice, 'business_id'))
    $snapshot = await Snapshot.of($invoice, $bid)
    $currency = R.t((_t1 = Snapshot.currency($snapshot))) ? _t1 : await Money.of($bid)
    $money = ($v: any): any => Money.format(R.num($v), $currency)
    $customer = await R.call(Customer.query().withTrashed(), 'find', [
      R.prop($invoice, 'customer_id'),
    ])
    $text = ($v: any): any => (F.filled($v) ? F.trim(R.s($v)) : null)
    $payments = await R.call(
      await R.call(R.call(R.call($invoice, 'allocations', []), 'with', ['payment']), 'get', []),
      'filter',
      [
        async ($a: any) =>
          R.t(await R.prop($a, 'payment')) &&
          R.prop(await R.prop($a, 'payment'), 'cancelled_at') == null,
      ]
    )
    return R.m(
      ['number', R.s(R.prop($invoice, 'number'))],
      ['date', R.call(F.optional(R.prop($invoice, 'issued_at')), 'format', ['Y-m-d'])],
      [
        'branch',
        R.t(R.prop($prep, 'branch_id'))
          ? await R.call(Branch.query().whereKey(R.prop($prep, 'branch_id')), 'value', ['name'])
          : null,
      ],
      [
        'customer',
        R.m(
          [
            'name',
            $text(R.t((_t2 = R.prop($invoice, 'customer_name'))) ? _t2 : R.prop($customer, 'name')),
          ],
          ['phone', $text(R.prop($customer, 'phone'))]
        ),
      ],
      [
        'fulfilment',
        CustomerInvoicePreparations.fulfilmentLabel(R.prop($prep, 'fulfillment_type')),
      ],
      [
        'scheduled_for',
        R.call(F.optional(R.prop($prep, 'scheduled_for')), 'format', ['Y-m-d H:i']),
      ],
      [
        'recipient',
        R.m(
          ['name', $text(R.prop($prep, 'recipient_name'))],
          ['phone', $text(R.prop($prep, 'recipient_phone'))],
          ['address', $text(R.prop($prep, 'delivery_address'))],
          ['notes', $text(R.prop($prep, 'delivery_notes'))]
        ),
      ],
      [
        'items',
        await F.array_map(
          async ($row: any) => {
            let $own: any
            return R.m(
              ['name', R.at($row, 'label')],
              ['addon', R.prop(R.at($row, 'item'), 'addon_id') != null || R.t(R.at($row, 'child'))],
              ['child', R.at($row, 'child')],
              ['details', R.at($row, 'subs')],
              ['included', R.at($row, 'included')],
              ['qty', DocumentPaper.qty(R.prop(R.at($row, 'item'), 'quantity'))],
              ['price', await $money(R.prop(R.at($row, 'item'), 'unit_price'))],
              [
                'discount',
                R.cmp(
                  ($own = F.round(
                    R.num(R.prop(R.at($row, 'item'), 'discount')) -
                      R.num(R.prop(R.at($row, 'item'), 'loyalty_discount')),
                    3
                  )),
                  0
                ) > 0
                  ? await $money($own)
                  : null,
              ],
              ['total', await $money(R.prop(R.at($row, 'item'), 'line_total'))]
            )
          },
          await InvoiceLineDetails.rows(await R.prop($invoice, 'items'), InvoiceLineDetails.STAFF)
        ),
      ],
      [
        'pieces',
        DocumentPaper.qty(await R.call(await R.prop($invoice, 'items'), 'sum', ['quantity'])),
      ],
      [
        'totals',
        R.m(
          ['subtotal', await $money(R.prop($invoice, 'subtotal'))],
          [
            'discount',
            R.cmp(
              ($own = F.round(
                R.num(R.prop($invoice, 'discount_total')) -
                  R.num(R.prop($invoice, 'loyalty_discount')),
                3
              )),
              0
            ) > 0
              ? await $money($own)
              : null,
          ],
          [
            'loyalty',
            R.num(R.prop($invoice, 'loyalty_discount')) > 0
              ? R.m(
                  ['value', await $money(R.prop($invoice, 'loyalty_discount'))],
                  ['points', R.int(R.prop($invoice, 'loyalty_points'))]
                )
              : null,
          ],
          [
            'tax',
            R.num(R.prop($invoice, 'tax_total')) > 0
              ? await $money(R.prop($invoice, 'tax_total'))
              : null,
          ],
          ['total', await $money(R.prop($invoice, 'total'))]
        ),
      ],
      [
        'payment',
        R.m(
          ['state', F.__(await R.call($invoice, 'paymentState', []))],
          ['paid', await $money(await R.call($invoice, 'paidTotal', []))],
          [
            'outstanding',
            R.cmp(await R.call($invoice, 'outstanding', []), 0.0005) > 0
              ? await $money(await R.call($invoice, 'outstanding', []))
              : null,
          ],
          [
            'methods',
            R.call(
              R.call(
                R.call(
                  await R.call($payments, 'map', [
                    async ($a: any) => R.s(R.prop(await R.prop($a, 'payment'), 'method')),
                  ]),
                  'unique',
                  []
                ),
                'values',
                []
              ),
              'all',
              []
            ),
          ]
        ),
      ],
      ['notes', $text(await R.prop($invoice, 'notes'))],
      ['invoice_notes', $text(R.prop($invoice, 'internal_notes'))],
      ['prep_notes', $text(R.prop($prep, 'internal_notes'))],
      [
        'gift',
        R.t(R.prop($prep, 'is_gift')) ||
        F.filled(R.prop($prep, 'occasion_type')) ||
        F.filled(R.prop($prep, 'card_message'))
          ? R.m(
              [
                'occasion',
                R.prop($prep, 'occasion_type') === 'other' &&
                F.filled(R.prop($prep, 'occasion_text'))
                  ? R.s(F.__('أخرى')) + ': ' + R.s(R.prop($prep, 'occasion_text'))
                  : FlowerOrder.occasionLabel(R.prop($prep, 'occasion_type')),
              ],
              ['message', $text(R.prop($prep, 'card_message'))],
              ['sender', $text(R.prop($prep, 'sender_name'))],
              ['hidden', R.t(R.prop($prep, 'hide_sender'))]
            )
          : null,
      ]
    )
  }

  static async internalPdf($prep: any, $invoice: any): Promise<any> {
    let $bid: any, $width: any
    $bid = R.int(R.prop($invoice, 'business_id'))
    $width = await PdfController.receiptWidth($bid)
    await Activity.log(
      'report',
      'طبع «فاتورة عميل — نسخة داخلية» للفاتورة ' + R.s(R.prop($invoice, 'number')),
      R.m(
        ['subject_id', R.prop($prep, 'id')],
        ['subject_type', 'customer_invoice_preparation'],
        ['business_id', $bid]
      )
    )
    return await Pdf.strip(
      await DocumentRenderer.customerInvoiceStrip(
        $bid,
        await CustomerInvoicePreparations.internalPaper($prep, $invoice),
        $width
      ),
      'customer-invoice-internal-' + R.s(R.prop($invoice, 'number')),
      $width
    )
  }

  static async on($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return R.t(
      await R.call(Business.query().whereKey($businessId), 'value', [
        'customer_invoice_preparation_enabled',
      ])
    )
  }

  static async options($businessId: any, $only: any = null): Promise<any> {
    $businessId = R.int($businessId)
    if (!R.t(await CustomerInvoicePreparations.on($businessId))) {
      return null
    }
    return R.m(
      [
        'branches',
        R.call(
          R.call(
            R.call(
              await R.call(
                await R.call(
                  R.call(Branch.query().where('business_id', $businessId), 'orderBy', ['id']),
                  'get',
                  [R.l('id', 'name')]
                ),
                'filter',
                [
                  async ($b: any) =>
                    $only == null || R.t(await R.call($only, 'worksAt', [R.int(R.prop($b, 'id'))])),
                ]
              ),
              'map',
              [($b: any): any => R.m(['id', R.prop($b, 'id')], ['name', R.prop($b, 'name')])]
            ),
            'values',
            []
          ),
          'all',
          []
        ),
      ],
      ['occasions', await FlowerOrder.occasionOptions($businessId)]
    )
  }

  static async paid($invoice: any): Promise<any> {
    return (
      R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED) &&
      R.cmp(await R.call($invoice, 'outstanding', []), 0.0005) <= 0
    )
  }

  static paperAddon($name: any, $qty: any): any {
    $name = R.s($name)
    $qty = R.num($qty)
    return R.call(new OrderItemAddon(), 'forceFill', [
      R.m(
        ['name', $name],
        ['name_en', null],
        ['quantity', R.int(F.max(1, F.round($qty)))],
        ['unit_price', 0],
        ['total', 0]
      ),
    ])
  }
}
R.register(CustomerInvoicePreparations)
