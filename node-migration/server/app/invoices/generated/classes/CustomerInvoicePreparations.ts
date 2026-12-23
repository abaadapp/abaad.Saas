// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { OrderStatus } from './OrderStatus.js'
import { FlowerOrder } from './FlowerOrder.js'
import { CustomerInvoicePreparation } from './CustomerInvoicePreparation.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { PrintJobs } from './PrintJobs.js'
import { Activity } from './Activity.js'
import { WhatsAppOrders } from './WhatsAppOrders.js'
import { WhatsAppAutomation } from './WhatsAppAutomation.js'
import { CustomerPayment } from './CustomerPayment.js'
import { CustomerPayments } from './CustomerPayments.js'
import { CustomerPaymentAllocation } from './CustomerPaymentAllocation.js'
import { PdfController } from './PdfController.js'
import { DocumentRenderer } from './DocumentRenderer.js'
import { Order } from './Order.js'
import { Customer } from './Customer.js'
import { Branch } from './Branch.js'
import { InvoiceLineDetails } from './InvoiceLineDetails.js'
import { OrderItem } from './OrderItem.js'
import { CustomArrangement } from './CustomArrangement.js'
import { Snapshot } from './Snapshot.js'
import { Money } from './Money.js'
import { DocumentPaper } from './DocumentPaper.js'
import { CardIdentity } from './CardIdentity.js'
import { Business } from './Business.js'
import { OrderItemAddon } from './OrderItemAddon.js'
import { Cheques } from './Cheques.js'
import { PrintJob } from './PrintJob.js'
import { R, F, DB, Carbon, ValidationException, Log, Rule } from '../../render/runtime.js'
import { Pdf } from '../../../pdf/native/pdf.js'

export class CustomerInvoicePreparations {
  static fqcn = 'App\\Support\\CustomerInvoicePreparations'
  static get CLOSED(): any {
    return R.once(this, 'CLOSED', () => R.l(OrderStatus.DELIVERED, OrderStatus.PICKED_UP))
  }
  static get FROM_HAND(): any {
    return R.once(this, 'FROM_HAND', () => 'manual')
  }
  static get NOT_FOR(): any {
    return R.once(this, 'NOT_FOR', () =>
      R.m(
        [
          FlowerOrder.PICKUP,
          R.l(OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED, OrderStatus.DELIVERY_FAILED),
        ],
        [FlowerOrder.DELIVERY, R.l(OrderStatus.PICKED_UP)]
      )
    )
  }
  static get LABELS(): any {
    return R.once(this, 'LABELS', () =>
      R.m(
        ['branch_id', 'الفرع'],
        ['fulfillment_type', 'نوع التسليم'],
        ['scheduled_for', 'الموعد'],
        ['recipient_name', 'المستلم'],
        ['recipient_phone', 'هاتف المستلم'],
        ['delivery_address', 'العنوان'],
        ['delivery_notes', 'تعليمات التوصيل'],
        ['internal_notes', 'ملاحظات التجهيز'],
        ['is_gift', 'الهدية'],
        ['occasion_type', 'المناسبة'],
        ['occasion_text', 'المناسبة'],
        ['card_message', 'رسالة البطاقة'],
        ['sender_name', 'اسم المرسل'],
        ['hide_sender', 'إخفاء اسم المرسل']
      )
    )
  }
  static get FIRST(): any {
    return R.once(this, 'FIRST', () => OrderStatus.CONFIRMED)
  }
  static get FIELDS(): any {
    return R.once(this, 'FIELDS', () =>
      R.l(
        'branch_id',
        'fulfillment_type',
        'scheduled_for',
        'recipient_name',
        'recipient_phone',
        'delivery_address',
        'delivery_notes',
        'internal_notes',
        'is_gift',
        'occasion_type',
        'occasion_text',
        'card_message',
        'sender_name',
        'hide_sender'
      )
    )
  }
  static get FROM_PAYMENT(): any {
    return R.once(this, 'FROM_PAYMENT', () => 'payment')
  }

