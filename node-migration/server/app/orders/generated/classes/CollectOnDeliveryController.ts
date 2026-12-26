// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Controller } from '../../../invoices/generated/classes/Controller.js'
import { Demo } from './Demo.js'
import { Permissions } from '../../../invoices/generated/classes/Permissions.js'
import { CustomerPayments } from '../../../invoices/generated/classes/CustomerPayments.js'
import { Order } from './Order.js'
import { CollectOnDelivery } from './CollectOnDelivery.js'
import { Refusal } from '../../../invoices/generated/classes/Refusal.js'
import { R, F, Rule, ValidationException, WithStatus } from '../../render/runtime.js'

export class CollectOnDeliveryController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\CollectOnDeliveryController'

  async bid(): Promise<any> {
    return R.int(R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid()))
  }

  async store($request: any, $number: any): Promise<any> {
    let $data: any, $order: any, $payment: any, $e: any
    $number = R.s($number)
    F.abort_if(
      !R.t(
        await R.call(
          R.call(F.auth(), 'user', []),
          'may',
          [Permissions.CUSTOMER_PAYMENT_CREATE],
          true
        )
      ),
      403
    )
    $data = await R.call($request, 'validate', [
      R.m(
        ['amount', R.l('required', 'numeric', 'gt:0')],
        ['method', R.l('required', 'string', Rule.in(CustomerPayments.METHODS))],
        [
          'bank_account_id',
          R.l(
            'nullable',
            'integer',
            R.call(Rule.exists('bank_accounts', 'id'), 'where', ['business_id', await this.bid()])
          ),
        ],
        ['cheque_due_at', R.l('nullable', 'date')],
        ['notes', R.l('nullable', 'string', 'max:500')],
        ['request_key', R.l('required', 'string', 'max:64')],
        ['leave_excess', R.l('nullable', 'boolean')],
        ['confirm_new', R.l('nullable', 'boolean')]
      ),
      R.m(['request_key.required', F.__('حدّث الصفحة ثم أعد تسجيل التحصيل.')]),
      R.m(
        ['amount', F.__('المبلغ')],
        ['method', F.__('وسيلة الدفع')],
        ['bank_account_id', F.__('الحساب البنكي')]
      ),
    ])
    $order = await R.call(
      R.call(
        R.call(Order.query().where('business_id', await this.bid()), 'where', ['is_held', false]),
        'where',
        ['number', $number]
      ),
      'firstOrFail',
      []
    )
    try {
      $payment = await CollectOnDelivery.collect($order, R.call(F.auth(), 'user', []), $data)
    } catch (err: any) {
      if (R.isA(err, 'App\\Exceptions\\CollectionLooksRepeated')) {
        $e = err
        R.raise(
          WithStatus.status(
            ValidationException.withMessages(R.m(['duplicate', R.call($e, 'getMessage', [])])),
            409
          )
        )
      } else if (R.isA(err, 'RuntimeException')) {
        $e = err
        R.raise(ValidationException.withMessages(R.m(['amount', Refusal.message($e)])))
      } else throw err
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.t(R.prop($payment, 'replayed'))
        ? R.m(
            [
              'msg',
              F.__(
                'هذا التحصيل سُجّل من قبل (:n) — ولم يُكتب ثانيةً.',
                R.m(['n', R.prop($payment, 'number')])
              ),
            ],
            ['type', 'info']
          )
        : R.m(
            ['msg', F.__('سُجّل القبض عند التسليم :n', R.m(['n', R.prop($payment, 'number')]))],
            ['type', 'success']
          ),
    ])
  }
}
R.register(CollectOnDeliveryController)
