// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { CollectionRefused } from '../../../invoices/generated/classes/CollectionRefused.js'
import { Order } from './Order.js'
import { Business } from '../../../invoices/generated/classes/Business.js'
import { Customer } from '../../../invoices/generated/classes/Customer.js'
import { CustomerInvoices } from './CustomerInvoices.js'
import { CustomerPayments } from '../../../invoices/generated/classes/CustomerPayments.js'
import { Activity } from '../../../invoices/generated/classes/Activity.js'
import { CustomerInvoice } from '../../../invoices/generated/classes/CustomerInvoice.js'
import { OrderStatus } from './OrderStatus.js'
import { OrderPaymentState } from '../../../invoices/generated/classes/OrderPaymentState.js'
import { Permissions } from '../../../invoices/generated/classes/Permissions.js'
import { Cheques } from '../../../invoices/generated/classes/Cheques.js'
import { BankAccount } from '../../../invoices/generated/classes/BankAccount.js'
import { R, F, DB } from '../../render/runtime.js'

export class CollectOnDelivery {
  static fqcn = 'App\\Support\\CollectOnDelivery'

  static async collect($order: any, $user: any, $data: any): Promise<any> {
    let $bid: any, $amount: any, $key: any
    $bid = R.int(R.prop($order, 'business_id'))
    $amount = F.round(R.num(R.at($data, 'amount') ?? 0), 3)
    $key = F.trim(R.s(R.at($data, 'request_key') ?? ''))
    if ($key === '') {
      R.raise(new CollectionRefused(F.__('حدّث الصفحة ثم أعد تسجيل التحصيل.')))
    }
    return await DB.transaction(
      (
        ($order$0: any): any =>
        async () => {
          let $customer: any, $pay: any, $refusal: any, $invoiceId: any, $payment: any
          let $order: any = R.cp($order$0)
          $order = await R.call(
            R.call(
              R.call(Order.query().where('business_id', $bid), 'whereKey', [R.prop($order, 'id')]),
              'lockForUpdate',
              []
            ),
            'firstOrFail',
            []
          )
          await R.call(R.call(Business.query().whereKey($bid), 'lockForUpdate', []), 'first', [])
          if (!R.t(CollectOnDelivery.deferred($order))) {
            R.raise(
              new CollectionRefused(
                R.same(R.prop($order, 'status'), Order.CANCELLED)
                  ? F.__(
                      'الطلب :n ملغى — لا يُقبض عند تسليمه.',
                      R.m(['n', R.prop($order, 'number')])
                    )
                  : F.__(
                      'الطلب :n لم يُبع آجلًا — لا يُقبض عند تسليمه. ما بقي عليه بعد تصحيحٍ يُحصَّل من سطره في صفحة الطلب.',
                      R.m(['n', R.prop($order, 'number')])
                    )
              )
            )
          }
          $customer = await R.call(
            R.call(Customer.query().where('business_id', $bid), 'whereKey', [
              R.prop($order, 'customer_id'),
            ]),
            'first',
            []
          )
          if ($customer == null) {
            R.raise(
              new CollectionRefused(
                F.__(
                  'الطلب :n بلا عميل — لا تُصدر له فاتورةٌ ولا يُحصَّل عليه.',
                  R.m(['n', R.prop($order, 'number')])
                )
              )
            )
          }
          $pay = await CollectOnDelivery.facts($order)
          $refusal = await CollectOnDelivery.refusal($order, $user, $pay)
          if ($refusal != null) {
            R.raise(new CollectionRefused($refusal))
          }
          $invoiceId = R.at(R.at($pay, 'invoice'), 'id') ?? null
          if ($invoiceId == null) {
            $invoiceId = R.int(
              R.prop(
                await CustomerInvoices.consolidate(
                  $customer,
                  R.l(R.prop($order, 'id')),
                  R.l(),
                  R.int(R.prop($user, 'id'))
                ),
                'id'
              )
            )
          }
          $payment = await CustomerPayments.record(
            $bid,
            $customer,
            $amount,
            R.m(
              ['method', R.s(R.at($data, 'method') ?? '')],
              ['bank_account_id', R.at($data, 'bank_account_id') ?? null],
              ['cheque_due_at', R.at($data, 'cheque_due_at') ?? null],
              ['notes', R.at($data, 'notes') ?? null]
            ),
            R.m([$invoiceId, $amount]),
            R.int(R.prop($user, 'id')),
            $key,
            true,
            R.t(R.at($data, 'leave_excess') ?? false),
            true,
            R.t(R.at($data, 'confirm_new') ?? false)
          )
          if (!R.t(R.prop($payment, 'replayed'))) {
            await Activity.log(
              'collected',
              'سجّل قبضًا عند التسليم للطلب ' +
                R.s(R.prop($order, 'number')) +
                ' بالتحصيل ' +
                R.s(R.prop($payment, 'number')) +
                ' بمبلغ ' +
                R.s($amount),
              R.m(
                ['subject_id', R.prop($order, 'id')],
                ['subject_type', 'order'],
                ['business_id', $bid]
              )
            )
          }
          return $payment
        }
      )(R.cp($order))
    )
  }