  static async activate(
    $invoiceId: any,
    $source: any,
    $paymentId: any = null,
    $userId: any = null,
    $quiet: any = false
  ): Promise<any> {
    $invoiceId = R.int($invoiceId)
    $source = R.s($source)
    if ($paymentId != null) $paymentId = R.int($paymentId)
    if ($userId != null) $userId = R.int($userId)
    $quiet = R.t($quiet)
    return await DB.transaction(async () => {
      let $prep: any, $invoice: any, $why: any, $preparationId: any, $businessId: any
      $prep = await R.call(
        R.call(
          CustomerInvoicePreparation.query().where('customer_invoice_id', $invoiceId),
          'lockForUpdate',
          []
        ),
        'first',
        []
      )
      if (!R.t($prep)) {
        return R.l(null, F.__('لم يُطلب تجهيزٌ لهذه الفاتورة.'))
      }
      if (R.t(R.call($prep, 'isActive', []))) {
        return R.l(null, null)
      }
      $invoice = await R.call(
        R.call(CustomerInvoice.query().whereKey($invoiceId), 'lockForUpdate', []),
        'firstOrFail',
        []
      )
      if (R.t(($why = await CustomerInvoicePreparations.blocker($prep, $invoice)))) {
        return R.l(null, $why)
      }
      await R.call(
        R.call($prep, 'forceFill', [
          R.m(
            ['activated_at', F.now()],
            ['activation_source', $source],
            ['activation_payment_id', $paymentId],
            ['activated_by', $userId],
            ['activation_error', null],
            ['status', CustomerInvoicePreparations.FIRST],
            ['status_changed_at', F.now()]
          ),
        ]),
        'save',
        []
      )
      if (!R.t($quiet)) {
        await PrintJobs.queueInvoiceInternal($prep)
      }
      await Activity.log(
        'created',
        'وصلت الفاتورة ' + R.s(R.prop($invoice, 'number')) + ' إلى لوحة التجهيز بعد سدادها',
        R.m(
          ['subject_id', R.prop($prep, 'id')],
          ['subject_type', 'customer_invoice_preparation'],
          ['business_id', R.int(R.prop($prep, 'business_id'))]
        )
      )
      if (R.t($quiet)) {
        return R.l($prep, null)
      }
      await DB.afterCommit(async () => await WhatsAppOrders.prepared($invoiceId))
      $preparationId = R.int(R.prop($prep, 'id'))
      $businessId = R.int(R.prop($prep, 'business_id'))
      await DB.afterCommit(
        async () =>
          await WhatsAppAutomation.handlePreparation(
            $businessId,
            $preparationId,
            null,
            CustomerInvoicePreparations.FIRST
          )
      )
      return R.l($prep, null)
    })
  }

  static async activateByHand($invoice: any, $userId: any): Promise<any> {
    let _t1: any, $why: any
    $userId = R.int($userId)
    ;((_t1 = await CustomerInvoicePreparations.activate(
      R.int(R.prop($invoice, 'id')),
      CustomerInvoicePreparations.FROM_HAND,
      null,
      $userId
    )),
      ($why = R.at(_t1, 1)),
      _t1)
    return $why
  }

  static async afterIssuedPaid($invoiceId: any, $userId: any = null): Promise<any> {
    $invoiceId = R.int($invoiceId)
    if ($userId != null) $userId = R.int($userId)
    await CustomerInvoicePreparations.settled($invoiceId, null, $userId)
  }

  static async afterPayment($paymentId: any): Promise<any> {
    let $payment: any, $waiting: any, $e: any, $invoiceId: any
    $paymentId = R.int($paymentId)
    try {
      $payment = await CustomerPayment.query().find($paymentId)
      if (
        !R.t($payment) ||
        R.same(R.prop($payment, 'method'), CustomerPayments.PAYMOB) ||
        !R.t(await CustomerInvoicePreparations.paymentCounts($payment))
      ) {
        return null
      }
      $waiting = await R.call(
        R.call(
          R.call(
            R.call(
              CustomerInvoicePreparation.query().where(
                'business_id',
                R.prop($payment, 'business_id')
              ),
              'whereNull',
              ['activated_at']
            ),
            'whereIn',
            [
              'customer_invoice_id',
              R.call(
                CustomerPaymentAllocation.query().where(
                  'customer_payment_id',
                  R.prop($payment, 'id')
                ),
                'select',
                ['customer_invoice_id']
              ),
            ]
          ),
          'orderBy',
          ['id']
        ),
        'pluck',
        ['customer_invoice_id']
      )
    } catch (err: any) {
      {
        $e = err
        F.report($e)
        return null
      }
    }
    L1: for (const [, v1] of R.each($waiting)) {
      $invoiceId = v1
      await CustomerInvoicePreparations.settled(
        R.int($invoiceId),
        R.int(R.prop($payment, 'id')),
        R.t(R.prop($payment, 'created_by')) ? R.int(R.prop($payment, 'created_by')) : null
      )
    }
  }

