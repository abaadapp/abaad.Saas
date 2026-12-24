// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { OrderStatus } from './OrderStatus.js'
import { FlowerOrder } from '../../../invoices/generated/classes/FlowerOrder.js'
import { Permissions } from '../../../invoices/generated/classes/Permissions.js'
import { BoutiqueReturns } from './BoutiqueReturns.js'
import { CustomerInvoicePreparations } from './CustomerInvoicePreparations.js'
import { CustomerInvoicePreparation } from '../../../invoices/generated/classes/CustomerInvoicePreparation.js'
import { Activity } from '../../../invoices/generated/classes/Activity.js'
import { OrderTransition } from './OrderTransition.js'
import { WebsiteConfirmPrint } from './WebsiteConfirmPrint.js'
import { R, F, Rule, Box } from '../../render/runtime.js'
import { PreparationController as Base } from '../../../invoices/generated/classes/PreparationController.js'
import { extend } from '../../render/extend.js'

export const PreparationController: any = extend(
  Base,
  class extends (Base as any) {
    static get NOT_FOR(): any {
      return R.once(this, 'NOT_FOR', () =>
        R.m(
          [
            FlowerOrder.PICKUP,
            R.l(OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED, OrderStatus.DELIVERY_FAILED),
          ],
          [FlowerOrder.DELIVERY, R.l(OrderStatus.PICKED_UP)]
        )
      )
    }
    async cancelQuestion($number: any): Promise<any> {
      let $order: any
      $number = R.s($number)
      F.abort_unless(
        await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.PREPARATION_CANCEL], true),
        403
      )
      $order = await R.call(
        R.call(R.call(R.call(await this.scope(), 'orders', []), 'toPrepare', []), 'where', [
          'number',
          $number,
        ]),
        'firstOrFail',
        []
      )
      return R.call(F.response(), 'json', [
        await BoutiqueReturns.cancelQuestion($order, R.call(F.auth(), 'user', [])),
      ])
    }

    async invoiceMove($request: any, $id: any): Promise<any> {
      let $data: any, $from: any, $out: any, $error: any, $number: any
      $id = R.int($id)
      F.abort_unless(await this.invoicesOn(), 404)
      $data = await R.call($request, 'validate', [
        R.m(['status', R.l('required', 'string', Rule.in(OrderStatus.ALL))]),
      ])
      $from = null
      $out = new Box(null)
      $error = await CustomerInvoicePreparations.move(
        await this.bid(),
        $id,
        await this.scope(),
        R.at($data, 'status'),
        $out
      )
      $from = R.prop($out, 'v')
      if (R.t($error)) {
        return R.call(
          R.call(F.back(), 'with', ['toast', R.m(['msg', $error], ['type', 'danger'])]),
          'withErrors',
          [R.m(['status', $error])]
        )
      }
      $number = R.prop(
        await R.prop(
          await R.call(
            R.call(CustomerInvoicePreparation.query().whereKey($id), 'with', ['invoice:id,number']),
            'first',
            []
          ),
          'invoice'
        ),
        'number'
      )
      await Activity.log(
        'status',
        'التجهيز: نقل مهمّة الفاتورة ' +
          R.s($number) +
          ' من «' +
          R.s($from) +
          '» إلى «' +
          R.s(R.at($data, 'status')) +
          '»',
        R.m(['subject_id', $id], ['subject_type', 'customer_invoice_preparation'])
      )
      return R.call(F.back(), 'with', [
        'toast',
        R.m(
          ['msg', F.__('حالة المهمّة: :status', R.m(['status', R.at($data, 'status')]))],
          ['type', 'success']
        ),
      ])
    }

    async move($request: any, $number: any): Promise<any> {
      let $data: any,
        $order: any,
        $from: any,
        $refusal: any,
        _t1: any,
        $pieces: any,
        $lines: any,
        $out: any,
        $error: any
      $number = R.s($number)
      $data = await R.call($request, 'validate', [
        R.m(
          ['status', R.l('required', 'string', Rule.in(OrderStatus.ALL))],
          R.spread(OrderTransition.boutiqueAnswerRules())
        ),
      ])
      $order = await R.call(
        R.call(R.call(R.call(await this.scope(), 'orders', []), 'toPrepare', []), 'where', [
          'number',
          $number,
        ]),
        'firstOrFail',
        []
      )
      $from = null
      if (
        R.t(($refusal = await PreparationController.refusedOnBoard($order, R.at($data, 'status'))))
      ) {
        return R.call(
          R.call(F.back(), 'with', ['toast', R.m(['msg', $refusal], ['type', 'danger'])]),
          'withErrors',
          [R.m(['status', $refusal])]
        )
      }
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
        'التجهيز: نقل الطلب ' +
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

    static async refusedOnBoard($o: any, $to: any): Promise<any> {
      $to = R.s($to)
      if (
        R.same($to, OrderStatus.CANCELLED) &&
        !R.t(
          await R.call(R.call(F.auth(), 'user', []), 'may', [Permissions.PREPARATION_CANCEL], true)
        )
      ) {
        return F.__('لا تملك صلاحيّة إلغاء الطلب من لوحة التجهيز.')
      }
      if (
        F.in_array(
          $to,
          R.at(PreparationController.NOT_FOR, R.prop($o, 'fulfillment_type')) ?? R.l(),
          true
        )
      ) {
        return R.same(R.prop($o, 'fulfillment_type'), FlowerOrder.PICKUP)
          ? F.__('«:status» لا تناسب طلب استلامٍ من المحل.', R.m(['status', $to]))
          : F.__('«:status» لا تناسب طلب توصيل.', R.m(['status', $to]))
      }
      return null
    }
  }
)
