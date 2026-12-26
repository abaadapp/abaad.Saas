// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { OrderStatus } from './OrderStatus.js'
import { WhatsAppAutomation } from './WhatsAppAutomation.js'
import { R, F, DB } from '../../render/runtime.js'
import { CustomerInvoicePreparations as Base } from '../../../invoices/generated/classes/CustomerInvoicePreparations.js'
import { extend } from '../../render/extend.js'

export const CustomerInvoicePreparations: any = extend(
  Base,
  class extends (Base as any) {
    static get NEVER(): any {
      return R.once(this, 'NEVER', () =>
        R.l(OrderStatus.CANCELLED, OrderStatus.COMPLETED, OrderStatus.PENDING)
      )
    }
    static async move(
      $businessId: any,
      $prepId: any,
      $scope: any,
      $to: any,
      $out: any = null
    ): Promise<any> {
      $businessId = R.int($businessId)
      $prepId = R.int($prepId)
      $to = R.s($to)
      return await DB.transaction(async () => {
        let $prep: any, $from: any, $moved: any
        $prep = await R.call(
          R.call(
            R.call(CustomerInvoicePreparations.board($businessId, $scope), 'whereKey', [$prepId]),
            'lockForUpdate',
            []
          ),
          'first',
          []
        )
        if (!R.t($prep)) {
          return F.__('المهمّة غير موجودة في لوحة التجهيز.')
        }
        $from = R.s(R.prop($prep, 'status'))
        if ($out != null) {
          R.setProp($out, 'v', $from)
        }
        if (!F.in_array($to, CustomerInvoicePreparations.next($prep), true)) {
          return F.__('لا يمكن نقل المهمّة من «:from» إلى «:to».', R.m(['from', $from], ['to', $to]))
        }
        await R.call(
          R.call($prep, 'forceFill', [R.m(['status', $to], ['status_changed_at', F.now()])]),
          'save',
          []
        )
        $moved = $from
        await DB.afterCommit(
          async () => await WhatsAppAutomation.handlePreparation($businessId, $prepId, $moved, $to)
        )
        return null
      })
    }

    static next($prep: any): any {
      let $hidden: any
      if (!R.t(R.call($prep, 'isActive', [])) || R.prop($prep, 'status') == null) {
        return R.l()
      }
      $hidden = F.array_merge(
        CustomerInvoicePreparations.NEVER,
        R.at(CustomerInvoicePreparations.NOT_FOR, R.prop($prep, 'fulfillment_type')) ?? R.l()
      )
      return F.array_values(
        F.array_diff(OrderStatus.nextFrom(R.s(R.prop($prep, 'status'))), $hidden)
      )
    }
  }
)