  static deferred($order: any): any {
    return (
      !R.same(R.prop($order, 'status'), Order.CANCELLED) &&
      R.s(R.prop($order, 'payment_status')) === 'غير مدفوع'
    )
  }

  static async facts($order: any, $state: any = null): Promise<any> {
    let $r: any
    if ($state != null) $state = R.s($state)
    $r = await R.call(
      R.call(
        R.call(
          R.call(OrderPaymentState.joinCover(DB.table('orders as o')), 'where', [
            'o.business_id',
            R.prop($order, 'business_id'),
          ]),
          'where',
          ['o.id', R.prop($order, 'id')]
        ),
        'selectRaw',
        [
          F.implode(
            ', ',
            R.l(
              'customer_invoices.id as cover_id',
              'customer_invoices.number as cover_number',
              R.s(CustomerInvoice.outstandingSql()) + ' as outstanding',
              '(SELECT COUNT(*) FROM customer_invoice_orders l JOIN orders mo ON mo.id = l.order_id' +
                " WHERE l.customer_invoice_id = customer_invoices.id AND mo.status <> '" +
                R.s(OrderStatus.CANCELLED) +
                "') as live_orders"
            )
          ),
        ]
      ),
      'first',
      []
    )
    $state ??= R.at(await OrderPaymentState.of($order), 'state')
    if ($r == null || R.prop($r, 'cover_id') == null) {
      return R.m(['state', $state], ['invoice', null], ['due', null])
    }
    return R.m(
      ['state', $state],
      [
        'invoice',
        R.m(
          ['id', R.int(R.prop($r, 'cover_id'))],
          ['number', R.s(R.prop($r, 'cover_number'))],
          ['orders', R.int(R.prop($r, 'live_orders'))]
        ),
      ],
      ['due', F.round(F.max(0, R.num(R.prop($r, 'outstanding'))), 3)]
    )
  }

  static async offer($order: any, $pay: any, $user: any): Promise<any> {
    let $due: any, $refusal: any, $mayCollect: any
    if ($order == null || $user == null || !R.t(CollectOnDelivery.deferred($order))) {
      return null
    }
    $pay = await CollectOnDelivery.facts($order, R.at($pay, 'state') ?? null)
    $due =
      R.at($pay, 'invoice') == null ? F.round(R.num(R.prop($order, 'total')), 3) : R.at($pay, 'due')
    if (
      R.same(R.at($pay, 'state'), OrderPaymentState.PAID) ||
      ($due != null && R.cmp($due, 0.0005) <= 0)
    ) {
      return null
    }
    $refusal = await CollectOnDelivery.refusal($order, $user, $pay)
    $mayCollect = await R.call($user, 'may', [Permissions.CUSTOMER_PAYMENT_CREATE])
    return R.m(
      ['may', $refusal == null],
      ['refusal', $refusal],
      ['due', R.t($mayCollect) ? $due : null],
      ['invoice', R.t($mayCollect) ? (R.at(R.at($pay, 'invoice'), 'number') ?? null) : null],
      ['issues_invoice', R.at($pay, 'invoice') == null]
    )
  }

