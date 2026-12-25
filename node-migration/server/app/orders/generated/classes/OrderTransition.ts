// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Order } from './Order.js'
import { OrderStatus } from './OrderStatus.js'
import { OrderCorrection } from './OrderCorrection.js'
import { Refusal } from '../../../invoices/generated/classes/Refusal.js'
import { R, F, DB } from '../../render/runtime.js'

export class OrderTransition {
  static fqcn = 'App\\Support\\OrderTransition'

  static async apply(
    $order: any,
    $to: any,
    $out: any = null,
    $boutiquePieces: any = null,
    $boutiqueLines: any = null
  ): Promise<any> {
    $to = R.s($to)
    return await DB.transaction(async () => {
      let $fresh: any, $from: any, $e: any
      $fresh = await R.call(
        R.call(Order.query().whereKey(R.prop($order, 'id')), 'lockForUpdate', []),
        'first',
        []
      )
      if (!R.t($fresh)) {
        return F.__('لم يعد هذا الطلب موجودًا.')
      }
      $from = R.prop($fresh, 'status')
      if ($out != null) {
        R.setProp($out, 'v', $from)
      }
      if (!R.t(OrderStatus.canMove(R.prop($fresh, 'status'), $to))) {
        return F.__(
          'لا يمكن نقل الطلب من «:from» إلى «:to».',
          R.m(['from', R.prop($fresh, 'status')], ['to', $to])
        )
      }
      if (R.same($to, OrderStatus.CANCELLED)) {
        try {
          await OrderCorrection.cancel($fresh, null, $boutiquePieces, $boutiqueLines)
        } catch (err: any) {
          if (R.isA(err, 'RuntimeException')) {
            $e = err
            return Refusal.message($e)
          } else throw err
        }
      } else {
        await R.call($fresh, 'update', [
          R.add(R.m(['status', $to]), OrderTransition.confirmation($fresh, $from, $to)),
        ])
      }
      R.call($order, 'setAttribute', ['status', $to])
      R.call($order, 'syncOriginalAttribute', ['status'])
      return null
    })
  }

  static boutiqueAnswerRules(): any {
    return R.m(
      ['pieces', R.l('nullable', 'array')],
      ['pieces.*.returned', R.l('nullable', 'integer', 'min:0', 'max:1000')],
      ['pieces.*.lost', R.l('nullable', 'integer', 'min:0', 'max:1000')],
      ['pieces.*.damaged', R.l('nullable', 'integer', 'min:0', 'max:1000')],
      ['lines', R.l('nullable', 'array')],
      ['lines.*.sellable', R.l('nullable', 'integer', 'min:0', 'max:1000')],
      ['lines.*.damaged', R.l('nullable', 'integer', 'min:0', 'max:1000')],
      ['lines.*.lost', R.l('nullable', 'integer', 'min:0', 'max:1000')]
    )
  }

  static boutiqueAnswers($data: any): any {
    let $ints: any
    $ints = ($k: any): any => {
      $k = R.s($k)
      return R.at($data, $k) != null
        ? F.array_map(($p: any): any => F.array_map('intval', R.arr($p)), R.arr(R.at($data, $k)))
        : null
    }
    return R.l($ints('pieces'), $ints('lines'))
  }

  static confirmation($fresh: any, $from: any, $to: any): any {
    let $user: any
    if ($from != null) $from = R.s($from)
    $to = R.s($to)
    if (!R.t(OrderTransition.confirms($from, $to)) || R.prop($fresh, 'confirmed_at') != null) {
      return R.l()
    }
    $user = R.call(F.auth(), 'user', [])
    return R.m(
      ['confirmed_at', F.now()],
      ['confirmed_by', R.prop($user, 'id')],
      [
        'confirmed_by_name',
        R.prop($user, 'name') != null ? F.mb_substr(R.s(R.prop($user, 'name')), 0, 120) : null,
      ]
    )
  }

  static confirms($from: any, $to: any): any {
    if ($from != null) $from = R.s($from)
    $to = R.s($to)
    return (
      R.same($from, OrderStatus.PENDING) &&
      F.in_array($to, R.l(OrderStatus.CONFIRMED, OrderStatus.PREPARING), true)
    )
  }
}
R.register(OrderTransition)
