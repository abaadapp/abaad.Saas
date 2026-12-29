// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c6/transpile.php
/* eslint-disable */
import { Order } from './Order.js'
import { CreditNoteOrderRefused } from './CreditNoteOrderRefused.js'
import { CustomerInvoice } from './CustomerInvoice.js'
import { User } from './User.js'
import { BoutiqueAmountCap } from './BoutiqueAmountCap.js'
import { Business } from './Business.js'
import { CustomerCreditNote } from './CustomerCreditNote.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { CustomerCreditNoteOrder } from './CustomerCreditNoteOrder.js'
import { Activity } from './Activity.js'
import { R, F, DB } from '../../render/runtime.js'

export class CreditNoteOrders {
  static fqcn = 'App\\Support\\CreditNoteOrders'
  static get ROUNDING(): any {
    return R.once(this, 'ROUNDING', () => 0.0005)
  }

  static async assertFits($invoice: any, $orderId: any, $amount: any, $tax: any): Promise<any> {
    let $order: any, $room: any
    $orderId = R.int($orderId)
    $amount = R.num($amount)
    $tax = R.num($tax)
    $order = await R.call(
      R.call(Order.query().where('business_id', R.prop($invoice, 'business_id')), 'whereKey', [
        $orderId,
      ]),
      'first',
      []
    )
    if (
      !R.t($order) ||
      !R.t(
        await R.call(
          R.call(R.call($invoice, 'orders', []), 'whereKey', [R.prop($order, 'id')]),
          'exists',
          []
        )
      )
    ) {
      R.raise(
        new CreditNoteOrderRefused(
          F.__(
            'الطلب المختار ليس في الفاتورة :invoice.',
            R.m(['invoice', R.prop($invoice, 'number')])
          )
        )
      )
    }
    if (!R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)) {
      R.raise(
        new CreditNoteOrderRefused(
          F.__(
            'الفاتورة :invoice ليست صادرة — لا يُسمّى عليها طلب.',
            R.m(['invoice', R.prop($invoice, 'number')])
          )
        )
      )
    }
    if (R.same(R.prop($order, 'status'), Order.CANCELLED)) {
      R.raise(
        new CreditNoteOrderRefused(
          F.__(
            'الطلب :order ملغى — أُرجع بإلغائه، ولا يُسمّى عنه إشعار.',
            R.m(['order', R.prop($order, 'number')])
          )
        )
      )
    }
    $room = await CreditNoteOrders.room($order)
    if (R.cmp(F.round($amount, 3), R.add(R.at($room, 'amount'), CreditNoteOrders.ROUNDING)) > 0) {
      R.raise(
        new CreditNoteOrderRefused(
          F.__(
            'بقي من الطلب :order :left فقط بعد إشعاراتٍ سُمّيت عنه — لا يُسمّى عنه إشعارٌ أكبر.',
            R.m(
              ['order', R.prop($order, 'number')],
              ['left', F.number_format(R.at($room, 'amount'), 3)]
            )
          )
        )
      )
    }
    if (R.cmp(F.round($tax, 3), R.add(R.at($room, 'tax'), CreditNoteOrders.ROUNDING)) > 0) {
      R.raise(
        new CreditNoteOrderRefused(
          F.__(
            'بقي من ضريبة الطلب :order :left فقط — لا يُسمّى عنه إشعارٌ بضريبةٍ أكبر.',
            R.m(
              ['order', R.prop($order, 'number')],
              ['left', F.number_format(R.at($room, 'tax'), 3)]
            )
          )
        )
      )
    }
    return $order
  }

  static async assertWorksAt($order: any, $userId: any): Promise<any> {
    let $user: any
    if ($userId != null) $userId = R.int($userId)
    $user = R.t($userId)
      ? await R.call(
          R.call(User.query().where('business_id', R.prop($order, 'business_id')), 'whereKey', [
            $userId,
          ]),
          'first',
          []
        )
      : null
    if (
      !R.t($user) ||
      !R.t(R.prop($order, 'branch_id')) ||
      !R.t(
        await R.call(R.call(await R.call($user, 'branches', []), 'withTrashed', []), 'exists', [])
      )
    ) {
      return null
    }
    if (!R.t(await R.call($user, 'worksAt', [R.int(R.prop($order, 'branch_id'))]))) {
      R.raise(
        new CreditNoteOrderRefused(
          F.__(
            'الطلب :order على فرعٍ لست مُسنَدًا إليه — لا يُسمّى منك.',
            R.m(['order', R.prop($order, 'number')])
          )
        )
      )
    }
  }

  static async choices($invoice: any): Promise<any> {
    let $normal: any
    if (!R.same(R.prop($invoice, 'status'), CustomerInvoice.ISSUED)) {
      return R.l()
    }
    $normal = await BoutiqueAmountCap.normalRooms($invoice)
    return R.call(
      R.call(
        R.call(
          R.call(
            await R.call(
              await R.call(
                R.call(
                  R.call(
                    R.call(R.call($invoice, 'orders', []), 'where', [
                      'orders.business_id',
                      R.prop($invoice, 'business_id'),
                    ]),
                    'where',
                    ['orders.status', '<>', Order.CANCELLED]
                  ),
                  'orderBy',
                  ['orders.id']
                ),
                'get',
                []
              ),
              'map',
              [async ($o: any) => R.m(['order', $o], ['room', await CreditNoteOrders.room($o)])]
            ),
            'filter',
            [($r: any): any => R.cmp(R.at(R.at($r, 'room'), 'amount'), 0) > 0]
          ),
          'map',
          [
            ($r: any): any =>
              R.add(
                R.m(
                  ['id', R.int(R.prop(R.at($r, 'order'), 'id'))],
                  ['number', R.s(R.prop(R.at($r, 'order'), 'number'))],
                  ['room', R.at(R.at($r, 'room'), 'amount')],
                  ['room_tax', R.at(R.at($r, 'room'), 'tax')]
                ),
                R.at($normal, R.int(R.prop(R.at($r, 'order'), 'id'))) != null
                  ? R.m(['normal_room', R.at($normal, R.int(R.prop(R.at($r, 'order'), 'id')))])
                  : R.l()
              ),
          ]
        ),
        'values',
        []
      ),
      'all',
      []
    )
  }

  static async link($note: any, $orderId: any, $reason: any, $userId: any): Promise<any> {
    $orderId = R.int($orderId)
    $reason = R.s($reason)
    if ($userId != null) $userId = R.int($userId)
    $reason = F.trim($reason)
    if ($reason === '') {
      R.raise(new CreditNoteOrderRefused(F.__('اكتب لماذا يُسمّى هذا الطلب — يُحفظ في سجل التدقيق.')))
    }
    return await DB.transaction(
      (
        ($note$0: any): any =>
        async () => {
          let $invoice: any, $named: any, $order: any, $link: any
          let $note: any = R.cp($note$0)
          await CreditNoteOrders.lockOrderFirst(R.int(R.prop($note, 'business_id')), $orderId)
          await R.call(
            R.call(Business.query().whereKey(R.prop($note, 'business_id')), 'lockForUpdate', []),
            'first',
            []
          )
          $note = await R.call(
            R.call(
              CustomerCreditNote.query().where('business_id', R.prop($note, 'business_id')),
              'whereKey',
              [R.prop($note, 'id')]
            ),
            'firstOrFail',
            []
          )
          $invoice = await R.call(
            CustomerInvoice.query().where('business_id', R.prop($note, 'business_id')),
            'findOrFail',
            [R.prop($note, 'customer_invoice_id')]
          )
          if (!R.same(R.prop($note, 'source'), CustomerInvoices.NOTE_MANUAL)) {
            R.raise(
              new CreditNoteOrderRefused(
                F.__(
                  'الإشعار :note صدر بإلغاء طلبه — طلبه معروف.',
                  R.m(['note', R.prop($note, 'number')])
                )
              )
            )
          }
          if (
            R.t(
              ($named = await R.call(
                R.call(
                  CustomerCreditNoteOrder.query().where(
                    'customer_credit_note_id',
                    R.prop($note, 'id')
                  ),
                  'with',
                  ['order']
                ),
                'first',
                []
              ))
            )
          ) {
            R.raise(
              new CreditNoteOrderRefused(
                F.__(
                  'الإشعار :note سُمّي عن الطلب :order من قبل — لا يُسمّى مرّتين.',
                  R.m(
                    ['note', R.prop($note, 'number')],
                    ['order', R.prop(await R.prop($named, 'order'), 'number')]
                  )
                )
              )
            )
          }
          $order = await CreditNoteOrders.assertFits(
            $invoice,
            $orderId,
            R.num(R.prop($note, 'amount')),
            R.num(R.prop($note, 'tax_amount'))
          )
          $link = await CreditNoteOrders.record(
            $note,
            $order,
            CustomerCreditNoteOrder.LATER,
            $reason,
            $userId
          )
          await Activity.log(
            'updated',
            'سمّى طلب الإشعار الدائن ' +
              R.s(R.prop($note, 'number')) +
              ': ' +
              R.s(R.prop($order, 'number')) +
              ' على ' +
              R.s(R.prop($invoice, 'number')) +
              ' — ' +
              R.s($reason),
            R.m(['subject_id', R.prop($note, 'id')], ['subject_type', 'customer_credit_note'])
          )
          return $link
        }
      )(R.cp($note))
    )
  }

  static async lockOrderFirst($businessId: any, $orderId: any): Promise<any> {
    $businessId = R.int($businessId)
    if ($orderId != null) $orderId = R.int($orderId)
    if ($orderId != null) {
      await R.call(
        R.call(
          R.call(Order.query().where('business_id', $businessId), 'whereKey', [$orderId]),
          'lockForUpdate',
          []
        ),
        'value',
        ['id']
      )
    }
  }

  static async record(
    $note: any,
    $order: any,
    $mode: any,
    $reason: any,
    $userId: any
  ): Promise<any> {
    $mode = R.s($mode)
    $reason = R.s($reason)
    if ($userId != null) $userId = R.int($userId)
    await CreditNoteOrders.assertWorksAt($order, $userId)
    return await CustomerCreditNoteOrder.query().create(
      R.m(
        ['business_id', R.prop($note, 'business_id')],
        ['customer_credit_note_id', R.prop($note, 'id')],
        ['customer_invoice_id', R.prop($note, 'customer_invoice_id')],
        ['order_id', R.prop($order, 'id')],
        ['mode', $mode],
        ['amount', F.round(R.num(R.prop($note, 'amount')), 3)],
        ['tax_amount', F.round(R.num(R.prop($note, 'tax_amount')), 3)],
        ['reason', F.mb_substr($reason, 0, 200)],
        ['linked_by', $userId],
        [
          'linked_by_name',
          R.t($userId)
            ? F.mb_substr(
                R.s(await R.call(User.query().whereKey($userId), 'value', ['name'])),
                0,
                120
              )
            : null,
        ]
      )
    )
  }

  static async room($order: any): Promise<any> {
    let $named: any
    $named = await R.call(
      R.call(
        R.call(
          R.call(DB.table('customer_credit_note_orders'), 'where', [
            'business_id',
            R.prop($order, 'business_id'),
          ]),
          'where',
          ['order_id', R.prop($order, 'id')]
        ),
        'selectRaw',
        ['COALESCE(SUM(amount), 0) AS amount, COALESCE(SUM(tax_amount), 0) AS tax']
      ),
      'first',
      []
    )
    return R.m(
      [
        'amount',
        F.max(0, F.round(R.num(R.prop($order, 'total')) - R.num(R.prop($named, 'amount')), 3)),
      ],
      ['tax', F.max(0, F.round(R.num(R.prop($order, 'tax')) - R.num(R.prop($named, 'tax')), 3))]
    )
  }
}
R.register(CreditNoteOrders)