  static async options($businessId: any): Promise<any> {
    $businessId = R.int($businessId)
    return R.m(
      ['methods', CustomerPayments.METHODS],
      ['bank_methods', CustomerInvoices.bankMethods()],
      ['cheque', Cheques.METHOD],
      [
        'accounts',
        R.call(
          await R.call(
            await R.call(
              R.call(
                R.call(
                  R.call(BankAccount.query().where('business_id', $businessId), 'where', [
                    'active',
                    true,
                  ]),
                  'orderByDesc',
                  ['is_primary']
                ),
                'orderBy',
                ['id']
              ),
              'get',
              []
            ),
            'map',
            [
              async ($a: any) =>
                R.m(
                  ['id', R.prop($a, 'id')],
                  ['name', await R.call($a, 'displayName', [])],
                  ['is_primary', R.t(R.prop($a, 'is_primary'))]
                ),
            ]
          ),
          'all',
          []
        ),
      ]
    )
  }

  static async refusal($order: any, $user: any, $pay: any): Promise<any> {
    let $branchId: any, $status: any
    if (!R.t(await R.call($user, 'may', [Permissions.CUSTOMER_PAYMENT_CREATE]))) {
      return F.__('تسجيل التحصيل يحتاج صلاحية «تسجيل تحصيل من عميل».')
    }
    if (R.prop($order, 'customer_id') == null) {
      return F.__(
        'الطلب :n بلا عميل — لا تُصدر له فاتورةٌ ولا يُحصَّل عليه.',
        R.m(['n', R.prop($order, 'number')])
      )
    }
    $branchId =
      R.prop($order, 'branch_id') ??
      (R.t(R.at($pay, 'invoice'))
        ? await R.call(
            CustomerInvoice.query().whereKey(R.at(R.at($pay, 'invoice'), 'id')),
            'value',
            ['branch_id']
          )
        : null)
    if (
      $branchId != null &&
      R.t(
        await R.call(R.call(await R.call($user, 'branches', []), 'withTrashed', []), 'exists', [])
      ) &&
      !R.t(await R.call($user, 'worksAt', [R.int($branchId)]))
    ) {
      return F.__('هذا الطلب على فرعٍ لست مُسنَدًا إليه — لا يُقبض منك.')
    }
    if (R.at($pay, 'invoice') == null) {
      return R.t(await R.call($user, 'may', [Permissions.CUSTOMER_INVOICE_ISSUE]))
        ? null
        : F.__(
            'لا فاتورة لهذا الطلب بعد، وإصدارُها يحتاج صلاحية «إصدار فاتورة عميل» — اطلبها ممّن يملكها أو أصدرها من «الذمم».'
          )
    }
    $status = await R.call(
      CustomerInvoice.query().whereKey(R.at(R.at($pay, 'invoice'), 'id')),
      'value',
      ['status']
    )
    if (!R.same($status, CustomerInvoice.ISSUED)) {
      return F.__(
        'فاتورة هذا الطلب :n لم تُصدر بعد — أصدرها ثمّ حصّلها.',
        R.m(['n', R.at(R.at($pay, 'invoice'), 'number')])
      )
    }
    if (R.cmp(R.at(R.at($pay, 'invoice'), 'orders') ?? 1, 1) > 0) {
      return F.__(
        'هذا الطلب على الفاتورة :n مع طلباتٍ أخرى — حصّلها من صفحة الفاتورة.',
        R.m(['n', R.at(R.at($pay, 'invoice'), 'number')])
      )
    }
    return null
  }
}
R.register(CollectOnDelivery)
