// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { CustomArrangement } from '../../../invoices/generated/classes/CustomArrangement.js'
import { R, F } from '../../render/runtime.js'
import { InvoiceLineDetails as Base } from '../../../invoices/generated/classes/InvoiceLineDetails.js'
import { extend } from '../../render/extend.js'

export const InvoiceLineDetails: any = extend(
  Base,
  class extends (Base as any) {
    static fromOrderAddon($addon: any): any {
      return F.filled(R.prop($addon, 'name_en'))
        ? R.m(['label_en', R.s(R.prop($addon, 'name_en'))])
        : null
    }

    static async fromOrderItem($item: any): Promise<any> {
      let $details: any, $note: any, $fields: any, $options: any
      $details = R.l()
      $note = F.trim(R.s(await R.prop($item, 'note')))
      if ($note !== '') {
        $details = R.put($details, ['note'], R.cp($note))
      }
      if (R.t(R.call($item, 'isCustom', []))) {
        $fields = R.at(CustomArrangement.view(R.prop($item, 'custom_details')), 'fields')
        $options = F.array_values(
          F.array_filter(
            F.array_map(
              ($f: any): any =>
                R.m(
                  ['label', R.s(R.at($f, 'label'))],
                  [
                    'value',
                    F.implode(
                      ' + ',
                      F.array_filter(R.at($f, 'values'), ($v: any): any => F.trim(R.s($v)) !== '')
                    ),
                  ],
                  ['internal', R.t(R.at($f, 'internal'))]
                ),
              $fields
            ),
            ($o: any): any => R.at($o, 'value') !== ''
          )
        )
        if (!R.same($options, R.l())) {
          $details = R.put($details, ['options'], R.cp($options))
        }
      }
      return !R.same($details, R.l()) ? $details : null
    }
  }
)
