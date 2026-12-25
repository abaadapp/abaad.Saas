// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Controller } from '../../../invoices/generated/classes/Controller.js'
import { Demo } from './Demo.js'
import { Order } from './Order.js'
import { OrderTransition } from './OrderTransition.js'
import { OrderCorrection } from './OrderCorrection.js'
import { Refusal } from '../../../invoices/generated/classes/Refusal.js'
import { Permissions } from '../../../invoices/generated/classes/Permissions.js'
import { R, F } from '../../render/runtime.js'

export class OrderController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\OrderController'

  async bid(): Promise<any> {
    return R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid())
  }

  async destroy($request: any, $number: any): Promise<any> {
    let $order: any, $data: any, _t1: any, $pieces: any, $lines: any, $e: any
    $number = R.s($number)
    F.abort_unless(OrderController.isOwner(), 403)
    $order = await R.call(
      R.call(
        R.call(Order.query().where('business_id', await this.bid()), 'where', ['is_held', false]),
        'where',
        ['number', $number]
      ),
      'firstOrFail',
      []
    )
    $data = await R.call($request, 'validate', [OrderTransition.boutiqueAnswerRules()])
    ;((_t1 = OrderTransition.boutiqueAnswers($data)),
      ($pieces = R.at(_t1, 0)),
      ($lines = R.at(_t1, 1)),
      _t1)
    try {
      await OrderCorrection.cancel($order, F.__('حذف البيعة'), $pieces, $lines)
    } catch (err: any) {
      if (R.isA(err, 'RuntimeException')) {
        $e = err
        return R.call(
          R.call(F.back(), 'with', [
            'toast',
            R.m(['msg', Refusal.message($e)], ['type', 'danger']),
          ]),
          'withErrors',
          [R.m(['order', Refusal.message($e)])]
        )
      } else throw err
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('حُذفت البيعة — أُلغي أثرها المالي وعاد المخزون')], ['type', 'success']),
    ])
  }

  static isOwner(): any {
    return Permissions.isOwner(R.call(F.auth(), 'user', []))
  }
}
R.register(OrderController)
