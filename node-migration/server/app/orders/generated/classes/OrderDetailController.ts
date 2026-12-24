// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Controller } from '../../../invoices/generated/classes/Controller.js'
import { Demo } from './Demo.js'
import { Permissions } from '../../../invoices/generated/classes/Permissions.js'
import { Order } from './Order.js'
import { BoutiquePieceCheck } from './BoutiquePieceCheck.js'
import { BoutiqueReturns } from './BoutiqueReturns.js'
import { BoutiqueDues } from './BoutiqueDues.js'
import { BoutiqueReturn } from '../../../invoices/generated/classes/BoutiqueReturn.js'
import { OrderStatus } from './OrderStatus.js'
import { OrderTransition } from './OrderTransition.js'
import { Activity } from '../../../invoices/generated/classes/Activity.js'
import { WebsiteConfirmPrint } from './WebsiteConfirmPrint.js'
import { R, F, Rule, Box } from '../../render/runtime.js'

export class OrderDetailController extends Controller {
  static fqcn = 'App\\Http\\Controllers\\Admin\\OrderDetailController'

  async bid(): Promise<any> {
    return R.prop(R.call(F.auth(), 'user', []), 'business_id') ?? (await Demo.bid())
  }

  async boutiqueChecks($request: any, $number: any): Promise<any> {
    let $order: any, $data: any, $row: any, $e: any
    $number = R.s($number)
    F.abort_unless(
      await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.PREPARATION_CANCEL], true),
      403
    )
    $order = await R.call(
      R.call(Order.query().where('business_id', await this.bid()), 'where', ['number', $number]),
      'firstOrFail',
      []
    )
    $data = await R.call($request, 'validate', [
      R.m(
        ['check', R.l('required', 'integer')],
        ['remaining', R.l('required', 'integer', 'min:1', 'max:1000')],
        ['sellable', R.l('required', 'integer', 'min:0', 'max:1000')],
        ['damaged', R.l('required', 'integer', 'min:0', 'max:1000')],
        ['lost', R.l('required', 'integer', 'min:0', 'max:1000')]
      ),
    ])
    $row = await R.call(
      R.call(
        BoutiquePieceCheck.query().where('business_id', R.prop($order, 'business_id')),
        'where',
        ['order_id', R.prop($order, 'id')]
      ),
      'findOrFail',
      [R.at($data, 'check')]
    )
    try {
      await BoutiqueReturns.receiveChecked(
        $row,
        R.int(R.at($data, 'sellable')),
        R.int(R.at($data, 'damaged')),
        R.int(R.at($data, 'lost')),
        F.__('استُلمت قطعة البوتيك بعد الإلغاء'),
        R.int(R.at($data, 'remaining'))
      )
    } catch (err: any) {
      if (R.isA(err, 'App\\Exceptions\\SettlementRefused')) {
        $e = err
        return R.call(F.back(), 'withErrors', [R.m(['pieces', R.call($e, 'getMessage', [])])])
      } else throw err
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('حُفظت حالُ قطع البوتيك')], ['type', 'success']),
    ])
  }

  async boutiquePieces($request: any, $number: any): Promise<any> {
    let $order: any, $data: any, $pieces: any
    $number = R.s($number)
    F.abort_unless(
      await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.PREPARATION_CANCEL], true),
      403
    )
    $order = await R.call(
      R.call(Order.query().where('business_id', await this.bid()), 'where', ['number', $number]),
      'firstOrFail',
      []
    )
    F.abort_unless(await BoutiqueDues.reachableFor($order), 404)
    $data = await R.call($request, 'validate', [
      R.m(
        ['action', R.l('required', Rule.in(R.l('returned', 'lost', 'damaged')))],
        ['pieces', R.l('required', 'array', 'min:1')],
        ['pieces.*', R.l('integer', 'min:0', 'max:1000')]
      ),
    ])
    $pieces = F.array_map('intval', R.at($data, 'pieces'))
    if (R.at($data, 'action') === 'returned') {
      await BoutiqueDues.returned($order, F.__('عادت القطعة بعد الإلغاء'), $pieces)
    } else {
      await BoutiqueDues.confirm(
        $order,
        F.array_map('intval', F.array_keys(F.array_filter($pieces))),
        R.at($data, 'action') === 'lost' ? BoutiqueDues.LOST : BoutiqueDues.DAMAGED
      )
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('حُفظت حالُ قطع البوتيك')], ['type', 'success']),
    ])
  }

  async boutiqueReturns($request: any, $number: any): Promise<any> {
    let $order: any, $data: any, $note: any, $e: any
    $number = R.s($number)
    F.abort_unless(
      await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.PREPARATION_CANCEL], true),
      403
    )
    $order = await R.call(
      R.call(Order.query().where('business_id', await this.bid()), 'where', ['number', $number]),
      'firstOrFail',
      []
    )
    $data = await R.call($request, 'validate', [
      R.m(
        ['note', R.l('required', 'integer')],
        ['sellable', R.l('required', 'integer', 'min:0', 'max:1000')],
        ['damaged', R.l('required', 'integer', 'min:0', 'max:1000')]
      ),
    ])
    $note = await R.call(
      R.call(BoutiqueReturn.query().where('business_id', R.prop($order, 'business_id')), 'where', [
        'order_id',
        R.prop($order, 'id'),
      ]),
      'findOrFail',
      [R.at($data, 'note')]
    )
    try {
      await BoutiqueReturns.receive(
        $note,
        R.int(R.at($data, 'sellable')),
        R.int(R.at($data, 'damaged')),
        F.__('استُلمت قطعة البوتيك المرتجعة')
      )
    } catch (err: any) {
      if (R.isA(err, 'App\\Exceptions\\SettlementRefused')) {
        $e = err
        return R.call(F.back(), 'withErrors', [R.m(['pieces', R.call($e, 'getMessage', [])])])
      } else throw err
    }
    return R.call(F.back(), 'with', [
      'toast',
      R.m(['msg', F.__('حُفظ حالُ القطع المرتجعة')], ['type', 'success']),
    ])
  }

  async cancelQuestion($number: any): Promise<any> {
    let $order: any
    $number = R.s($number)
    F.abort_unless(
      await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.PREPARATION_CANCEL], true),
      403
    )
    $order = await this.find($number)
    return R.call(F.response(), 'json', [
      await BoutiqueReturns.cancelQuestion($order, R.call(F.auth(), 'user', [])),
    ])
  }

  async find($number: any): Promise<any> {
    $number = R.s($number)
    return await R.call(
      R.call(
        await R.call(
          R.call(Order.query().where('business_id', await this.bid()), 'where', ['is_held', false]),
          'when',
          [
            await Demo.currentBranchId(),
            async ($w: any) => R.call($w, 'where', ['branch_id', await Demo.currentBranchId()]),
          ]
        ),
        'where',
        ['number', $number]
      ),
      'firstOrFail',
      []
    )
  }

  async status($request: any, $number: any): Promise<any> {
    let $order: any,
      $data: any,
      $from: any,
      _t1: any,
      $pieces: any,
      $lines: any,
      $out: any,
      $error: any
    $number = R.s($number)
    $order = await this.find($number)
    $data = await R.call($request, 'validate', [
      R.m(
        ['status', R.l('required', 'string', Rule.in(OrderStatus.ALL))],
        R.spread(OrderTransition.boutiqueAnswerRules())
      ),
    ])
    F.abort_if(
      R.same(R.at($data, 'status'), OrderStatus.CANCELLED) &&
        !R.t(
          await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.PREPARATION_CANCEL], true)
        ),
      403
    )
    $from = null
    ;((_t1 = OrderTransition.boutiqueAnswers($data)),
      ($pieces = R.at(_t1, 0)),
      ($lines = R.at(_t1, 1)),
      _t1)
    $out = new Box(null)
    $error = await OrderTransition.apply($order, R.at($data, 'status'), $out, $pieces, $lines)
    $from = R.prop($out, 'v')
    if (R.t($error)) {
      return R.call(
        R.call(F.back(), 'with', ['toast', R.m(['msg', $error], ['type', 'danger'])]),
        'withErrors',
        [R.m(['status', $error])]
      )
    }
    await Activity.log(
      'status',
      'نقل الطلب ' +
        R.s(R.prop($order, 'number')) +
        ' من «' +
        R.s($from) +
        '» إلى «' +
        R.s(R.at($data, 'status')) +
        '»',
      R.m(['subject_id', R.prop($order, 'id')], ['subject_type', 'order'])
    )
    return R.call(F.back(), 'with', [
      R.add(
        R.m([
          'toast',
          R.m(
            ['msg', F.__('حالة الطلب: :status', R.m(['status', R.at($data, 'status')]))],
            ['type', 'success']
          ),
        ]),
        WebsiteConfirmPrint.flash($order, $from, R.at($data, 'status'))
      ),
    ])
  }
}
R.register(OrderDetailController)
