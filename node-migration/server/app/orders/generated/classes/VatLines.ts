// مولَّد من Laravel بـ c15/gen — لا يُحرَّر بيد. يُعاد بـ: php c8/transpile.php
/* eslint-disable */
import { Baisa } from '../../../invoices/generated/classes/Baisa.js'
import { R, F } from '../../render/runtime.js'
import { VatLines as Base } from '../../../invoices/generated/classes/VatLines.js'
import { extend } from '../../render/extend.js'

export const VatLines: any = extend(
  Base,
  class extends (Base as any) {
    static get RULE(): any {
      return R.once(this, 'RULE', () => 'line')
    }

    static async document($lines: any, $discountB: any, $inclusive: any): Promise<any> {
      let $nets: any,
        $shares: any,
        $out: any,
        $tax: any,
        $i: any,
        $l: any,
        $taxable: any,
        $lineTax: any
      $discountB = R.int($discountB)
      $inclusive = R.t($inclusive)
      $nets = F.array_map(($l: any): any => F.max(0, R.int(R.at($l, 'net'))), $lines)
      $shares = await Baisa.spread($discountB, $nets)
      $out = R.l()
      $tax = 0
      L1: for (const [k1, v1] of R.each($lines)) {
        $i = k1
        $l = v1
        $taxable = R.num(R.at($nets, $i)) - R.num(R.at($shares, $i))
        $lineTax = VatLines.lineTax($taxable, R.num(R.at($l, 'rate')), $inclusive)
        $tax = R.add($tax, $lineTax)
        $out = R.put(
          $out,
          [R.NEXT],
          R.m(
            ['net', R.at($nets, $i)],
            ['discount', R.at($shares, $i)],
            ['taxable', $taxable],
            ['tax', $lineTax]
          )
        )
      }
      return R.m(['tax', R.cp($tax)], ['lines', R.cp($out)])
    }
  }
)
