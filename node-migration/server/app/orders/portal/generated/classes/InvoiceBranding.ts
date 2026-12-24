// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Setting } from '../../../../website/front/generated/classes/Setting.js'
import { Business } from '../../../../website/front/generated/classes/Business.js'
import { R, F } from '../../runtime.js'
import { InvoiceBranding as Base } from '../../../../website/front/generated/classes/InvoiceBranding.js'
import { extend } from '../../../render/extend.js'

export const InvoiceBranding: any = extend(
  Base,
  class extends (Base as any) {
    static get NAME(): any {
      return R.once(this, 'NAME', () => 'invoice_display_name')
    }
    static async name($businessId: any): Promise<any> {
      let $display: any
      $businessId = R.int($businessId)
      $display = F.trim(
        R.s(
          await R.call(
            R.call(Setting.query().where('business_id', $businessId), 'where', [
              'key',
              InvoiceBranding.NAME,
            ]),
            'value',
            ['value']
          )
        )
      )
      if ($display !== '') {
        return $display
      }
      return F.trim(
        R.s((await R.call(Business.query().whereKey($businessId), 'value', ['name'])) ?? '')
      )
    }
  }
)
