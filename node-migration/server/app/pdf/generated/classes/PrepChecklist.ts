// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c15/transpile.php
/* eslint-disable */
import { OrderPrepCheck } from './OrderPrepCheck.js'
import { R, F } from '../../runtime/index.js'

export class PrepChecklist {
  static fqcn = 'App\\Support\\PrepChecklist'
  static get TASK_PACKAGING(): any {
    return R.once(this, 'TASK_PACKAGING', () => 'task:packaging')
  }
  static get TASK_INSTRUCTIONS(): any {
    return R.once(this, 'TASK_INSTRUCTIONS', () => 'task:instructions')
  }

  static async forOrders($orderIds: any): Promise<any> {
    if (R.same($orderIds, R.l())) {
      return R.l()
    }
    return R.call(
      R.call(
        R.call(
          await R.call(OrderPrepCheck.query().whereIn('order_id', $orderIds), 'get', [
            R.l('order_id', 'key', 'user_name', 'created_at'),
          ]),
          'groupBy',
          ['order_id']
        ),
        'map',
        [
          ($rows: any): any =>
            R.call(
              R.call($rows, 'mapWithKeys', [
                ($r: any): any =>
                  R.m([
                    R.prop($r, 'key'),
                    R.m(
                      ['by', R.prop($r, 'user_name')],
                      ['at', R.call(F.optional(R.prop($r, 'created_at')), 'format', ['Y-m-d H:i'])]
                    ),
                  ]),
              ]),
              'all',
              []
            ),
        ]
      ),
      'all',
      []
    )
  }

  static async of($order: any): Promise<any> {
    return (
      R.at(await PrepChecklist.forOrders(R.l(R.prop($order, 'id'))), R.prop($order, 'id')) ?? R.l()
    )
  }
}
R.register(PrepChecklist)
