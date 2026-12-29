// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { InvoiceLineDetails } from './InvoiceLineDetails.js'
import { FlowerOrder } from './FlowerOrder.js'
import { GiftOrders } from './GiftOrders.js'
import { DocumentPaper } from './DocumentPaper.js'
import { GiftCardProduct } from './GiftCardProduct.js'
import { ProductName } from './ProductName.js'
import { PdfController } from './PdfController.js'
import { DocumentRenderer } from './DocumentRenderer.js'
import { CustomArrangement } from './CustomArrangement.js'
import { Activity } from './Activity.js'
import { PrepChecklist } from './PrepChecklist.js'
import { R, F } from '../../render/runtime.js'
import { Pdf } from '../../../pdf/native/pdf.js'

export class PrepSheet {
  static fqcn = 'App\\Support\\PrepSheet'

  static async forInvoiceTask($prep: any, $invoice: any): Promise<any> {
    let $none: any
    await R.call($invoice, 'loadMissing', [R.l('items', 'customer')])
    $none = ($key: any): any => {
      $key = R.s($key)
      return null
    }
    return R.m(
      ['number_label', F.__('رقم الفاتورة')],
      ['number', R.s(R.prop($invoice, 'number'))],
      ['source', F.__('فاتورة عميل')],
      ['printed_at', R.call(F.now(), 'format', ['Y-m-d H:i'])],
      ['scheduled_for', R.call(R.prop($prep, 'scheduled_for'), 'format', ['Y-m-d H:i'], true)],
      ['fulfilment', PrepSheet.fulfilment(R.prop($prep, 'fulfillment_type'))],
      ['branch', R.prop(await R.prop($prep, 'branch'), 'name')],
      [
        'customer',
        R.m(
          ['name', R.prop($invoice, 'customer_name')],
          ['phone', R.prop(await R.prop($invoice, 'customer'), 'phone')]
        ),
      ],
      [
        'recipient',
        R.m(
          ['name', R.prop($prep, 'recipient_name')],
          ['phone', R.prop($prep, 'recipient_phone')],
          ['address', R.prop($prep, 'delivery_address')]
        ),
      ],
      ['items', await InvoiceLineDetails.prepLines($invoice)],
      ['tasks', await PrepSheet.tasks($none)],
      ['saved_checks', false],
      [
        'notes',
        PrepSheet.notes(
          await R.prop($invoice, 'notes'),
          R.prop($prep, 'delivery_notes'),
          R.prop($prep, 'internal_notes')
        ),
      ],
      [
        'gift',
        PrepSheet.gift(
          R.t(R.prop($prep, 'is_gift')) || F.filled(R.prop($prep, 'card_message')),
          R.prop($prep, 'occasion_type') === 'other' && F.filled(R.prop($prep, 'occasion_text'))
            ? R.s(F.__('أخرى')) + ': ' + R.s(R.prop($prep, 'occasion_text'))
            : FlowerOrder.occasionLabel(R.prop($prep, 'occasion_type')),
          R.prop($prep, 'card_message'),
          R.prop($prep, 'sender_name'),
          R.t(R.prop($prep, 'hide_sender'))
        ),
      ]
    )
  }

  static async forOrder($order: any, $checks: any): Promise<any> {
    let $locale: any, $mark: any, _t1: any
    $locale = R.call(F.app(), 'getLocale', [])
    await R.call($order, 'loadMissing', [
      R.l('items.addons', 'items.components', 'items.product', 'customer'),
    ])
    $mark = ($key: any): any => {
      $key = R.s($key)
      return R.at($checks, $key) ?? null
    }
    return R.m(
      ['number_label', F.__('رقم الطلب')],
      ['number', R.s(R.prop($order, 'number'))],
      ['source', null],
      ['printed_at', R.call(F.now(), 'format', ['Y-m-d H:i'])],
      ['scheduled_for', R.call(R.prop($order, 'scheduled_for'), 'format', ['Y-m-d H:i'], true)],
      ['fulfilment', PrepSheet.fulfilment(R.prop($order, 'fulfillment_type'))],
      [
        'branch',
        F.filled(await R.prop($order, 'branch'))
          ? F.trim(R.s(await R.prop($order, 'branch')))
          : null,
      ],
      [
        'customer',
        R.m(
          ['name', R.prop($order, 'customer_name')],
          ['phone', R.prop(await R.prop($order, 'customer'), 'phone')]
        ),
      ],
      [
        'recipient',
        R.m(
          ['name', R.prop($order, 'recipient_name')],
          ['phone', R.prop($order, 'recipient_phone')],
          [
            'address',
            R.t((_t1 = R.prop($order, 'delivery_address')))
              ? _t1
              : GiftOrders.locationLabel($order),
          ]
        ),
      ],
      [
        'items',
        R.call(
          R.call(
            await R.call(await R.prop($order, 'items'), 'map', [
              async ($i: any) =>
                R.m(
                  ['key', 'item:' + R.s(R.prop($i, 'id'))],
                  ['name', R.s(R.prop($i, 'name'))],
                  [
                    'variant',
                    F.filled(R.prop($i, 'variant_name')) ? R.s(R.prop($i, 'variant_name')) : null,
                  ],
                  ['qty', DocumentPaper.qty(R.prop($i, 'quantity'))],
                  [
                    'note',
                    F.filled(await R.prop($i, 'note')) ? R.s(await R.prop($i, 'note')) : null,
                  ],
                  [
                    'note_label',
                    R.t(await GiftCardProduct.cardLine($i, $order))
                      ? F.__('رسالة الكرت')
                      : F.__('ملاحظة المنتج'),
                  ],
                  ['checked', $mark('item:' + R.s(R.prop($i, 'id')))],
                  [
                    'addons',
                    R.call(
                      R.call(
                        R.call(await R.prop($i, 'addons'), 'map', [
                          ($a: any): any =>
                            R.m(
                              ['key', 'addon:' + R.s(R.prop($a, 'id'))],
                              [
                                'name',
                                ProductName.display(
                                  R.prop($a, 'name'),
                                  R.prop($a, 'name_en'),
                                  $locale
                                ),
                              ],
                              ['qty', DocumentPaper.qty(R.prop($a, 'quantity'))],
                              ['checked', $mark('addon:' + R.s(R.prop($a, 'id')))]
                            ),
                        ]),
                        'values',
                        []
                      ),
                      'all',
                      []
                    ),
                  ],
                  [
                    'components',
                    R.call(
                      R.call(
                        R.call(await R.prop($i, 'components'), 'map', [
                          ($c: any): any =>
                            R.m(
                              ['name', R.s(R.prop($c, 'name'))],
                              ['qty', DocumentPaper.qty(R.prop($c, 'quantity'))]
                            ),
                        ]),
                        'values',
                        []
                      ),
                      'all',
                      []
                    ),
                  ],
                  [
                    'options',
                    R.t(R.call($i, 'isCustom', []))
                      ? PrepSheet.options(R.prop($i, 'custom_details'))
                      : R.l(),
                  ]
                ),
            ]),
            'values',
            []
          ),
          'all',
          []
        ),
      ],
      ['tasks', await PrepSheet.tasks($mark)],
      ['saved_checks', true],
      [
        'notes',
        PrepSheet.notes(
          await R.prop($order, 'notes'),
          R.prop($order, 'delivery_notes'),
          R.prop($order, 'internal_notes')
        ),
      ],
      [
        'gift',
        PrepSheet.gift(
          R.t(R.prop($order, 'is_gift')) || F.filled(R.prop($order, 'card_message')),
          GiftOrders.occasionLabel($order),
          R.prop($order, 'card_message'),
          R.prop($order, 'sender_name'),
          R.t(R.prop($order, 'hide_sender'))
        ),
      ]
    )
  }

