// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { ItemAddons } from './ItemAddons.js'
import { Business } from './Business.js'
import { Snapshot } from './Snapshot.js'
import { Money } from './Money.js'
import { Customer } from './Customer.js'
import { InvoiceDeliveries } from './InvoiceDeliveries.js'
import { CustomerInvoiceEdits } from './CustomerInvoiceEdits.js'
import { PurchaseOrders } from './PurchaseOrders.js'
import { NotesAndEdits } from './NotesAndEdits.js'
import { FlowerOrder } from './FlowerOrder.js'
import { GiftOrders } from './GiftOrders.js'
import { GiftCardProduct } from './GiftCardProduct.js'
import { CustomArrangement } from './CustomArrangement.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { Order } from './Order.js'
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { Product } from './Product.js'
import { R, F, DB } from '../../runtime/index.js'

export class DocumentPaper {
  static fqcn = 'App\\Support\\DocumentPaper'

  static async addons($item: any, $cur: any): Promise<any> {
    let $x: any
    $x = await ItemAddons.of($item)
    return R.m(
      ['mode', R.at($x, 'mode')],
      [
        'rows',
        F.array_map(
          ($r: any): any =>
            R.m(
              ['name', R.at($r, 'name')],
              ['qty', DocumentPaper.qty(R.at($r, 'qty'))],
              ['unit', DocumentPaper.money(R.at($r, 'unit'), $cur)],
              ['total', DocumentPaper.money(R.at($r, 'total'), $cur)]
            ),
          R.at($x, 'rows')
        ),
      ],
      ['names', R.at($x, 'names')],
      ['total', DocumentPaper.money(R.at($x, 'total'), $cur)]
    )
  }

  static async business($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return await Business.query().find($businessId)
  }

  static async currency($businessId: any, $document: any = null): Promise<any> {
    let $snap: any
    $snap = Snapshot.currency(await Snapshot.of($document, R.int($businessId)))
    return !R.same($snap, R.l()) ? $snap : await Money.of(R.int($businessId))
  }

  static async customerPhone($order: any): Promise<any> {
    let _t1: any
    if (!R.t(R.prop($order, 'customer_id'))) {
      return null
    }
    return R.t(
      (_t1 = R.prop(
        F.optional(await Customer.query().find(R.prop($order, 'customer_id'))),
        'phone'
      ))
    )
      ? _t1
      : null
  }

  static async forCreditNote($note: any): Promise<any> {
    return await DocumentPaper.forNote($note, F.__('إشعار دائن'), 'credit')
  }