  static attributes($prefix: any = 'preparation.'): any {
    $prefix = R.s($prefix)
    return R.m(
      [R.s($prefix) + 'fulfillment_type', F.__('نوع التسليم')],
      [R.s($prefix) + 'branch_id', F.__('فرع التجهيز')],
      [R.s($prefix) + 'scheduled_for', F.__('موعد التسليم')],
      [R.s($prefix) + 'recipient_name', F.__('اسم المستلم')],
      [R.s($prefix) + 'recipient_phone', F.__('هاتف المستلم')],
      [R.s($prefix) + 'delivery_address', F.__('عنوان التوصيل')],
      [R.s($prefix) + 'delivery_notes', F.__('تعليمات التوصيل')],
      [R.s($prefix) + 'internal_notes', F.__('ملاحظات التجهيز')],
      [R.s($prefix) + 'occasion_type', F.__('المناسبة')],
      [R.s($prefix) + 'occasion_text', F.__('المناسبة')],
      [R.s($prefix) + 'card_message', F.__('رسالة البطاقة')],
      [R.s($prefix) + 'sender_name', F.__('اسم المرسل')]
    )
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

  static comparable($prep: any): any {
    let $out: any, $field: any, $value: any
    $out = R.l()
    L2: for (const [, v2] of R.each(CustomerInvoicePreparations.FIELDS)) {
      $field = v2
      $value = R.call($prep, 'getAttribute', [$field])
      $out = R.put(
        $out,
        [$field],
        R.cp(
          R.isA($value, 'DateTimeInterface')
            ? R.call($value, 'format', ['Y-m-d H:i'])
            : R.t(F.is_bool($value))
              ? R.t($value)
                ? '1'
                : '0'
              : F.trim(R.s($value))
        )
      )
    }
    return $out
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
    L3: for (const [, v3] of R.each(
      await InvoiceLineDetails.rows(await R.prop($invoice, 'items'), InvoiceLineDetails.CUSTOMER)
    )) {
      $row = v3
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
        continue L3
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

  static async normalize($input: any, $invoice: any): Promise<any> {
    let $text: any,
      $type: any,
      $hide: any,
      $data: any,
      $confirmed: any,
      $customer: any,
      $names: any,
      $reveals: any,
      $name: any
    $text = ($k: any): any => {
      $k = R.s($k)
      return F.filled(R.at($input, $k) ?? null) ? F.trim(R.s(R.at($input, $k))) : null
    }
    $type = R.s(R.at($input, 'fulfillment_type') ?? '')
    $hide = F.filter_var(R.at($input, 'hide_sender') ?? false, 258)
    $data = R.m(
      ['branch_id', R.int(R.at($input, 'branch_id'))],
      ['fulfillment_type', $type],
      ['scheduled_for', Carbon.parse(R.s(R.at($input, 'scheduled_for')))],
      ['recipient_name', $text('recipient_name')],
      ['recipient_phone', $text('recipient_phone')],
      ['delivery_address', R.same($type, FlowerOrder.DELIVERY) ? $text('delivery_address') : null],
      ['delivery_notes', $text('delivery_notes')],
      ['internal_notes', $text('internal_notes')],
      ['is_gift', F.filter_var(R.at($input, 'is_gift') ?? false, 258)],
      ['occasion_type', $text('occasion_type')],
      [
        'occasion_text',
        (R.at($input, 'occasion_type') ?? null) === 'other' ? $text('occasion_text') : null,
      ],
      ['card_message', $text('card_message')],
      ['sender_name', $text('sender_name')],
      ['hide_sender', $hide]
    )
    $confirmed = null
    if (R.t($hide) && F.filled(R.at($data, 'card_message'))) {
      $customer = await R.call(Customer.query().withTrashed(), 'find', [
        R.prop($invoice, 'customer_id'),
      ])
      $names = F.array_filter(
        R.l(
          R.at($data, 'sender_name'),
          R.prop($invoice, 'customer_name'),
          R.prop($customer, 'name')
        )
      )
      $reveals = false
      L4: for (const [, v4] of R.each($names)) {
        $name = v4
        $reveals =
          R.t($reveals) ||
          R.t(
            CardIdentity.reveals(
              R.s(R.at($data, 'card_message')),
              R.s($name),
              R.s(R.prop($customer, 'phone') ?? ''),
              R.s(R.at($data, 'recipient_name'))
            )
          )
      }
      $reveals =
        R.t($reveals) ||
        R.t(
          CardIdentity.reveals(
            R.s(R.at($data, 'card_message')),
            '',
            R.s(R.prop($customer, 'phone') ?? '')
          )
        )
      if (R.t($reveals)) {
        if (!R.t(F.filter_var(R.at($input, 'card_identity_confirmed') ?? false, 258))) {
          R.raise(
            ValidationException.withMessages(
              R.m([
                'preparation.card_message',
                F.__(
                  'رسالة البطاقة قد تحتوي على اسم المرسل أو رقمه مع أنه اختار إخفاء اسمه — عدّلها أو أكّد طباعتها كما هي.'
                ),
              ])
            )
          )
        }
        $confirmed = F.now()
      }
    }
    $data = R.put($data, ['card_identity_confirmed_at'], R.cp($confirmed))
    return $data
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

  static async paymentCounts($payment: any): Promise<any> {
    return (
      R.prop($payment, 'cancelled_at') == null &&
      !R.same(R.prop($payment, 'cheque_status'), Cheques.BOUNCED) &&
      R.t(
        await CustomerInvoicePreparations.sinceOpened(
          R.int(R.prop($payment, 'business_id')),
          R.prop($payment, 'created_at')
        )
      )
    )
  }

  static async remember($invoiceId: any, $e: any): Promise<any> {
    void $e
    let $inner: any
    if ($invoiceId != null) $invoiceId = R.int($invoiceId)
    if (!R.t($invoiceId)) {
      return null
    }
    try {
      await R.call(
        R.call(
          CustomerInvoicePreparation.query().where('customer_invoice_id', $invoiceId),
          'whereNull',
          ['activated_at']
        ),
        'update',
        [
          R.m(
            [
              'activation_error',
              F.mb_substr(F.__('تعذّر إرسال المهمّة إلى لوحة التجهيز — ستُعاد المحاولة.'), 0, 500),
            ],
            ['updated_at', F.now()]
          ),
        ]
      )
    } catch (err: any) {
      {
        $inner = err
        Log.error(
          'customer invoice preparation: لم يُكتب سببُ السقوط',
          R.m(['invoice', $invoiceId], ['error', R.call($inner, 'getMessage', [])])
        )
      }
    }
  }

  static async remove($invoice: any): Promise<any> {
    await DB.transaction(async () => {
      let $prep: any, _t1c1: any
      $prep = await R.call(
        R.call(
          CustomerInvoicePreparation.query().where('customer_invoice_id', R.prop($invoice, 'id')),
          'lockForUpdate',
          []
        ),
        'first',
        []
      )
      if (!R.t($prep)) {
        return null
      }
      if (R.t(R.call($prep, 'isActive', []))) {
        R.raise(
          ValidationException.withMessages(
            R.m(['preparation', F.__('ظهرت المهمّة في لوحة التجهيز — لا تُزال بعد الآن.')])
          )
        )
      }
      await R.call($prep, 'delete', [])
      await Activity.log(
        'deleted',
        'ألغى طلب تجهيز الفاتورة ' +
          R.s(
            R.t((_t1c1 = R.prop($invoice, 'number'))) ? _t1c1 : '#' + R.s(R.prop($invoice, 'id'))
          ),
        R.m(
          ['subject_id', R.prop($prep, 'id')],
          ['subject_type', 'customer_invoice_preparation'],
          ['business_id', R.int(R.prop($invoice, 'business_id'))]
        )
      )
    })
  }

  static async rules($businessId: any, $prefix: any = 'preparation.'): Promise<any> {
    let $p: any, $wanted: any, $delivery: any
    $businessId = R.int($businessId)
    $prefix = R.s($prefix)
    $p = $prefix
    $wanted = 'required_if_accepted:' + R.s($p) + 'enabled'
    $delivery = ($rule: any): any => {
      $rule = R.s($rule)
      return R.s($rule) + ':' + R.s($p) + 'fulfillment_type,' + R.s(FlowerOrder.DELIVERY)
    }
    return R.m(
      [R.s($p) + 'enabled', R.l('nullable', 'boolean')],
      [R.s($p) + 'fulfillment_type', R.l('nullable', $wanted, Rule.in(FlowerOrder.FULFILLMENT))],
      [
        R.s($p) + 'branch_id',
        R.l(
          'nullable',
          $wanted,
          'integer',
          R.call(Rule.exists('branches', 'id'), 'where', ['business_id', $businessId])
        ),
      ],
      [R.s($p) + 'scheduled_for', R.l('nullable', $wanted, 'date')],
      [R.s($p) + 'recipient_name', R.l('nullable', $wanted, 'string', 'max:120')],
      [
        R.s($p) + 'recipient_phone',
        F.array_merge(
          R.l('nullable', $wanted),
          F.array_values(F.array_diff(FlowerOrder.PHONE_RULE, R.l('nullable')))
        ),
      ],
      [
        R.s($p) + 'delivery_address',
        R.l('nullable', $delivery('required_if'), 'string', 'max:500'),
      ],
      [R.s($p) + 'delivery_notes', R.l('nullable', 'string', 'max:1000')],
      [R.s($p) + 'internal_notes', R.l('nullable', 'string', 'max:2000')],
      [R.s($p) + 'is_gift', R.l('nullable', 'boolean')],
      [
        R.s($p) + 'occasion_type',
        R.l('nullable', Rule.in(await FlowerOrder.allOccasions($businessId))),
      ],
      [R.s($p) + 'occasion_text', R.l('nullable', 'string', 'max:40')],
      [R.s($p) + 'card_message', R.l('nullable', 'string', 'max:' + R.s(FlowerOrder.CARD_MAX))],
      [R.s($p) + 'sender_name', R.l('nullable', 'string', 'max:120')],
      [R.s($p) + 'hide_sender', R.l('nullable', 'boolean')],
      [R.s($p) + 'card_identity_confirmed', R.l('nullable', 'boolean')]
    )
  }

  static async save(
    $invoice: any,
    $input: any,
    $userId: any = null,
    $effect: any = null
  ): Promise<any> {
    let $bid: any, $data: any
    if ($userId != null) $userId = R.int($userId)
    $effect = F.refill($effect)(['changed', R.l()], ['reprinted', false], ['retargeted', false])
    $bid = R.int(R.prop($invoice, 'business_id'))
    if (!R.t(await CustomerInvoicePreparations.on($bid))) {
      R.raise(
        ValidationException.withMessages(
          R.m(['preparation', F.__('التجهيز بعد السداد غير مفعّل لهذا النشاط.')])
        )
      )
    }
    if (R.same(R.prop($invoice, 'status'), CustomerInvoice.CANCELLED)) {
      R.raise(
        ValidationException.withMessages(
          R.m(['preparation', F.__('الفاتورة ملغاة — لا تُرسل إلى التجهيز.')])
        )
      )
    }
    if (R.t(await R.call($invoice, 'coversOrders', []))) {
      R.raise(
        ValidationException.withMessages(
          R.m(['preparation', F.__('هذه الفاتورة تغطّي طلبات تُجهَّز من لوحة التجهيز أصلًا.')])
        )
      )
    }
    $data = await CustomerInvoicePreparations.normalize($input, $invoice)
    return await DB.transaction(async () => {
      let $current: any,
        $before: any,
        $oldBranch: any,
        $changed: any,
        $labels: any,
        $job: any,
        _t1c1: any,
        $prep: any,
        _t2c1: any
      $current = await R.call(
        R.call(
          CustomerInvoicePreparation.query().where('customer_invoice_id', R.prop($invoice, 'id')),
          'lockForUpdate',
          []
        ),
        'first',
        []
      )
      if (
        R.t($current) &&
        F.in_array(R.prop($current, 'status'), CustomerInvoicePreparations.CLOSED, true)
      ) {
        R.raise(
          ValidationException.withMessages(
            R.m(['preparation', F.__('سُلّمت هذه المهمّة — لا تُعدَّل بعد التسليم.')])
          )
        )
      }
      if (R.t($current)) {
        if (
          R.t(R.call($current, 'isActive', [])) &&
          F.in_array(
            R.s(R.prop($current, 'status')),
            R.at(CustomerInvoicePreparations.NOT_FOR, R.at($data, 'fulfillment_type')) ?? R.l(),
            true
          )
        ) {
          R.raise(
            ValidationException.withMessages(
              R.m([
                'preparation.fulfillment_type',
                F.__(
                  'المهمّة «:status» — لا يتغيّر نوع التسليم تحت هذه الحال. انقلها إلى حالٍ تصلح للنوع الجديد أولًا.',
                  R.m(['status', F.__(R.s(R.prop($current, 'status')))])
                ),
              ])
            )
          )
        }
        $before = CustomerInvoicePreparations.comparable($current)
        $oldBranch =
          R.prop($current, 'branch_id') != null ? R.int(R.prop($current, 'branch_id')) : null
        await R.call(R.call($current, 'forceFill', [$data]), 'save', [])
        $changed = F.array_keys(
          F.array_diff_assoc(CustomerInvoicePreparations.comparable($current), $before)
        )
        if (R.same($changed, R.l())) {
          return $current
        }
        $labels = F.array_values(
          F.array_unique(
            F.array_map(($f: any): any => R.at(CustomerInvoicePreparations.LABELS, $f), $changed)
          )
        )
        $effect = R.put(
          $effect,
          ['changed'],
          R.cp(F.array_map(($l: any): any => F.__($l), $labels))
        )
        if (R.t(R.call($current, 'isActive', []))) {
          $job = await PrintJobs.forPreparation($current)
          if (
            R.t($job) &&
            F.in_array(
              R.prop($job, 'status'),
              R.l(PrintJob.PRINTED, PrintJob.REQUESTED, PrintJob.CLAIMED),
              true
            )
          ) {
            await PrintJobs.reissueInvoiceInternal($current)
            $effect = R.put($effect, ['reprinted'], true)
          } else if (
            R.t($job) &&
            F.in_array(R.prop($job, 'status'), PrintJobs.FOLLOWS, true) &&
            !R.same($oldBranch, R.int(R.prop($current, 'branch_id')))
          ) {
            $effect = R.put(
              $effect,
              ['retargeted'],
              R.cp(await PrintJobs.followBranch($job, R.int(R.prop($current, 'branch_id'))))
            )
          }
        }
        await Activity.log(
          'updated',
          'عدّل تجهيز الفاتورة ' +
            R.s(
              R.t((_t1c1 = R.prop($invoice, 'number'))) ? _t1c1 : '#' + R.s(R.prop($invoice, 'id'))
            ) +
            ': ' +
            F.implode('، ', $labels),
          R.m(
            ['subject_id', R.prop($current, 'id')],
            ['subject_type', 'customer_invoice_preparation'],
            ['business_id', $bid]
          )
        )
        return $current
      }
      $prep = await CustomerInvoicePreparation.query().create(
        R.add(
          $data,
          R.m(
            ['business_id', $bid],
            ['customer_invoice_id', R.prop($invoice, 'id')],
            ['created_by', $userId]
          )
        )
      )
      await Activity.log(
        'created',
        'طلب تجهيز الفاتورة ' +
          R.s(
            R.t((_t2c1 = R.prop($invoice, 'number'))) ? _t2c1 : '#' + R.s(R.prop($invoice, 'id'))
          ) +
          ' بعد سدادها',
        R.m(
          ['subject_id', R.prop($prep, 'id')],
          ['subject_type', 'customer_invoice_preparation'],
          ['business_id', $bid]
        )
      )
      return $prep
    })
  }

  static async settled($invoiceId: any, $paymentId: any, $userId: any): Promise<any> {
    let $e: any
    $invoiceId = R.int($invoiceId)
    if ($paymentId != null) $paymentId = R.int($paymentId)
    if ($userId != null) $userId = R.int($userId)
    try {
      await CustomerInvoicePreparations.activate(
        $invoiceId,
        CustomerInvoicePreparations.FROM_PAYMENT,
        $paymentId,
        $userId
      )
    } catch (err: any) {
      {
        $e = err
        F.report($e)
        await CustomerInvoicePreparations.remember($invoiceId, $e)
      }
    }
  }

  static async sinceOpened($businessId: any, $at: any): Promise<any> {
    let $since: any
    $businessId = R.int($businessId)
    $since = await R.call(Business.query().whereKey($businessId), 'value', [
      'customer_invoice_preparation_enabled_at',
    ])
    return (
      $since == null ||
      ($at != null && !R.t(R.call(Carbon.instance($at), 'lessThan', [Carbon.parse($since)])))
    )
  }
}
R.register(CustomerInvoicePreparations)
