// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { FlowerOrder } from './FlowerOrder.js'
import { DocumentPaper } from './DocumentPaper.js'
import { GiftOrders } from './GiftOrders.js'
import { DocumentRenderer } from './DocumentRenderer.js'
import { Digits } from './Digits.js'
import { SalesChannel } from './SalesChannel.js'
import { Activity } from './Activity.js'
import { CustomArrangement } from './CustomArrangement.js'
import { ItemAddons } from './ItemAddons.js'
import { GiftCardProduct } from './GiftCardProduct.js'
import { PdfController } from './PdfController.js'
import { Business } from './Business.js'
import { R, F } from '../../render/runtime.js'
import { Pdf } from '../../../pdf/native/pdf.js'

export class DeliveryPaper {
  static fqcn = 'App\\Support\\DeliveryPaper'
  static get THERMAL(): any {
    return R.once(this, 'THERMAL', () => 'thermal')
  }
  static get A4(): any {
    return R.once(this, 'A4', () => 'a4')
  }
  static get HIDDEN(): any {
    return R.once(this, 'HIDDEN', () => '***')
  }

  static anonymous($order: any): any {
    return R.t(R.prop($order, 'hide_sender'))
  }

  static async buyer($order: any): Promise<any> {
    let $customer: any, $names: any, $phones: any
    if (!R.t(DeliveryPaper.anonymous($order))) {
      return R.m(['names', R.l()], ['whole', R.l()], ['phones', R.l()])
    }
    $customer = await R.prop($order, 'customer')
    $names = R.call(
      R.call(
        R.call(
          R.call(
            F.collect(
              R.l(
                R.prop($order, 'sender_name'),
                R.prop($order, 'customer_name'),
                R.prop($order, 'customer_name_en'),
                R.prop($customer, 'name'),
                R.prop($customer, 'name_en')
              )
            ),
            'map',
            [($n: any): any => F.trim(R.s($n))]
          ),
          'filter',
          [
            ($n: any): any => {
              $n = R.s($n)
              return (
                $n !== '' &&
                !R.same($n, FlowerOrder.WALK_IN) &&
                !R.same($n, F.__(FlowerOrder.WALK_IN))
              )
            },
          ]
        ),
        'unique',
        []
      ),
      'values',
      []
    )
    $phones = R.call(
      R.call(
        R.call(
          R.call(
            R.call(F.collect(R.l(R.prop($customer, 'phone'))), 'map', [
              ($p: any): any => DeliveryPaper.phoneKey($p),
            ]),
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
    return R.m(
      [
        'names',
        R.call(
          R.call(
            R.call($names, 'filter', [
              ($n: any): any => {
                $n = R.s($n)
                return F.mb_strlen($n) >= 3
              },
            ]),
            'values',
            []
          ),
          'all',
          []
        ),
      ],
      [
        'whole',
        R.call(
          R.call(
            R.call(
              R.call($names, 'map', [
                ($n: any): any => {
                  $n = R.s($n)
                  return F.mb_strtolower($n)
                },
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
      ],
      ['phones', $phones]
    )
  }

  static async forRecipient($order: any): Promise<any> {
    let $buyer: any, _t1: any
    $buyer = await DeliveryPaper.buyer($order)
    return R.m(
      ['number', R.s(R.prop($order, 'number'))],
      ['ordered_at', R.call(R.prop($order, 'ordered_at'), 'format', ['Y-m-d H:i'], true)],
      ['scheduled_for', R.call(R.prop($order, 'scheduled_for'), 'format', ['Y-m-d H:i'], true)],
      [
        'fulfilment',
        ((_t1 = R.s(R.prop($order, 'fulfillment_type'))),
        R.same(_t1, FlowerOrder.DELIVERY)
          ? F.__('توصيل')
          : R.same(_t1, FlowerOrder.PICKUP)
            ? F.__('استلام من المحل')
            : null),
      ],
      [
        'branch',
        F.filled(await R.prop($order, 'branch'))
          ? F.trim(R.s(await R.prop($order, 'branch')))
          : null,
      ],
      [
        'pieces',
        DocumentPaper.qty(await R.call(await R.prop($order, 'items'), 'sum', ['quantity'])),
      ],
      ['recipient', await DeliveryPaper.recipient($order, $buyer)],
      ['items', await DeliveryPaper.stripItems($order, $buyer)],
      ['gift', await DeliveryPaper.gift($order, $buyer)]
    )
  }

  static async gift($order: any, $buyer: any = null): Promise<any> {
    let $card: any, $text: any, $gift: any
    if (!R.t(DeliveryPaper.isGift($order))) {
      return null
    }
    $buyer ??= await DeliveryPaper.buyer($order)
    $card = FlowerOrder.cardForRecipient($order)
    $text = ($v: any): any => (F.filled($v) ? F.trim(R.s($v)) : null)
    $gift = R.m(
      ['occasion', DeliveryPaper.scrub(GiftOrders.occasionLabel($order), $buyer)],
      ['message', $text(R.at($card, 'message'))],
      ['sender', $text(R.at($card, 'sender'))]
    )
    return R.same(F.array_filter($gift), R.l()) ? null : $gift
  }

  static async html($businessId: any, $order: any): Promise<any> {
    $businessId = R.int($businessId)
    return await DocumentRenderer.generic(
      $businessId,
      'delivery',
      await DocumentPaper.forDelivery($order),
      null,
      $order
    )
  }

  static isBuyerPhone($run: any, $keys: any): any {
    let $digits: any, $key: any
    $run = R.s($run)
    $digits = R.s(F.preg_replace('/\\D+/', '', R.s(Digits.western($run))))
    L1: for (const [, v1] of R.each($keys)) {
      $key = v1
      if (F.str_contains($digits, $key)) {
        return true
      }
    }
    return false
  }

  static isGift($order: any): any {
    return (
      R.t(R.prop($order, 'is_gift')) ||
      F.filled(R.prop($order, 'occasion_type')) ||
      F.filled(R.prop($order, 'card_message'))
    )
  }

  static async paperFor($order: any, $shopOn: any = null): Promise<any> {
    if ($shopOn != null) $shopOn = R.t($shopOn)
    if ($order == null || !R.same(R.prop($order, 'channel'), SalesChannel.WEBSITE)) {
      return DeliveryPaper.A4
    }
    return R.t($shopOn ?? (await DeliveryPaper.thermalOn(R.int(R.prop($order, 'business_id')))))
      ? DeliveryPaper.THERMAL
      : DeliveryPaper.A4
  }

  static async pdf($businessId: any, $order: any): Promise<any> {
    $businessId = R.int($businessId)
    F.abort_if(
      R.same(
        await DeliveryPaper.paperFor($order, await DeliveryPaper.thermalOn($businessId)),
        DeliveryPaper.THERMAL
      ),
      404
    )
    await Activity.log(
      'report',
      'طبع سند تسليم للطلب: ' + R.s(R.prop($order, 'number')),
      R.m(['subject_id', R.prop($order, 'id')])
    )
    return await DocumentRenderer.pdf(
      await DeliveryPaper.html($businessId, $order),
      'delivery-' + R.s(R.prop($order, 'number')),
      R.s(F.__('سند تسليم')) + ' ' + R.s(R.prop($order, 'number'))
    )
  }

  static phoneKey($phone: any): any {
    let $digits: any
    if ($phone != null) $phone = R.s($phone)
    $digits = R.s(F.preg_replace('/\\D+/', '', R.s(Digits.western(R.s($phone)))))
    return F.strlen($digits) >= 7 ? F.substr($digits, -8) : null
  }

  static async recipient($order: any, $buyer: any = null): Promise<any> {
    let $name: any, $phone: any, $customer: any
    $buyer ??= await DeliveryPaper.buyer($order)
    $name = F.trim(R.s(R.prop($order, 'recipient_name')))
    $phone = F.trim(R.s(R.prop($order, 'recipient_phone')))
    if (!R.t(DeliveryPaper.isGift($order)) && !R.t(DeliveryPaper.anonymous($order))) {
      if ($name === '') {
        $customer = F.trim(R.s(R.prop($order, 'customer_name')))
        $name =
          R.same($customer, FlowerOrder.WALK_IN) || R.same($customer, F.__(FlowerOrder.WALK_IN))
            ? ''
            : $customer
      }
      $phone =
        $phone !== ''
          ? $phone
          : F.trim(R.s(R.prop(await R.prop($order, 'customer'), 'phone') ?? ''))
    }
    if (R.t(DeliveryPaper.anonymous($order))) {
      $name = F.in_array(F.mb_strtolower($name), R.at($buyer, 'whole'), true)
        ? ''
        : R.s(DeliveryPaper.scrub($name, $buyer))
      $name =
        F.preg_match('/[\\p{L}\\p{N}]/u', F.str_replace(DeliveryPaper.HIDDEN, '', $name)) === 1
          ? $name
          : ''
      $phone =
        $phone !== '' && R.t(DeliveryPaper.isBuyerPhone($phone, R.at($buyer, 'phones')))
          ? ''
          : $phone
    }
    return R.m(
      ['name', $name !== '' ? $name : null],
      ['phone', $phone !== '' ? $phone : null],
      ['address', DeliveryPaper.scrub(R.prop($order, 'delivery_address'), $buyer)],
      ['notes', DeliveryPaper.scrub(R.prop($order, 'delivery_notes'), $buyer)]
    )
  }

  static scrub($text: any, $buyer: any): any {
    let $name: any, $digit: any
    if ($text != null) $text = R.s($text)
    if (F.blank($text)) {
      return null
    }
    $text = F.trim(R.s($text))
    L2: for (const [, v2] of R.each(R.at($buyer, 'names'))) {
      $name = v2
      $text = R.s(
        F.preg_replace(
          '/(?<![\\p{L}\\p{N}])' + R.s(F.preg_quote($name, '/')) + '(?![\\p{L}\\p{N}])/iu',
          DeliveryPaper.HIDDEN,
          $text
        )
      )
    }
    if (!R.same(R.at($buyer, 'phones'), R.l())) {
      $digit = '[0-9\\x{0660}-\\x{0669}\\x{06F0}-\\x{06F9}]'
      $text = R.s(
        F.preg_replace_callback(
          '/\\+?' + R.s($digit) + '(?:[\\s\\-().\\/]*' + R.s($digit) + '){6,}/u',
          ($m: any): any =>
            R.t(DeliveryPaper.isBuyerPhone(R.at($m, 0), R.at($buyer, 'phones')))
              ? DeliveryPaper.HIDDEN
              : R.at($m, 0),
          $text
        )
      )
    }
    return $text
  }

  static async stripItems($order: any, $buyer: any = null): Promise<any> {
    $buyer ??= await DeliveryPaper.buyer($order)
    return R.call(
      R.call(
        await R.call(await R.prop($order, 'items'), 'map', [
          async ($it: any) => {
            let $options: any, $addons: any
            $options = R.cp(
              F.array_map(
                ($o: any): any =>
                  R.m(
                    ['label', R.at($o, 'label')],
                    ['value', R.s(DeliveryPaper.scrub(R.at($o, 'value'), $buyer))]
                  ),
                R.t(R.call($it, 'isCustom', []))
                  ? CustomArrangement.paperLines(R.prop($it, 'custom_details'))
                  : R.l()
              )
            )
            if (F.filled(R.prop($it, 'variant_name'))) {
              F.array_unshift(
                $options,
                R.m(['label', F.__('المقاس')], ['value', R.s(R.prop($it, 'variant_name'))])
              )
            }
            $addons = await ItemAddons.of($it)
            if (!R.same(R.at($addons, 'rows'), R.l())) {
              $options = R.put(
                $options,
                [R.NEXT],
                R.m(['label', F.__('الإضافات')], ['value', ItemAddons.names(R.at($addons, 'rows'))])
              )
            }
            return R.m(
              [
                'name',
                R.s(
                  R.prop($it, 'product_id') == null && R.t(R.prop($it, 'standalone_addon_id'))
                    ? '+ '
                    : ''
                ) + R.s(R.prop($it, 'name')),
              ],
              ['qty', DocumentPaper.qty(R.prop($it, 'quantity'))],
              ['note', DeliveryPaper.scrub(await GiftCardProduct.paperNote($it, $order), $buyer)],
              ['options', R.cp($options)]
            )
          },
        ]),
        'values',
        []
      ),
      'all',
      []
    )
  }

  static async stripPdf($businessId: any, $order: any): Promise<any> {
    let $width: any
    $businessId = R.int($businessId)
    F.abort_unless(
      R.same(
        await DeliveryPaper.paperFor($order, await DeliveryPaper.thermalOn($businessId)),
        DeliveryPaper.THERMAL
      ),
      404
    )
    $width = await PdfController.receiptWidth($businessId)
    await Activity.log(
      'report',
      'طبع سند تسليم حراري للطلب: ' + R.s(R.prop($order, 'number')),
      R.m(['subject_id', R.prop($order, 'id')])
    )
    return await Pdf.strip(
      await DocumentRenderer.deliveryStrip($businessId, $order, $width),
      'delivery-' + R.s(R.prop($order, 'number')),
      $width
    )
  }

  static async thermalOn($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return R.t(
      await R.call(Business.query().whereKey($businessId), 'value', [
        'thermal_delivery_note_enabled',
      ])
    )
  }
}
R.register(DeliveryPaper)