  static async forCustomerReceipt($payment: any): Promise<any> {
    let $cur: any, $allocated: any, $spare: any, $totals: any, _t1: any
    $cur = await DocumentPaper.currency(R.prop($payment, 'business_id'), $payment)
    $allocated = await R.call($payment, 'allocatedTotal', [])
    $spare = await R.call($payment, 'unallocated', [])
    $totals = R.l(
      R.m(
        ['label', 'المبلغ المستلم'],
        ['value', DocumentPaper.money(R.prop($payment, 'amount'), $cur)],
        ['grand', true]
      )
    )
    if (R.cmp($allocated, 0) > 0 && R.cmp($spare, 0) > 0) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(['label', 'المسدَّد من الفواتير'], ['value', DocumentPaper.money($allocated, $cur)])
      )
    }
    if (R.cmp($spare, 0) > 0) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(
          ['label', 'رصيد لم يُخصَّص بعد'],
          ['value', DocumentPaper.money($spare, $cur)],
          ['due', true]
        )
      )
    }
    return R.m(
      ['title', F.__('سند قبض')],
      ['number', R.s(R.prop($payment, 'number'))],
      ['status', R.prop($payment, 'cancelled_at') != null ? F.__('ملغى') : ''],
      ['date', R.call(F.optional(R.prop($payment, 'occurred_at')), 'format', ['Y-m-d'])],
      ['branch', null],
      ['employee', null],
      [
        'meta',
        F.array_values(
          F.array_filter(
            R.l(
              R.m(
                ['label', 'تاريخ القبض'],
                ['value', R.call(F.optional(R.prop($payment, 'occurred_at')), 'format', ['Y-m-d'])]
              ),
              R.m(
                ['label', 'وسيلة الدفع'],
                ['value', F.__(R.s(R.t((_t1 = R.prop($payment, 'method'))) ? _t1 : 'نقدي'))]
              ),
              R.m(
                ['label', 'الحساب البنكي'],
                [
                  'value',
                  R.s(R.prop(F.optional(await R.prop($payment, 'bankAccount')), 'name') ?? ''),
                ]
              ),
              R.m(
                ['label', 'المرجع'],
                ['value', R.s(R.prop($payment, 'external_reference') ?? '')]
              ),
              R.m(['label', 'حال الشيك'], ['value', R.s(R.prop($payment, 'cheque_status') ?? '')]),
              R.m(
                ['label', 'استحقاق الشيك'],
                [
                  'value',
                  R.t(R.prop($payment, 'cheque_due_at'))
                    ? R.s(R.prop($payment, 'cheque_due_at'))
                    : '',
                ]
              )
            ),
            ($r: any): any => F.filled(R.at($r, 'value'))
          )
        ),
      ],
      [
        'parties',
        R.l(
          R.m(
            ['cap', 'الدافع'],
            [
              'lines',
              F.array_values(
                F.array_filter(
                  R.l(
                    R.prop(F.optional(await R.prop($payment, 'customer')), 'name'),
                    R.prop(F.optional(await R.prop($payment, 'customer')), 'phone'),
                    R.t(R.prop(F.optional(await R.prop($payment, 'customer')), 'tax_number'))
                      ? R.s(F.__('الرقم الضريبي')) +
                          ': ' +
                          R.s(R.prop(await R.prop($payment, 'customer'), 'tax_number'))
                      : null
                  )
                )
              ),
            ]
          )
        ),
      ],
      [
        'items',
        R.call(
          await R.call(await R.prop($payment, 'allocations'), 'map', [
            async ($a: any) =>
              R.m(
                [
                  'name',
                  R.s(F.__('فاتورة')) +
                    ' ' +
                    R.s(R.prop(F.optional(await R.prop($a, 'invoice')), 'number') ?? '—'),
                ],
                [
                  'note',
                  R.t(R.prop(F.optional(await R.prop($a, 'invoice')), 'issued_at'))
                    ? R.s(F.__('صدرت في')) +
                      ' ' +
                      R.s(
                        R.call(R.prop(await R.prop($a, 'invoice'), 'issued_at'), 'format', [
                          'Y-m-d',
                        ])
                      )
                    : null,
                ],
                ['qty', '1'],
                ['unit', DocumentPaper.money(R.prop($a, 'amount'), $cur)],
                ['total', DocumentPaper.money(R.prop($a, 'amount'), $cur)]
              ),
          ]),
          'all',
          []
        ),
      ],
      ['totals', R.cp($totals)],
      ['notes', R.s((await R.prop($payment, 'notes')) ?? '')]
    )
  }

  static async forDebitNote($note: any): Promise<any> {
    return await DocumentPaper.forNote($note, F.__('إشعار مدين'), 'debit')
  }

  static async forDelivery($order: any): Promise<any> {
    let $cur: any, _t1: any, _t2: any, _t3: any, _t4: any, _t5: any, _t6: any, _t7: any
    $cur = await DocumentPaper.currency(R.prop($order, 'business_id'), $order)
    return R.m(
      ['title', F.__('سند تسليم')],
      ['number', R.prop($order, 'number')],
      ['date', R.call(F.optional(R.prop($order, 'ordered_at')), 'format', ['Y-m-d H:i'])],
      ['branch', await R.prop($order, 'branch')],
      ['employee', R.prop($order, 'employee_name')],
      [
        'parties',
        R.l(
          R.m(
            ['cap', 'المستلِم'],
            [
              'lines',
              F.array_values(
                F.array_filter(
                  R.l(
                    R.t((_t1 = R.prop($order, 'recipient_name')))
                      ? _t1
                      : R.t((_t2 = R.prop($order, 'customer_name')))
                        ? _t2
                        : F.__('عميل نقدي'),
                    R.t((_t3 = R.prop($order, 'recipient_phone'))) ? _t3 : null,
                    R.t((_t4 = R.prop($order, 'delivery_address'))) ? _t4 : null,
                    R.t((_t5 = R.prop($order, 'delivery_notes'))) ? _t5 : null
                  )
                )
              ),
            ]
          )
        ),
      ],
      [
        'items',
        R.call(
          await R.call(await DocumentPaper.items($order), 'map', [
            async ($i: any) => {
              let _t1c1: any
              return R.m(
                ['name', R.prop($i, 'name')],
                ['qty', DocumentPaper.qty(R.prop($i, 'quantity'))],
                ['unit', DocumentPaper.money(R.prop($i, 'price'), $cur)],
                [
                  'total',
                  DocumentPaper.money(
                    R.t((_t1c1 = R.prop($i, 'total')))
                      ? _t1c1
                      : R.num(R.prop($i, 'price')) * R.num(R.prop($i, 'quantity')),
                    $cur
                  ),
                ],
                ['addons', await DocumentPaper.addons($i, $cur)]
              )
            },
          ]),
          'all',
          []
        ),
      ],
      [
        'totals',
        R.l(
          R.m(
            ['label', 'الإجمالي'],
            ['value', DocumentPaper.money(R.prop($order, 'total'), $cur)],
            ['grand', true]
          )
        ),
      ],
      [
        'notes',
        R.s(
          R.t(
            (_t6 = R.t((_t7 = R.prop($order, 'delivery_notes')))
              ? _t7
              : await R.prop($order, 'notes'))
          )
            ? _t6
            : ''
        ),
      ]
    )
  }

  static async forGrn($grn: any): Promise<any> {
    let $cur: any
    $cur = await DocumentPaper.currency(R.prop($grn, 'business_id'), $grn)
    return R.m(
      ['title', F.__('سند استلام بضاعة')],
      ['number', R.prop($grn, 'number')],
      ['status', R.s(R.prop($grn, 'status'))],
      ['date', R.call(F.optional(R.prop($grn, 'received_at')), 'format', ['Y-m-d'])],
      ['branch', R.prop(F.optional(await R.prop($grn, 'branch')), 'name')],
      ['employee', R.prop($grn, 'receiver')],
      [
        'parties',
        R.l(
          R.m(
            ['cap', 'المورّد'],
            [
              'lines',
              F.array_values(
                F.array_filter(
                  R.l(
                    R.prop(F.optional(await R.prop($grn, 'supplier')), 'name'),
                    R.t(R.prop(F.optional(await R.prop($grn, 'purchaseOrder')), 'number'))
                      ? R.s(F.__('أمر الشراء')) +
                          ': ' +
                          R.s(R.prop(await R.prop($grn, 'purchaseOrder'), 'number'))
                      : null
                  )
                )
              ),
            ]
          )
        ),
      ],
      [
        'items',
        R.call(
          R.call(await R.prop($grn, 'items'), 'map', [
            ($i: any): any =>
              R.m(
                ['name', R.prop($i, 'name')],
                ['qty', DocumentPaper.qty(R.prop($i, 'quantity'))],
                ['unit', DocumentPaper.money(R.prop($i, 'cost'), $cur)],
                [
                  'total',
                  DocumentPaper.money(
                    R.num(R.prop($i, 'cost')) * R.num(R.prop($i, 'quantity')),
                    $cur
                  ),
                ]
              ),
          ]),
          'all',
          []
        ),
      ],
      [
        'totals',
        R.l(
          R.m(
            ['label', 'الإجمالي'],
            [
              'value',
              DocumentPaper.money(
                await R.call(await R.prop($grn, 'items'), 'sum', [
                  ($i: any): any => R.num(R.prop($i, 'cost')) * R.num(R.prop($i, 'quantity')),
                ]),
                $cur
              ),
            ],
            ['grand', true]
          )
        ),
      ],
      ['notes', R.s((await R.prop($grn, 'notes')) ?? '')]
    )
  }

  static async forInvoiceDelivery($note: any): Promise<any> {
    let $invoice: any, _t1: any
    $invoice = await R.prop($note, 'invoice')
    return R.m(
      ['title', F.__('مذكرة تسليم')],
      ['number', R.s(R.prop($note, 'number'))],
      ['status', R.same(R.prop($note, 'status'), InvoiceDeliveries.CANCELLED) ? F.__('ملغى') : ''],
      ['date', R.call(F.optional(R.prop($note, 'delivered_at')), 'format', ['Y-m-d'])],
      ['branch', R.prop(F.optional(await R.prop($note, 'branch')), 'name')],
      ['employee', null],
      [
        'meta',
        F.array_values(
          F.array_filter(
            R.l(
              R.m(
                ['label', 'الفاتورة'],
                ['value', R.s(R.prop(F.optional($invoice), 'number') ?? '')]
              ),
              R.m(
                ['label', 'أمر الشراء'],
                ['value', R.s(R.prop(F.optional($invoice), 'po_number') ?? '')]
              ),
              R.m(
                ['label', 'المشروع'],
                ['value', R.s(R.prop(F.optional(await R.prop($note, 'project')), 'name') ?? '')]
              ),
              R.m(['label', 'السائق'], ['value', R.s(R.prop($note, 'driver') ?? '')])
            ),
            ($r: any): any => F.filled(R.at($r, 'value'))
          )
        ),
      ],
      [
        'parties',
        R.l(
          R.m(
            ['cap', 'المستلِم'],
            [
              'lines',
              F.array_values(
                F.array_filter(
                  R.l(
                    R.t((_t1 = R.prop(F.optional($invoice), 'customer_name')))
                      ? _t1
                      : R.prop(F.optional(await R.prop($note, 'customer')), 'name'),
                    F.filled(R.prop($note, 'recipient'))
                      ? R.s(F.__('عناية')) + ': ' + R.s(R.prop($note, 'recipient'))
                      : null,
                    R.prop($note, 'address')
                  )
                )
              ),
            ]
          )
        ),
      ],
      [
        'items',
        R.call(
          R.call(
            R.call(await R.prop($note, 'items'), 'map', [
              ($i: any): any =>
                R.m(
                  ['name', R.s(R.prop($i, 'name'))],
                  ['qty', DocumentPaper.qty(R.prop($i, 'quantity'))],
                  ['unit', ''],
                  ['total', '']
                ),
            ]),
            'values',
            []
          ),
          'all',
          []
        ),
      ],
      ['totals', R.l()],
      ['notes', R.s((await R.prop($note, 'notes')) ?? '')]
    )
  }

  static async forNote($note: any, $title: any, $kind: any): Promise<any> {
    let $invoice: any, $cur: any, $net: any, $totals: any, $basis: any, $corrections: any
    $title = R.s($title)
    $kind = R.s($kind)
    $invoice = await R.prop($note, 'invoice')
    $cur = await DocumentPaper.currency(R.prop($note, 'business_id'), $note)
    $net = F.round(R.num(R.prop($note, 'amount')) - R.num(R.prop($note, 'tax_amount')), 3)
    $totals = R.l(R.m(['label', 'المجموع الفرعي'], ['value', DocumentPaper.money($net, $cur)]))
    if (R.num(R.prop($note, 'tax_amount')) > 0) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(
          ['label', 'ضريبة القيمة المضافة'],
          ['value', DocumentPaper.money(R.prop($note, 'tax_amount'), $cur)]
        )
      )
    }
    $totals = R.put(
      $totals,
      [R.NEXT],
      R.m(
        ['label', $kind === 'debit' ? 'إجمالي الإشعار المدين' : 'إجمالي الإشعار'],
        ['value', DocumentPaper.money(R.prop($note, 'amount'), $cur)],
        ['grand', true]
      )
    )
    $basis = R.t(R.prop($note, 'basis'))
      ? F.__(
          R.at(CustomerInvoiceEdits.BASIS_LABELS, R.prop($note, 'basis')) ?? R.prop($note, 'basis')
        )
      : null
    $corrections =
      $kind === 'debit' ||
      ($invoice != null && R.t(await CustomerInvoiceEdits.correctionsShown($invoice)))
    return R.m(
      ['title', $title],
      ['kind', $kind],
      ['number', R.s(R.prop($note, 'number'))],
      ['status', ''],
      ['date', R.call(F.optional(R.prop($note, 'issued_at')), 'format', ['Y-m-d'])],
      ['branch', null],
      ['employee', null],
      [
        'meta',
        F.array_values(
          F.array_filter(
            R.l(
              R.m(
                ['label', 'الفاتورة الأصلية'],
                ['value', R.s(R.prop(F.optional($invoice), 'number') ?? '')]
              ),
              R.m(
                ['label', 'تاريخ الفاتورة الأصلية'],
                [
                  'value',
                  R.t($corrections)
                    ? R.s(
                        R.call(F.optional(R.prop(F.optional($invoice), 'issued_at')), 'format', [
                          'Y-m-d',
                        ]) ?? ''
                      )
                    : '',
                ]
              ),
              R.m(
                ['label', $kind === 'debit' ? 'تاريخ الإشعار المدين' : 'تاريخ الإشعار'],
                ['value', R.call(F.optional(R.prop($note, 'issued_at')), 'format', ['Y-m-d'])]
              ),
              R.m(['label', 'أساس التصحيح'], ['value', R.t($corrections) ? R.s($basis ?? '') : '']),
              R.m(
                ['label', 'نوع الإشعار'],
                [
                  'value',
                  R.isA($note, 'App\\Models\\CustomerCreditNote')
                    ? await DocumentPaper.orderKind($note)
                    : '',
                ]
              )
            ),
            ($r: any): any => F.filled(R.at($r, 'value'))
          )
        ),
      ],
      [
        'parties',
        R.l(
          R.m(
            ['cap', 'العميل'],
            [
              'lines',
              F.array_values(
                F.array_filter(
                  R.l(
                    R.prop(F.optional($invoice), 'customer_name'),
                    F.filled(R.prop(F.optional($invoice), 'customer_tax_number'))
                      ? R.s(F.__('الرقم الضريبي')) +
                          ': ' +
                          R.s(R.prop($invoice, 'customer_tax_number'))
                      : null,
                    R.prop(F.optional($invoice), 'customer_address')
                  )
                )
              ),
            ]
          )
        ),
      ],
      [
        'items',
        R.call(
          R.call(
            R.call(F.collect((await R.prop($note, 'items')) ?? R.l()), 'map', [
              ($l: any): any => {
                let _t1c1: any
                return R.m(
                  ['name', R.s(R.at($l, 'description') ?? '')],
                  ['note', DocumentPaper.noteChange($l, $cur)],
                  [
                    'qty',
                    DocumentPaper.qty(
                      R.t(
                        (_t1c1 = F.abs(
                          R.num(R.at($l, 'quantity_after') ?? 0) -
                            R.num(R.at($l, 'quantity_before') ?? 0)
                        ))
                      )
                        ? _t1c1
                        : R.num(R.at($l, 'quantity_after') ?? R.at($l, 'quantity_before') ?? 0)
                    ),
                  ],
                  ['unit', DocumentPaper.money(R.num(R.at($l, 'taxable') ?? 0), $cur)],
                  ['total', DocumentPaper.money(R.num(R.at($l, 'total') ?? 0), $cur)]
                )
              },
            ]),
            'values',
            []
          ),
          'all',
          []
        ),
      ],
      ['totals', R.cp($totals)],
      ['notes', R.s(R.prop($note, 'reason') ?? '')]
    )
  }

  static async forPurchase($po: any): Promise<any> {
    let $cur: any, $meta: any, $totals: any, _t1: any, _t2: any
    $cur = await DocumentPaper.currency(R.prop($po, 'business_id'), $po)
    $meta = F.array_values(
      F.array_filter(
        R.l(
          R.m(
            ['label', 'تاريخ الاستلام المتوقع'],
            ['value', R.call(F.optional(R.prop($po, 'expected_delivery_at')), 'format', ['Y-m-d'])]
          ),
          R.m(
            ['label', 'شروط الدفع'],
            ['value', DocumentPaper.terms(R.prop($po, 'payment_terms_days'))]
          ),
          R.m(
            ['label', 'طريقة الدفع'],
            ['value', PurchaseOrders.methodLabel(R.prop($po, 'payment_method'))]
          ),
          R.m(['label', 'مرجع المورّد'], ['value', R.s(R.prop($po, 'supplier_reference') ?? '')]),
          R.m(['label', 'الحالة'], ['value', R.s(R.prop($po, 'status'))])
        ),
        ($r: any): any => F.filled(R.at($r, 'value'))
      )
    )
    $totals = R.l(
      R.m(
        ['label', 'المجموع الفرعي'],
        ['value', DocumentPaper.money(R.prop($po, 'items_subtotal'), $cur)]
      )
    )
    if (R.num(R.prop($po, 'supplier_discount')) > 0) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(
          ['label', 'الخصم'],
          ['value', DocumentPaper.money(R.prop($po, 'supplier_discount'), $cur)]
        )
      )
    }
    if (R.num(R.prop($po, 'shipping_cost')) > 0) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(['label', 'الشحن'], ['value', DocumentPaper.money(R.prop($po, 'shipping_cost'), $cur)])
      )
    }
    if (R.num(R.prop($po, 'tax')) > 0) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(['label', 'الضريبة'], ['value', DocumentPaper.money(R.prop($po, 'tax'), $cur)])
      )
    }
    $totals = R.put(
      $totals,
      [R.NEXT],
      R.m(
        ['label', 'الإجمالي'],
        ['value', DocumentPaper.money(R.prop($po, 'total'), $cur)],
        ['grand', true]
      )
    )
    return R.m(
      ['title', F.__('أمر شراء')],
      ['number', R.t((_t1 = R.prop($po, 'number'))) ? _t1 : F.__('مسودة')],
      ['status', R.s(R.prop($po, 'status'))],
      ['date', R.call(F.optional(R.prop($po, 'ordered_at')), 'format', ['Y-m-d'])],
      ['meta', $meta],
      ['branch', null],
      ['employee', null],
      [
        'parties',
        R.l(
          R.m(
            ['cap', 'المورّد'],
            [
              'lines',
              F.array_values(
                F.array_filter(
                  R.l(
                    R.t((_t2 = R.prop($po, 'supplier_name')))
                      ? _t2
                      : R.prop(F.optional(await R.prop($po, 'supplier')), 'name'),
                    R.prop(F.optional(await R.prop($po, 'supplier')), 'phone'),
                    R.prop(F.optional(await R.prop($po, 'supplier')), 'email')
                  )
                )
              ),
            ]
          )
        ),
      ],
      [
        'items',
        R.call(
          R.call(await R.prop($po, 'items'), 'map', [
            ($i: any): any =>
              R.m(
                ['name', R.prop($i, 'name')],
                [
                  'note',
                  DocumentPaper.packing(
                    R.prop($i, 'purchase_unit'),
                    R.prop($i, 'units_per_purchase_unit')
                  ),
                ],
                ['qty', DocumentPaper.qty(R.prop($i, 'quantity'))],
                ['unit', DocumentPaper.money(R.prop($i, 'cost'), $cur)],
                [
                  'total',
                  DocumentPaper.money(
                    R.num(R.prop($i, 'cost')) * R.num(R.prop($i, 'quantity')),
                    $cur
                  ),
                ]
              ),
          ]),
          'all',
          []
        ),
      ],
      ['totals', R.cp($totals)],
      ['notes', R.s((await R.prop($po, 'notes')) ?? '')]
    )
  }

  static async forQuotation($quotation: any): Promise<any> {
    let $cur: any, $customer: any, $totals: any, _t1: any, _t2: any
    $cur = await DocumentPaper.currency(R.prop($quotation, 'business_id'), $quotation)
    $customer = await R.prop($quotation, 'customer')
    $totals = R.l(
      R.m(
        ['label', 'المجموع الفرعي'],
        ['value', DocumentPaper.money(R.prop($quotation, 'subtotal'), $cur)]
      )
    )
    if (R.num(R.prop($quotation, 'discount_total')) > 0) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(
          ['label', 'الخصم'],
          ['value', '− ' + R.s(DocumentPaper.money(R.prop($quotation, 'discount_total'), $cur))]
        )
      )
    }
    if (R.num(R.prop($quotation, 'tax_total')) > 0) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(
          ['label', 'ضريبة القيمة المضافة'],
          ['value', DocumentPaper.money(R.prop($quotation, 'tax_total'), $cur)]
        )
      )
    }
    $totals = R.put(
      $totals,
      [R.NEXT],
      R.m(
        ['label', 'الإجمالي'],
        ['value', DocumentPaper.money(R.prop($quotation, 'total'), $cur)],
        ['grand', true]
      )
    )
    return R.m(
      ['title', F.__('عرض سعر')],
      ['number', R.s(R.prop($quotation, 'number'))],
      ['status', ''],
      ['date', R.call(F.optional(R.prop($quotation, 'issued_at')), 'format', ['Y-m-d'])],
      ['branch', null],
      ['employee', null],
      [
        'meta',
        F.array_values(
          F.array_filter(
            R.l(
              R.m(
                ['label', 'تاريخ العرض'],
                [
                  'value',
                  R.s(R.call(F.optional(R.prop($quotation, 'issued_at')), 'format', ['Y-m-d'])),
                ]
              ),
              R.m(
                ['label', 'صالح حتى'],
                [
                  'value',
                  R.s(R.call(F.optional(R.prop($quotation, 'valid_until')), 'format', ['Y-m-d'])),
                ]
              ),
              R.m(
                ['label', 'المشروع'],
                [
                  'value',
                  R.s(R.prop(F.optional(await R.prop($quotation, 'project')), 'name') ?? ''),
                ]
              ),
              R.m(['label', 'الموضوع'], ['value', R.s(R.prop($quotation, 'subject') ?? '')])
            ),
            ($r: any): any => F.filled(R.at($r, 'value'))
          )
        ),
      ],
      [
        'parties',
        R.l(
          R.m(
            ['cap', 'مقدَّم إلى'],
            [
              'lines',
              F.array_values(
                F.array_filter(
                  R.l(
                    R.t((_t1 = R.prop($quotation, 'customer_name')))
                      ? _t1
                      : R.prop(F.optional($customer), 'name'),
                    F.filled(R.prop($quotation, 'attention_to'))
                      ? R.s(F.__('عناية')) + ': ' + R.s(R.prop($quotation, 'attention_to'))
                      : null,
                    F.filled(R.prop(F.optional($customer), 'tax_number'))
                      ? R.s(F.__('الرقم الضريبي')) + ': ' + R.s(R.prop($customer, 'tax_number'))
                      : null,
                    R.t((_t2 = R.prop(F.optional($customer), 'billing_address')))
                      ? _t2
                      : R.prop(F.optional($customer), 'address')
                  )
                )
              ),
            ]
          )
        ),
      ],
      [
        'items',
        R.call(
          R.call(
            R.call(await R.prop($quotation, 'items'), 'map', [
              ($i: any): any =>
                R.m(
                  ['name', R.s(R.prop($i, 'description'))],
                  [
                    'note',
                    F.filled(R.prop($i, 'unit'))
                      ? R.s(F.__('الوحدة')) + ': ' + R.s(R.prop($i, 'unit'))
                      : '',
                  ],
                  ['qty', DocumentPaper.qty(R.prop($i, 'quantity'))],
                  ['unit', DocumentPaper.money(R.prop($i, 'unit_price'), $cur)],
                  ['total', DocumentPaper.money(R.prop($i, 'line_total'), $cur)]
                ),
            ]),
            'values',
            []
          ),
          'all',
          []
        ),
      ],
      ['totals', R.cp($totals)],
      ['notes', R.s((await R.prop($quotation, 'notes')) ?? '')],
      ['terms', R.s(R.prop($quotation, 'terms') ?? '')]
    )
  }

  static async forSale($order: any, $extra: any = R.l()): Promise<any> {
    let $notesOn: any,
      $cur: any,
      $pay: any,
      $vatBase: any,
      $vatRate: any,
      $totals: any,
      $loyalty: any,
      _t1: any,
      _t2: any,
      _t3: any,
      _t4: any,
      _t5: any,
      _t6: any,
      _t7: any,
      _t8: any
    $notesOn = await NotesAndEdits.on(R.int(R.prop($order, 'business_id')))
    $cur = await DocumentPaper.currency(R.prop($order, 'business_id'), $order)
    $pay = await DocumentPaper.payment($order)
    $vatBase = R.num(R.prop($order, 'subtotal')) - R.num(R.prop($order, 'discount'))
    $vatRate =
      R.cmp($vatBase, 0) > 0
        ? F.round(R.div(R.num(R.prop($order, 'tax')), R.num($vatBase)) * 100, 2)
        : 0
    $totals = R.l(
      R.m(
        ['label', 'المجموع الفرعي'],
        ['value', DocumentPaper.money(R.prop($order, 'subtotal'), $cur)]
      )
    )
    $loyalty = R.call($order, 'loyaltyDiscount', [])
    if (F.round(R.num(R.prop($order, 'discount')) - R.num($loyalty), 3) > 0) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(
          ['label', 'الخصم'],
          [
            'value',
            '− ' +
              R.s(DocumentPaper.money(R.num(R.prop($order, 'discount')) - R.num($loyalty), $cur)),
          ]
        )
      )
    }
    if (R.cmp($loyalty, 0) > 0) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(
          ['label', 'خصم نقاط الولاء'],
          ['value', '− ' + R.s(DocumentPaper.money($loyalty, $cur))],
          ['hint', R.s(R.int(R.prop($order, 'redeemed_points'))) + ' ' + R.s(F.__('نقطة'))]
        )
      )
    }
    if (R.num(R.prop($order, 'tax')) > 0) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(
          ['label', 'ضريبة القيمة المضافة'],
          [
            'hint',
            R.cmp($vatRate, 0) > 0
              ? '(' + F.rtrim(F.rtrim(F.number_format($vatRate, 2, '.', ''), '0'), '.') + '%)'
              : null,
          ],
          ['value', DocumentPaper.money(R.prop($order, 'tax'), $cur)]
        )
      )
    }
    if (R.num(R.prop($order, 'delivery_fee')) > 0) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(
          ['label', 'رسوم التوصيل'],
          ['value', DocumentPaper.money(R.prop($order, 'delivery_fee'), $cur)]
        )
      )
    }
    $totals = R.put(
      $totals,
      [R.NEXT],
      R.m(
        ['label', 'الإجمالي'],
        ['value', DocumentPaper.money(R.prop($order, 'total'), $cur)],
        ['grand', true]
      )
    )
    if (R.t(R.at($pay, 'partial'))) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(['label', 'المسدَّد'], ['value', DocumentPaper.money(R.at($pay, 'paid'), $cur)])
      )
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(
          ['label', 'الباقي'],
          ['value', DocumentPaper.money(R.at($pay, 'outstanding'), $cur)],
          ['due', true]
        )
      )
    }
    return R.m(
      ['title', R.at($extra, 'title') ?? F.__('فاتورة')],
      ['number', R.prop($order, 'number')],
      [
        'status',
        F.in_array(R.s(R.prop($order, 'status')), R.l('مكتمل', ''), true)
          ? ''
          : R.s(R.prop($order, 'status')),
      ],
      ['date', R.call(F.optional(R.prop($order, 'ordered_at')), 'format', ['Y-m-d H:i'])],
      ['branch', await R.prop($order, 'branch')],
      ['employee', R.prop($order, 'employee_name')],
      [
        'meta',
        F.array_values(
          F.array_filter(
            R.l(
              R.m(
                ['label', 'وسيلة الدفع'],
                ['value', F.__(R.s(R.t((_t1 = R.prop($order, 'payment_method'))) ? _t1 : 'نقدي'))]
              ),
              R.m(['label', 'شروط الدفع'], ['value', R.at($pay, 'terms')]),
              R.m(['label', 'تاريخ الاستحقاق'], ['value', R.at($pay, 'due_at')]),
              R.m(
                ['label', 'نوع التسليم'],
                [
                  'value',
                  ((_t2 = R.s(R.prop($order, 'fulfillment_type'))),
                  R.same(_t2, FlowerOrder.DELIVERY)
                    ? F.__('توصيل')
                    : R.same(_t2, FlowerOrder.PICKUP)
                      ? F.__('استلام من المحل')
                      : ''),
                ]
              ),
              R.m(
                ['label', 'موعد التسليم'],
                [
                  'value',
                  R.t(
                    (_t3 = R.call(F.optional(R.prop($order, 'scheduled_for')), 'format', [
                      'Y-m-d H:i',
                    ]))
                  )
                    ? _t3
                    : '',
                ]
              ),
              R.m(['label', 'المناسبة'], ['value', R.s(GiftOrders.occasionLabel($order) ?? '')])
            ),
            ($r: any): any => F.filled(R.at($r, 'value'))
          )
        ),
      ],
      [
        'parties',
        F.array_values(
          F.array_filter(
            R.l(
              R.m(
                ['cap', 'العميل'],
                [
                  'lines',
                  F.array_values(
                    F.array_filter(
                      R.l(
                        R.t((_t4 = R.prop($order, 'customer_name'))) ? _t4 : F.__('عميل نقدي'),
                        await DocumentPaper.customerPhone($order),
                        F.filled(R.at($extra, 'customerTax') ?? null)
                          ? R.s(F.__('الرقم الضريبي')) + ': ' + R.s(R.at($extra, 'customerTax'))
                          : null
                      )
                    )
                  ),
                ]
              ),
              R.m(
                ['cap', 'المستلِم'],
                [
                  'lines',
                  F.array_values(
                    F.array_filter(
                      R.l(
                        R.t((_t5 = R.prop($order, 'recipient_name'))) ? _t5 : null,
                        R.t((_t6 = R.prop($order, 'delivery_address'))) ? _t6 : null
                      )
                    )
                  ),
                ]
              )
            ),
            ($p: any): any => F.count(F.array_filter(R.at($p, 'lines'))) > 0
          )
        ),
      ],
      [
        'items',
        R.call(
          await R.call(await DocumentPaper.items($order), 'map', [
            async ($i: any) => {
              let _t1c1: any
              return R.m(
                ['name', R.prop($i, 'name')],
                ['note', await GiftCardProduct.paperNote($i, $order)],
                ['note_cap', R.t($notesOn) ? 'ملاحظة المنتج' : null],
                [
                  'custom',
                  R.t(R.call($i, 'isCustom', []))
                    ? CustomArrangement.paperLines(R.prop($i, 'custom_details'))
                    : R.l(),
                ],
                ['qty', DocumentPaper.qty(R.prop($i, 'quantity'))],
                ['unit', DocumentPaper.money(R.prop($i, 'price'), $cur)],
                [
                  'total',
                  DocumentPaper.money(
                    R.t((_t1c1 = R.prop($i, 'total')))
                      ? _t1c1
                      : R.num(R.prop($i, 'price')) * R.num(R.prop($i, 'quantity')),
                    $cur
                  ),
                ],
                ['addons', await DocumentPaper.addons($i, $cur)]
              )
            },
          ]),
          'all',
          []
        ),
      ],
      ['totals', R.cp($totals)],
      ['notes', R.s(R.t((_t7 = await R.prop($order, 'notes'))) ? _t7 : '')],
      [
        'order_notes',
        R.t($notesOn) ? R.s(R.t((_t8 = await R.prop($order, 'notes'))) ? _t8 : '') : '',
      ]
    )
  }

  static async forSupplierInvoice($invoice: any): Promise<any> {
    let $cur: any, $outstanding: any, $totals: any, _t1: any, _t2: any
    $cur = await DocumentPaper.currency(R.prop($invoice, 'business_id'), $invoice)
    $outstanding = await R.call($invoice, 'outstanding', [])
    $totals = R.l(
      R.m(
        ['label', 'المجموع الفرعي'],
        ['value', DocumentPaper.money(R.prop($invoice, 'subtotal'), $cur)]
      )
    )
    if (R.num(R.prop($invoice, 'tax')) > 0) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(['label', 'الضريبة'], ['value', DocumentPaper.money(R.prop($invoice, 'tax'), $cur)])
      )
    }
    $totals = R.put(
      $totals,
      [R.NEXT],
      R.m(
        ['label', 'الإجمالي'],
        ['value', DocumentPaper.money(R.prop($invoice, 'total'), $cur)],
        ['grand', true]
      )
    )
    if (R.num(R.prop($invoice, 'paid')) > 0 || R.cmp($outstanding, 0) > 0) {
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(['label', 'المسدَّد'], ['value', DocumentPaper.money(R.prop($invoice, 'paid'), $cur)])
      )
      $totals = R.put(
        $totals,
        [R.NEXT],
        R.m(
          ['label', 'الباقي'],
          ['value', DocumentPaper.money($outstanding, $cur)],
          ['due', R.cmp($outstanding, 0) > 0]
        )
      )
    }
    return R.m(
      ['title', F.__('فاتورة مورّد')],
      ['number', R.s(R.prop($invoice, 'supplier_ref'))],
      ['status', R.s(R.t((_t1 = R.prop($invoice, 'approval_status'))) ? _t1 : '')],
      ['date', R.call(F.optional(R.prop($invoice, 'issued_at')), 'format', ['Y-m-d'])],
      ['branch', null],
      ['employee', null],
      [
        'meta',
        F.array_values(
          F.array_filter(
            R.l(
              R.m(
                ['label', 'تاريخ الإصدار'],
                ['value', R.call(F.optional(R.prop($invoice, 'issued_at')), 'format', ['Y-m-d'])]
              ),
              R.m(
                ['label', 'تاريخ الاستحقاق'],
                ['value', R.call(F.optional(R.prop($invoice, 'due_at')), 'format', ['Y-m-d'])]
              ),
              R.m(
                ['label', 'أمر الشراء'],
                [
                  'value',
                  R.s(R.prop(F.optional(await R.prop($invoice, 'purchaseOrder')), 'number') ?? ''),
                ]
              ),
              R.m(
                ['label', 'حالة السداد'],
                ['value', R.s(R.t((_t2 = R.prop($invoice, 'status'))) ? _t2 : '')]
              )
            ),
            ($r: any): any => F.filled(R.at($r, 'value'))
          )
        ),
      ],
      [
        'parties',
        R.l(
          R.m(
            ['cap', 'المورّد'],
            [
              'lines',
              F.array_values(
                F.array_filter(
                  R.l(
                    R.prop(F.optional(await R.prop($invoice, 'supplier')), 'name'),
                    R.prop(F.optional(await R.prop($invoice, 'supplier')), 'phone'),
                    R.prop(F.optional(await R.prop($invoice, 'supplier')), 'email')
                  )
                )
              ),
            ]
          )
        ),
      ],
      ['items', R.l()],
      ['totals', R.cp($totals)],
      ['notes', R.s((await R.prop($invoice, 'notes')) ?? '')]
    )
  }

  static async items($order: any): Promise<any> {
    let $items: any
    $items = await R.prop($order, 'items')
    if (
      R.t(R.prop($order, 'exists')) &&
      R.isA($items, 'Illuminate\\Database\\Eloquent\\Collection')
    ) {
      await R.call($items, 'loadMissing', ['addons'])
    }
    return $items
  }

  static money($value: any, $cur: any): any {
    return Money.format(R.num($value), $cur)
  }

  static noteChange($line: any, $cur: any): any {
    let $parts: any, $change: any
    $parts = R.l()
    $change = R.at($line, 'change') ?? 'changed'
    if ($change === 'added') {
      $parts = R.put($parts, [R.NEXT], R.cp(F.__('بند مضاف')))
    } else if ($change === 'removed') {
      $parts = R.put($parts, [R.NEXT], R.cp(F.__('بند محذوف')))
    }
    if (
      (R.at($line, 'quantity_before') ?? null) != null &&
      (R.at($line, 'quantity_after') ?? null) != null &&
      F.abs(R.num(R.at($line, 'quantity_before')) - R.num(R.at($line, 'quantity_after'))) >= 0.0005
    ) {
      $parts = R.put(
        $parts,
        [R.NEXT],
        R.cp(
          F.__(
            ':what من :before إلى :after',
            R.m(
              ['what', F.__('الكمية')],
              ['before', DocumentPaper.qty(R.at($line, 'quantity_before'))],
              ['after', DocumentPaper.qty(R.at($line, 'quantity_after'))]
            )
          )
        )
      )
    }
    if (
      (R.at($line, 'unit_price_before') ?? null) != null &&
      (R.at($line, 'unit_price_after') ?? null) != null &&
      F.abs(R.num(R.at($line, 'unit_price_before')) - R.num(R.at($line, 'unit_price_after'))) >=
        0.0005
    ) {
      $parts = R.put(
        $parts,
        [R.NEXT],
        R.cp(
          F.__(
            ':what من :before إلى :after',
            R.m(
              ['what', F.__('السعر')],
              ['before', DocumentPaper.money(R.at($line, 'unit_price_before'), $cur)],
              ['after', DocumentPaper.money(R.at($line, 'unit_price_after'), $cur)]
            )
          )
        )
      )
    }
    if (
      (R.at($line, 'discount_before') ?? null) != null &&
      (R.at($line, 'discount_after') ?? null) != null &&
      F.abs(R.num(R.at($line, 'discount_before')) - R.num(R.at($line, 'discount_after'))) >= 0.0005
    ) {
      $parts = R.put(
        $parts,
        [R.NEXT],
        R.cp(
          F.__(
            ':what من :before إلى :after',
            R.m(
              ['what', F.__('الخصم')],
              ['before', DocumentPaper.money(R.at($line, 'discount_before'), $cur)],
              ['after', DocumentPaper.money(R.at($line, 'discount_after'), $cur)]
            )
          )
        )
      )
    }
    $parts = R.put(
      $parts,
      [R.NEXT],
      R.s(F.__('الضريبة')) +
        ' ' +
        F.rtrim(
          F.rtrim(F.number_format(R.num(R.at($line, 'tax_rate') ?? 0), 3, '.', ''), '0'),
          '.'
        ) +
        '%: ' +
        R.s(DocumentPaper.money(R.num(R.at($line, 'tax') ?? 0), $cur))
    )
    return F.implode(' · ', R.cp($parts))
  }

  static async orderKind($note: any): Promise<any> {
    let $orderId: any, $number: any
    $orderId = R.same(R.prop($note, 'source'), CustomerInvoices.NOTE_ORDER_CANCELLED)
      ? R.prop($note, 'order_id')
      : await R.call(
          R.call(DB.table('customer_credit_note_orders'), 'where', [
            'customer_credit_note_id',
            R.prop($note, 'id'),
          ]),
          'value',
          ['order_id']
        )
    if (!R.t($orderId)) {
      return ''
    }
    $number = R.s(
      await R.call(
        R.call(Order.query().where('business_id', R.prop($note, 'business_id')), 'whereKey', [
          $orderId,
        ]),
        'value',
        ['number']
      )
    )
    if ($number === '') {
      return ''
    }
    return R.same(R.prop($note, 'source'), CustomerInvoices.NOTE_ORDER_CANCELLED)
      ? F.__('إلغاء الطلب :order', R.m(['order', $number]))
      : R.same(R.prop($note, 'basis'), CustomerCreditNote.DISCOUNT)
        ? F.__('خصم على بنود الطلب :order', R.m(['order', $number]))
        : R.same(R.prop($note, 'basis'), CustomerCreditNote.ERROR)
          ? F.__('تصحيح على بنود الطلب :order', R.m(['order', $number]))
          : F.__('إرجاع من الطلب :order', R.m(['order', $number]))
  }

  static packing($unit: any, $per: any): any {
    if ($unit != null) $unit = R.s($unit)
    $unit = F.trim(R.s($unit))
    $per = R.num($per)
    if ($unit === '') {
      return ''
    }
    return R.cmp($per, 1) > 0 ? R.s($unit) + ' × ' + R.s(DocumentPaper.qty($per)) : $unit
  }

  static async payment($order: any): Promise<any> {
    let $invoice: any, $paid: any, $outstanding: any, _t1: any
    $invoice = !R.t(R.prop($order, 'exists'))
      ? null
      : R.t(R.call($order, 'relationLoaded', ['customerInvoices']))
        ? R.call(await R.prop($order, 'customerInvoices'), 'firstWhere', [
            'status',
            '!=',
            CustomerInvoice.CANCELLED,
          ])
        : await R.call(
            R.call(R.call($order, 'customerInvoices', []), 'where', [
              'status',
              '!=',
              CustomerInvoice.CANCELLED,
            ]),
            'first',
            []
          )
    if ($invoice == null) {
      return R.m(
        ['paid', R.num(R.prop($order, 'total'))],
        ['outstanding', 0],
        ['partial', false],
        ['terms', ''],
        ['due_at', '']
      )
    }
    $paid = await R.call($invoice, 'paidTotal', [])
    $outstanding = await R.call($invoice, 'outstanding', [])
    return R.m(
      ['paid', $paid],
      ['outstanding', $outstanding],
      [
        'partial',
        R.cmp($outstanding, 0) > 0 ||
          (R.cmp($paid, 0) > 0 && R.cmp($paid, R.num(R.prop($invoice, 'total'))) < 0),
      ],
      ['terms', DocumentPaper.terms(R.prop($invoice, 'payment_terms_days'))],
      [
        'due_at',
        R.t((_t1 = R.call(F.optional(R.prop($invoice, 'due_at')), 'format', ['Y-m-d']))) ? _t1 : '',
      ]
    )
  }

  static qty($value: any): any {
    let $n: any
    $n = R.num($value)
    return R.eq($n, R.int($n))
      ? R.s(R.int($n))
      : F.rtrim(F.rtrim(F.number_format($n, 3, '.', ''), '0'), '.')
  }

  static async sample($businessId: any, $type: any): Promise<any> {
    let $cur: any,
      $names: any,
      $items: any,
      $total: any,
      $i: any,
      $name: any,
      $qty: any,
      $price: any,
      $titles: any,
      _t1: any,
      $parties: any,
      $stamps: any,
      $day: any,
      _t2: any,
      $meta: any,
      $tax: any,
      $totals: any
    $businessId = R.int($businessId)
    $type = R.s($type)
    $cur = await DocumentPaper.currency($businessId)
    $names = R.call(
      await R.call(
        R.call(
          R.call(
            R.call(Product.query().where('business_id', $businessId), 'where', ['active', true]),
            'orderBy',
            ['id']
          ),
          'limit',
          [3]
        ),
        'pluck',
        ['name']
      ),
      'all',
      []
    )
    if (R.same($names, R.l())) {
      $names = R.l(F.__('باقة ورد'), F.__('صندوق هدايا'), F.__('بطاقة معايدة'))
    }
    $items = R.l()
    $total = 0
    L1: for (const [k1, v1] of R.each(F.array_values($names))) {
      $i = k1
      $name = v1
      $qty = R.add($i, 1)
      $price = 4.5 * R.num(R.add($i, 1))
      $total = R.add($total, R.num($price) * R.num($qty))
      $items = R.put(
        $items,
        [R.NEXT],
        R.m(
          ['name', $name],
          ['qty', DocumentPaper.qty($qty)],
          ['unit', DocumentPaper.money($price, $cur)],
          ['total', DocumentPaper.money(R.num($price) * R.num($qty), $cur)]
        )
      )
    }
    $titles = R.m(
      ['delivery', 'سند تسليم'],
      ['purchase', 'أمر شراء'],
      ['grn', 'سند استلام بضاعة'],
      ['supplier_invoice', 'فاتورة مورّد'],
      ['credit_note', 'إشعار دائن'],
      ['customer_receipt', 'سند قبض'],
      ['quotation', 'عرض سعر']
    )
    $parties =
      ((_t1 = $type),
      _t1 === 'purchase' || _t1 === 'grn' || _t1 === 'supplier_invoice'
        ? R.l(R.m(['cap', 'المورّد'], ['lines', R.l(F.__('مورّد الورود'), '91234567')]))
        : _t1 === 'credit_note'
          ? R.l(R.m(['cap', 'العميل'], ['lines', R.l(F.__('زبون تجريبي'), F.__('مسقط — الخوير'))]))
          : _t1 === 'quotation'
            ? R.l(
                R.m(['cap', 'مقدَّم إلى'], ['lines', R.l(F.__('زبون تجريبي'), F.__('مسقط — الخوير'))])
              )
            : _t1 === 'customer_receipt'
              ? R.l(R.m(['cap', 'الدافع'], ['lines', R.l(F.__('زبون تجريبي'), '91234567')]))
              : R.l(
                  R.m(
                    ['cap', 'المستلِم'],
                    ['lines', R.l(F.__('زبون تجريبي'), '91234567', F.__('مسقط — الخوير'))]
                  )
                ))
    $stamps = R.m(['purchase', 'مُرسل'], ['grn', 'معتمد'], ['supplier_invoice', 'معتمد'])
    if (F.in_array($type, R.l('supplier_invoice', 'credit_note'), true)) {
      $items = R.l()
    }
    if ($type === 'customer_receipt') {
      $items = R.l(
        R.m(
          ['name', R.s(F.__('فاتورة')) + ' INV-000101'],
          ['qty', '1'],
          ['unit', DocumentPaper.money(R.cp($total), $cur)],
          ['total', DocumentPaper.money(R.cp($total), $cur)]
        )
      )
    }
    $day = ($plus: any): any => {
      $plus = R.int($plus)
      return R.call(R.call(F.now(), 'addDays', [$plus]), 'format', ['Y-m-d'])
    }
    $meta =
      ((_t2 = $type),
      _t2 === 'purchase'
        ? R.l(
            R.m(['label', 'تاريخ الاستلام المتوقع'], ['value', $day(7)]),
            R.m(['label', 'شروط الدفع'], ['value', DocumentPaper.terms(30)]),
            R.m(['label', 'الحالة'], ['value', F.__('مُرسل')])
          )
        : _t2 === 'grn'
          ? R.l(R.m(['label', 'أمر الشراء'], ['value', 'PU-000123']))
          : _t2 === 'supplier_invoice'
            ? R.l(
                R.m(['label', 'تاريخ الإصدار'], ['value', $day(0)]),
                R.m(['label', 'تاريخ الاستحقاق'], ['value', $day(30)]),
                R.m(['label', 'أمر الشراء'], ['value', 'PU-000123']),
                R.m(['label', 'حالة السداد'], ['value', F.__('غير مدفوع')])
              )
            : _t2 === 'credit_note'
              ? R.l(
                  R.m(['label', 'الفاتورة الأصلية'], ['value', 'INV-000101']),
                  R.m(['label', 'تاريخ الإشعار'], ['value', $day(0)])
                )
              : _t2 === 'quotation'
                ? R.l(
                    R.m(['label', 'تاريخ العرض'], ['value', $day(0)]),
                    R.m(['label', 'صالح حتى'], ['value', $day(15)])
                  )
                : _t2 === 'customer_receipt'
                  ? R.l(
                      R.m(['label', 'تاريخ القبض'], ['value', $day(0)]),
                      R.m(['label', 'وسيلة الدفع'], ['value', F.__('تحويل بنكي')])
                    )
                  : R.l(R.m(['label', 'وسيلة الدفع'], ['value', F.__('نقدي')])))
    $tax = F.round(R.num($total) * 0.05, 3)
    $totals =
      $type === 'customer_receipt'
        ? R.l(
            R.m(
              ['label', 'المبلغ المستلم'],
              ['value', DocumentPaper.money(R.cp($total), $cur)],
              ['grand', true]
            )
          )
        : $type === 'credit_note'
          ? R.l(
              R.m(['label', 'المجموع الفرعي'], ['value', DocumentPaper.money(R.cp($total), $cur)]),
              R.m(
                ['label', 'ضريبة القيمة المضافة'],
                ['hint', '(5%)'],
                ['value', DocumentPaper.money($tax, $cur)]
              ),
              R.m(
                ['label', 'إجمالي الإشعار'],
                ['value', DocumentPaper.money(R.add($total, $tax), $cur)],
                ['grand', true]
              )
            )
          : $type === 'supplier_invoice'
            ? R.l(
                R.m(
                  ['label', 'المجموع الفرعي'],
                  ['value', DocumentPaper.money(R.cp($total), $cur)]
                ),
                R.m(['label', 'الضريبة'], ['value', DocumentPaper.money($tax, $cur)]),
                R.m(
                  ['label', 'الإجمالي'],
                  ['value', DocumentPaper.money(R.add($total, $tax), $cur)],
                  ['grand', true]
                ),
                R.m(['label', 'المسدَّد'], ['value', DocumentPaper.money(0, $cur)]),
                R.m(
                  ['label', 'الباقي'],
                  ['value', DocumentPaper.money(R.add($total, $tax), $cur)],
                  ['due', true]
                )
              )
            : R.l(
                R.m(
                  ['label', 'المجموع الفرعي'],
                  ['value', DocumentPaper.money(R.cp($total), $cur)]
                ),
                R.m(
                  ['label', 'ضريبة القيمة المضافة'],
                  ['hint', '(5%)'],
                  ['value', DocumentPaper.money($tax, $cur)]
                ),
                R.m(
                  ['label', 'الإجمالي'],
                  ['value', DocumentPaper.money(R.add($total, $tax), $cur)],
                  ['grand', true]
                )
              )
    return R.m(
      ['title', F.__(R.at($titles, $type) ?? 'مستند')],
      ['number', R.s(F.strtoupper(F.substr($type, 0, 2))) + '-000123'],
      ['status', F.__(R.at($stamps, $type) ?? '')],
      ['date', R.call(F.now(), 'format', ['Y-m-d H:i'])],
      ['branch', F.__('الفرع الرئيسي')],
      ['employee', F.__('موظف المبيعات')],
      ['meta', $meta],
      ['parties', $parties],
      ['items', R.cp($items)],
      ['totals', $totals],
      ['notes', F.__('ملاحظة تجريبية تظهر هنا إن كانت على المستند.')]
    )
  }

  static terms($days: any): any {
    if ($days == null || $days === '') {
      return ''
    }
    return R.int($days) === 0 ? F.__('مستحق فورًا') : F.__('صافي :n يومًا', R.m(['n', R.int($days)]))
  }
}
R.register(DocumentPaper)