  static fulfilment($type: any): any {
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

  static gift($isGift: any, $occasion: any, $message: any, $sender: any, $hidden: any): any {
    $isGift = R.t($isGift)
    if ($occasion != null) $occasion = R.s($occasion)
    if ($message != null) $message = R.s($message)
    if ($sender != null) $sender = R.s($sender)
    $hidden = R.t($hidden)
    if (!R.t($isGift) && F.blank($message)) {
      return null
    }
    return R.m(
      ['occasion', F.filled($occasion) ? R.s($occasion) : null],
      ['message', F.filled($message) ? R.s($message) : null],
      ['sender', F.filled($sender) ? R.s($sender) : null],
      ['hidden', $hidden]
    )
  }

  static async html($businessId: any, $sheet: any, $width: any = null): Promise<any> {
    $businessId = R.int($businessId)
    if ($width != null) $width = R.int($width)
    return await DocumentRenderer.prepSheetStrip(
      $businessId,
      $sheet,
      $width ?? (await PdfController.receiptWidth($businessId))
    )
  }

  static notes($order: any, $delivery: any, $internal: any): any {
    if ($order != null) $order = R.s($order)
    if ($delivery != null) $delivery = R.s($delivery)
    if ($internal != null) $internal = R.s($internal)
    return F.array_values(
      F.array_filter(
        R.l(
          R.m(['label', F.__('ملاحظات الطلب')], ['text', F.trim(R.s($order))]),
          R.m(['label', F.__('تعليمات التوصيل')], ['text', F.trim(R.s($delivery))]),
          R.m(['label', F.__('ملاحظات داخلية')], ['text', F.trim(R.s($internal))])
        ),
        ($n: any): any => R.at($n, 'text') !== ''
      )
    )
  }

  static options($details: any): any {
    return F.array_values(
      F.array_filter(
        F.array_map(
          ($f: any): any =>
            R.m(
              ['label', R.s(R.at($f, 'label'))],
              ['value', F.implode(' + ', R.at($f, 'values'))],
              ['internal', R.t(R.at($f, 'internal'))]
            ),
          R.at(CustomArrangement.view($details), 'fields')
        ),
        ($f: any): any => F.trim(R.at($f, 'value')) !== ''
      )
    )
  }

  static async pdf(
    $businessId: any,
    $sheet: any,
    $name: any,
    $subjectId: any = null,
    $subjectType: any = null
  ): Promise<any> {
    let $width: any
    $businessId = R.int($businessId)
    $name = R.s($name)
    if ($subjectId != null) $subjectId = R.int($subjectId)
    if ($subjectType != null) $subjectType = R.s($subjectType)
    $width = await PdfController.receiptWidth($businessId)
    await Activity.log(
      'report',
      'طبع ورقة تجهيز داخلية: ' + R.s(R.at($sheet, 'number')),
      F.array_filter(
        R.m(
          ['subject_id', $subjectId],
          ['subject_type', $subjectType],
          ['business_id', $businessId]
        )
      )
    )
    return await Pdf.strip(await PrepSheet.html($businessId, $sheet, $width), $name, $width)
  }

  static async tasks($mark: any): Promise<any> {
    return R.l(
      R.m(
        ['key', PrepChecklist.TASK_PACKAGING],
        ['label', F.__('التغليف')],
        ['checked', await R.fn($mark)(PrepChecklist.TASK_PACKAGING)]
      ),
      R.m(
        ['key', PrepChecklist.TASK_INSTRUCTIONS],
        ['label', F.__('مراجعة التعليمات والبطاقة')],
        ['checked', await R.fn($mark)(PrepChecklist.TASK_INSTRUCTIONS)]
      )
    )
  }
}
R.register(PrepSheet)
